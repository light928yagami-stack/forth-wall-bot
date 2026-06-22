const axios = require('axios');
const fs = require('fs');
const path = require('path');

// 🔔 YouTube channel to watch — hardcoded default, overridable via config
const WATCHED_CHANNEL_ID = 'UCqd910Mq_lzlSzsINB1r1Pw';

// YouTube Data API v3 base URL
const YT_API_BASE = 'https://www.googleapis.com/youtube/v3';

// Persistent state file — so restarts don't re-notify about the same video
const STATE_FILE = path.join(__dirname, '..', '..', 'data', 'youtube_state.json');

let lastVideoId = null;
let checkInterval = null;
let consecutiveErrors = 0;
let currentInterval = 0;
const BASE_INTERVAL_MS = 60 * 60 * 1000; // 60 minutes between checks
const MAX_BACKOFF_INTERVAL_MS = 60 * 60 * 1000; // Max 1 hour between retries
const MAX_CONSECUTIVE_ERRORS_BEFORE_BACKOFF = 3;

// Cache the uploads playlist ID so we don't re-fetch it every check
let uploadsPlaylistId = null;

// Callback to get config values at runtime (avoids circular deps)
let configGetter = null;

/**
 * Set a config getter function (called from index.js after config is loaded)
 * @param {Function} getter - Returns { youtubeNotifyEveryone, youtubeChannelId, youtubeCheckInterval, youtubeApiKey }
 */
function setConfigGetter(getter) {
  configGetter = getter;
}

/**
 * Load persistent state from disk
 */
function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const state = JSON.parse(raw);
      lastVideoId = state.lastVideoId || null;
      return state;
    }
  } catch (err) {
    console.error('📺 Could not load YouTube state file:', err.message);
  }
  return {};
}

/**
 * Save persistent state to disk
 */
function saveState(videoId) {
  try {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify({ lastVideoId: videoId, updatedAt: Date.now() }, null, 2));
  } catch (err) {
    console.error('📺 Could not save YouTube state file:', err.message);
  }
}

/**
 * Fetch latest video using YouTube Data API v3 (requires YOUTUBE_API_KEY)
 * Faster and more reliable than RSS feeds
 */
async function checkNewVideoWithAPI(apiKey, channelId) {
  try {
    // Step 1: Get the channel's uploads playlist ID (cache it)
    if (!uploadsPlaylistId) {
      const channelRes = await axios.get(`${YT_API_BASE}/channels`, {
        params: {
          part: 'contentDetails',
          id: channelId,
          key: apiKey,
        },
        timeout: 10000,
      });

      if (!channelRes.data.items || channelRes.data.items.length === 0) {
        console.error(`📺 YouTube API: Channel not found: ${channelId}`);
        return null;
      }

      uploadsPlaylistId = channelRes.data.items[0].contentDetails.relatedPlaylists.uploads;
      if (!uploadsPlaylistId) {
        console.error(`📺 YouTube API: No uploads playlist found for channel: ${channelId}`);
        return null;
      }
    }

    // Step 2: Get the latest video from the uploads playlist
    const videoRes = await axios.get(`${YT_API_BASE}/playlistItems`, {
      params: {
        part: 'snippet,contentDetails',
        playlistId: uploadsPlaylistId,
        maxResults: 1,
        key: apiKey,
      },
      timeout: 10000,
    });

    if (!videoRes.data.items || videoRes.data.items.length === 0) {
      console.log('📺 YouTube API: No videos found in uploads playlist');
      return null;
    }

    const item = videoRes.data.items[0];
    const videoId = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;

    if (!videoId) return null;

    // Skip if same as last checked
    if (videoId === lastVideoId) return null;

    lastVideoId = videoId;
    saveState(videoId);

    // Reset error counter on success
    consecutiveErrors = 0;

    return {
      id: videoId,
      title: item.snippet.title || 'New Video',
      url: `https://youtu.be/${videoId}`,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
      publishedAt: item.snippet.publishedAt,
    };
  } catch (error) {
    const status = error.response?.status;
    const msg = error.message || String(error);

    // If quota exceeded, log and fall back to RSS
    if (status === 403 || status === 429) {
      console.error(`📺 YouTube API quota exceeded (${status}) — falling back to RSS feed`);
      // Reset playlist cache on quota errors so we retry on next cycle
      uploadsPlaylistId = null;
      return 'QUOTA_EXCEEDED'; // Special signal to fall back to RSS
    }

    // On other API errors (network, invalid key, etc), log and fall back
    if (msg.includes('ETIMEDOUT') || msg.includes('ECONNRESET') || msg.includes('socket')) {
      console.error(`📺 YouTube API network error: ${msg}`);
    } else {
      console.error(`📺 YouTube API error: ${msg}`);
    }

    // Reset playlist cache on errors so we retry fresh next time
    uploadsPlaylistId = null;
    return 'API_ERROR';
  }
}

/**
 * Fetch latest video from YouTube channel using RSS feed (no API key needed)
 * Slower than API — RSS feeds can have significant delays
 */
