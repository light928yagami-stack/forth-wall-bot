const axios = require('axios');

// 🔔 YouTube channel to watch
const WATCHED_CHANNEL_ID = 'UCqd910Mq_lzlSzsINB1r1Pw';

let lastVideoId = null;
let checkInterval = null;

/**
 * Fetch latest video from YouTube channel using RSS feed (no API key needed)
 */
async function checkNewVideo() {
  try {
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${WATCHED_CHANNEL_ID}`;
    const response = await axios.get(rssUrl, { timeout: 15000 });
    const data = response.data;

    // First isolate the first <entry> block (video-specific data)
    const entryMatch = data.match(/<entry>([\s\S]*?)<\/entry>/);
    if (!entryMatch) return null;
    const entry = entryMatch[1];

    // Extract video details from the entry
    const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
    const thumbnailMatch = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/);

    if (!idMatch) return null;

    const videoId = idMatch[1];
    
    // Skip if same as last checked
    if (videoId === lastVideoId) return null;

    lastVideoId = videoId;

    return {
      id: videoId,
      title: titleMatch ? titleMatch[1] : 'New Video',
      url: `https://youtu.be/${videoId}`,
      thumbnail: thumbnailMatch ? thumbnailMatch[1] : `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    };
  } catch (error) {
    console.error('YouTube RSS check error:', error.message);
    return null;
  }
}

/**
 * Start polling for new YouTube videos
 * @param {Function} callback - called with video data when new video found
 */
function startPolling(callback) {
  if (!WATCHED_CHANNEL_ID) {
    console.log('⚠️  No YouTube channel ID configured');
    return;
  }

  console.log(`📺 Watching YouTube channel ${WATCHED_CHANNEL_ID} — checking every 30 sec`);
  console.log('📺 Notifications will go to 🔔┃new-video channel');
  
  // Check immediately on start — mark as seen, don't notify
  checkNewVideo().then(video => {
    if (video) {
      lastVideoId = video.id;
      console.log(`📺 Found latest video: ${video.title} — will notify on next upload`);
    }
  });

  // Check every 30 seconds for near-instant notifications
  checkInterval = setInterval(async () => {
    const video = await checkNewVideo();
    if (video && callback) {
      console.log(`📺 New video detected: ${video.title}`);
      callback(video);
    }
  }, 30 * 1000);
}

/**
 * Stop polling
 */
function stopPolling() {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
  }
}

module.exports = {
  startPolling,
  stopPolling,
  checkNewVideo,
};
