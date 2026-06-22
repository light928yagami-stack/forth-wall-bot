require('dotenv').config();

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  ownerId: process.env.OWNER_ID, // 🔒 YOUR Discord user ID — only YOU can control the bot
  youtubeApiKey: process.env.YOUTUBE_API_KEY,
  youtubeChannelId: process.env.YOUTUBE_CHANNEL_ID,

  // Bot settings
  prefix: '/',
  defaultCooldown: 3, // seconds

  // Leveling settings
  xpPerMessage: 15,
  xpCooldown: 60, // seconds between XP gain
  xpMin: 5,
  xpMax: 20,

  // 🔒 Security: Bot will ONLY work in authorized guild
  authorizedGuildId: process.env.GUILD_ID,

  // 🔑 Password protection — required when bot joins a new server
  // ⚠️ WARNING: Always set a strong BOT_PASSWORD in .env! Default is random.
  botPassword: process.env.BOT_PASSWORD || '⚠️-CHANGE-ME-' + Math.random().toString(36).slice(2, 10),

  // 👑 Staff role — sirf inhi logon ke paas admin commands access hoga
  // Discord server mein ek role banao jiska naam "ORV" rakho
  staffRoleName: process.env.STAFF_ROLE_NAME || 'ORV',

  // 📺 YouTube notification settings
  // 🚨 @everyone ping on new video notifications (default: OFF)
  youtubeNotifyEveryone: process.env.YOUTUBE_NOTIFY_EVERYONE === 'true' || process.env.YOUTUBE_NOTIFY_EVERYONE === '1',

  // YouTube check interval in milliseconds (default: 60 minutes)
  youtubeCheckInterval: parseInt(process.env.YOUTUBE_CHECK_INTERVAL) || 60 * 60 * 1000,

  // Color theme
  embedColor: '#9B59B6',
  errorColor: '#E74C3C',
  successColor: '#2ECC71',
};
