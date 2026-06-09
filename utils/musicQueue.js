/**
 * Music Queue — discord-player wrapper
 * 
 * Yeh utility discord-player ke built-in queue system ke upar ek thin wrapper hai,
 * taaki commands mein direct player API na likhna pade.
 */

let player = null;

/**
 * Set the discord-player instance (called from index.js)
 */
function setPlayer(instance) {
  player = instance;
}

/**
 * Get the guild queue from discord-player
 */
function getQueue(guildId) {
  if (!player) return null;
  return player.nodes.get(guildId);
}

/**
 * Search aur play karo — returns the Track object
 * 
 * Auto-retry twice on voice connection failure OR YouTube blocking.
 */
async function play(voiceChannel, query, metadata = {}) {
  if (!player) throw new Error('Player not initialized');

  const tryPlay = async (attempt = 1) => {
    try {
      const { track } = await player.play(voiceChannel, query, {
        nodeOptions: {
          metadata: {
            channel: metadata.channel || null,
            requestedBy: metadata.requestedBy || 'Unknown',
          },
          skipFFmpeg: false,               // ffmpeg installed — use it
          leaveOnEmpty: true,
          leaveOnEmptyCooldown: 300000,     // 5 min before leaving empty queue
          leaveOnEnd: true,
          leaveOnEndCooldown: 300000,       // 5 min before leaving after song ends
          leaveOnStop: true,
          leaveOnStopCooldown: 15000,       // 15s after stop
          connectionTimeout: 30000,         // 30s timeout for voice connection
          selfDeaf: true,
          bufferingTimeout: 5000,           // 5s buffer timeout (increased from 3s)
        },
      });

      return track;
    } catch (error) {
      const errMsg = error.message || String(error);
      const isRetryable = (
        errMsg.includes('IP discovery') ||
        errMsg.includes('socket closed') ||
        errMsg.includes('connection timeout') ||
        errMsg.includes('403') ||
        errMsg.includes('429') ||
        errMsg.includes('signature') ||
        errMsg.includes('status code') ||
        errMsg.includes('No stream') ||
        errMsg.includes('ETIMEDOUT') ||
        errMsg.includes('ECONNRESET')
      );
      
      if (attempt <= 2 && isRetryable) {
        console.log(`🎵 Retrying play attempt ${attempt}/3 after: ${errMsg}`);
        await new Promise(r => setTimeout(r, 3000)); // 3s wait between retries
        return tryPlay(attempt + 1);
      }
      throw error;
    }
  };

  return tryPlay();
}

/**
 * Skip current track
 */
function skipTrack(guildId) {
  const queue = getQueue(guildId);
  if (!queue || !queue.isPlaying()) return false;

  queue.node.skip();
  return true;
}

/**
 * Stop playback aur queue clear karo
 */
function stopAll(guildId) {
  const queue = getQueue(guildId);
  if (!queue) return false;

  queue.delete();
  return true;
}

/**
 * Get currently playing track
 */
function getCurrentTrack(guildId) {
  const queue = getQueue(guildId);
  if (!queue || !queue.isPlaying()) return null;

  return queue.currentTrack;
}

/**
 * Get all queued tracks (excluding current)
 */
function getTrackList(guildId) {
  const queue = getQueue(guildId);
  if (!queue) return [];

  return queue.tracks.toArray();
}

/**
 * Check if music is playing
 */
function isPlaying(guildId) {
  const queue = getQueue(guildId);
  return queue?.isPlaying() || false;
}

module.exports = {
  setPlayer,
  getQueue,
  play,
  skipTrack,
  stopAll,
  getCurrentTrack,
  getTrackList,
  isPlaying,
};