async function checkNewVideoWithRSS(channelId) {
  try {
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
    const response = await axios.get(rssUrl, { timeout: 15000 });
    const data = response.data;

    // Parse the first <entry> block (most recent video)
    const entryMatch = data.match(/<entry>([\s\S]*?)<\/entry>/);
    if (!entryMatch) return null;
    const entry = entryMatch[1];

    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
    const thumbnailMatch = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/);

    if (!idMatch) return null;

    const videoId = idMatch[1];

    // Skip if same as last checked (in-memory OR persistent state)
    if (videoId === lastVideoId) return null;

    lastVideoId = videoId;
    saveState(videoId); // ✅ Persist immediately — restart-safe!

    // Reset error counter on success
    consecutiveErrors = 0;

    return {
      id: videoId,
      title: titleMatch ? titleMatch[1] : 'New Video',
      url: `https://youtu.be/${videoId}`,
      thumbnail: thumbnailMatch
        ? thumbnailMatch[1]
        : `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    };
  } catch (error) {
    const status = error.response?.status;
    const msg = error.message || String(error);

    if (status === 429) {
      console.error('📺 YouTube RSS rate-limited (429) — backing off');
    } else if (status === 404) {
      console.error(`📺 YouTube channel not found (404) — check channel ID: ${channelId}`);
    } else if (msg.includes('ETIMEDOUT') || msg.includes('ECONNRESET')) {
      console.error(`📺 YouTube RSS network error: ${msg}`);
    } else {
      console.error(`📺 YouTube RSS error: ${msg}`);
    }

    return null;
  }
}

/**
 * Fetch latest video — tries YouTube Data API first (if key available), falls back to RSS
 * Returns video object or null if no new video
 */
async function checkNewVideo() {
  const cfg = configGetter ? configGetter() : {};
  const effectiveChannelId = cfg.youtubeChannelId || WATCHED_CHANNEL_ID;
  const apiKey = cfg.youtubeApiKey;

  if (!effectiveChannelId) return null;

  // Try YouTube Data API v3 first (faster, more reliable)
  if (apiKey && apiKey !== 'your_youtube_api_key_here') {
    const apiResult = await checkNewVideoWithAPI(apiKey, effectiveChannelId);
    
    // If API returned a video, use it
    if (apiResult && typeof apiResult === 'object' && apiResult.id) {
      return apiResult;
    }
    
    // If API hit quota or error, fall through to RSS
    if (apiResult === 'QUOTA_EXCEEDED' || apiResult === 'API_ERROR') {
      console.log('📺 Falling back to RSS feed for this check cycle');
      // Don't count API errors as RSS errors
    }
  }

  // Fall back to RSS feed
  return await checkNewVideoWithRSS(effectiveChannelId);
}

/**
 * Start polling for new YouTube videos
 * @param {Function} callback - called with video data when new video found
 * @param {Object} options
 * @param {boolean} options.notifyEveryone - whether to ping @everyone (default true)
 */
function startPolling(callback, options = {}) {
  const cfg = configGetter ? configGetter() : {};
  const effectiveChannelId = cfg.youtubeChannelId || WATCHED_CHANNEL_ID;
  const apiKey = cfg.youtubeApiKey;

  if (!effectiveChannelId) {
    console.log('⚠️  No YouTube channel ID configured — YouTube notifications disabled');
    return;
  }

  // Load persistent state from disk
  const state = loadState();
  if (state.lastVideoId) {
    lastVideoId = state.lastVideoId;
    console.log(`📺 Restored last known video ID from disk — will NOT re-notify previous videos`);
  }

  // Determine which method is being used
  const usingApi = apiKey && apiKey !== 'your_youtube_api_key_here';
  const methodName = usingApi ? 'YouTube Data API v3 (with RSS fallback)' : 'RSS feed (slower — set YOUTUBE_API_KEY for faster detection)';
  
  const intervalSec = cfg.youtubeCheckInterval ? cfg.youtubeCheckInterval / 1000 : BASE_INTERVAL_MS / 1000;
  console.log(`📺 Watching YouTube channel ${effectiveChannelId} via ${methodName} — checking every ${intervalSec}s`);
  console.log(`📺 Notifications will go to 🔔┃new-video channel`);
  console.log(`📺 @everyone ping: ${options.notifyEveryone !== false ? 'ENABLED' : 'DISABLED'}`);

  if (state.lastVideoId) {
    console.log(`📺 Last known video: ${state.lastVideoId} — will notify on NEXT upload`);
  }

  // Check immediately on start — mark as seen, don't notify
  checkNewVideo().then(video => {
    if (video) {
      console.log(`📺 Found latest video: ${video.title} — will notify on next upload`);
    } else if (consecutiveErrors === 0) {
      console.log(`📺 No new video found — watching for the next upload`);
    }
  });

  // Check on the configured interval with progressive backoff
  const configInterval = cfg.youtubeCheckInterval || BASE_INTERVAL_MS;
  currentInterval = configInterval;

  // Named function so we can re-create the interval with the SAME logic
  const intervalCallback = async () => {
    const video = await checkNewVideo();
    if (video && callback) {
      console.log(`📺 New video detected: ${video.title}`);
      callback(video);
      // Reset interval and error counter after success
      currentInterval = BASE_INTERVAL_MS;
      consecutiveErrors = 0;
    } else if (!video && consecutiveErrors >= MAX_CONSECUTIVE_ERRORS_BEFORE_BACKOFF) {
      // Progressive exponential backoff on repeated errors
      const newInterval = Math.min(currentInterval * 2, MAX_BACKOFF_INTERVAL_MS);
      if (newInterval !== currentInterval) {
        currentInterval = newInterval;
        console.log(`📺 ${consecutiveErrors} consecutive errors — backing off to ${currentInterval / 1000}s`);
        // Re-create interval with the slower timing (same callback = progressive)
        clearInterval(checkInterval);
        checkInterval = setInterval(intervalCallback, currentInterval);
      }
    }
  };

  checkInterval = setInterval(intervalCallback, currentInterval);
}

/**
 * Stop polling
 */
function stopPolling() {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
  }
  consecutiveErrors = 0;
}

module.exports = {
  startPolling,
  stopPolling,
  checkNewVideo,
  setConfigGetter,
};
