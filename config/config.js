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
  botPassword: process.env.BOT_PASSWORD || 'iamlight86928',

  // 👑 Staff role — sirf inhi logon ke paas admin commands access hoga
  // Discord server mein ek role banao jiska naam "ORV" rakho
  staffRoleName: process.env.STAFF_ROLE_NAME || 'ORV',

  // Color theme
  embedColor: '#9B59B6',
  errorColor: '#E74C3C',
  successColor: '#2ECC71',
};
