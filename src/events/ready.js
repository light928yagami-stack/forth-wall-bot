const { ActivityType } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');

module.exports = {
  name: 'clientReady',
  once: true,
  async execute(client) {
    console.log(`✅ Bot is online! Logged in as ${client.user.tag}`);

    // 🔒 Security status
    if (config.authorizedGuildId) {
      const guild = client.guilds.cache.get(config.authorizedGuildId);
      if (guild) {
        console.log(`🔒 Security ACTIVE — Only authorized server: ${guild.name} (${guild.id})`);
      } else {
        console.log(`🔒 Security ACTIVE — Waiting to join authorized server (${config.authorizedGuildId})`);
      }
    } else {
      console.log('⚠️  Security NOT configured — Set GUILD_ID in .env to restrict bot access');
    }

    if (config.ownerId) {
      console.log(`👑 Owner ID configured: ${config.ownerId}`);
    } else {
      console.log('⚠️  Owner ID not set — Set OWNER_ID in .env for security DMs');
    }

    if (config.youtubeApiKey && config.youtubeApiKey !== 'your_youtube_api_key_here') {
      console.log('📺 YouTube API configured - notifications active');
    } else {
      console.log('⚠️  YouTube API not configured - set YOUTUBE_API_KEY in .env');
    }

    // 🔑 Warn if default password is being used
    const defaultPassword = process.env.BOT_PASSWORD;
    if (!defaultPassword || defaultPassword === 'iamlight86928') {
      console.warn('⚠️  WARNING: BOT_PASSWORD not set in .env! Using a random password. Set BOT_PASSWORD for security.');
    }

    // 🔓 Auto-authorize guilds that match GUILD_ID (in case of restart)
    if (config.authorizedGuildId) {
      for (const [id, guild] of client.guilds.cache) {
        if (id === config.authorizedGuildId && !db.isGuildAuthorized(id)) {
          db.authorizeGuild(id);
          console.log(`🔓 Auto-authorized ${guild.name} (GUILD_ID match on restart)`);
        }
      }
    }

    // ℹ️ Commands already registered globally during startup (index.js registerCommands).
    // No duplicate per-guild registration needed — prevents Discord API rate-limits.
    console.log(`✅ Ready in ${client.guilds.cache.size} guild(s)`);

    // Set activity status
    client.user.setActivity('/help | All-In-One Discord Bot', {
      type: ActivityType.Watching,
    });
  },
};
