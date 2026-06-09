const { ActivityType, REST, Routes } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');

module.exports = {
  name: 'ready',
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

    // Check if YouTube API is configured
    if (config.youtubeApiKey && config.youtubeApiKey !== 'your_youtube_api_key_here') {
      console.log('📺 YouTube API configured - notifications active');
    } else {
      console.log('⚠️  YouTube API not configured - set YOUTUBE_API_KEY in .env');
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

    // 📢 Register slash commands for ALL existing guilds (so commands work instantly)
    try {
      const rest = new REST({ version: '10' }).setToken(config.token);
      const commandsData = [...client.commands.values()].map(cmd => cmd.data.toJSON());

      for (const [guildId, guild] of client.guilds.cache) {
        try {
          await rest.put(
            Routes.applicationGuildCommands(config.clientId, guildId),
            { body: commandsData }
          );
          console.log(`✅ Commands registered for: ${guild.name}`);
        } catch (e) {
          console.error(`❌ Failed to register commands for ${guild.name}: ${e.message}`);
        }
      }
      console.log(`✅ Registered commands for ${client.guilds.cache.size} guilds`);
    } catch (err) {
      console.error('❌ Failed to register guild commands on ready:', err.message);
    }

    // Set activity status
    client.user.setActivity('Minecraft | /help', {
      type: ActivityType.Playing,
    });
  },
};
