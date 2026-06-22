// 🔴 IMPORTANT: Set FFMPEG_PATH BEFORE loading discord.js (which loads @discordjs/voice)
// Try to load ffmpeg-static — if unavailable (e.g. hosting limitation), bot continues without music
let ffmpegPath;
try {
  ffmpegPath = require('ffmpeg-static');
  if (ffmpegPath) {
    process.env.FFMPEG_PATH = ffmpegPath;
  }
  console.log('🎵 ffmpeg-static loaded successfully');
} catch (e) {
  console.warn('⚠️ ffmpeg-static not available — music/voice features may be limited');
}

const { Client, GatewayIntentBits, Collection, REST, Routes, EmbedBuilder } = require('discord.js');
const { Player } = require('discord-player');
const { SpotifyExtractor, SoundCloudExtractor, AppleMusicExtractor } = require('@discord-player/extractor');
const { YoutubeiExtractor } = require('discord-player-youtubei');

const fs = require('fs');
const path = require('path');
const http = require('http');
let server; // HTTP health check server — module-level so disconnect/crash handlers can close it
const config = require('./src/config/config');
const db = require('./src/utils/database');
const youtubeChecker = require('./src/utils/youtubeChecker');
const musicQueue = require('./src/utils/musicQueue');

// Create Discord client with all necessary intents
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
  ],
});

// Music player setup — with optimized options for Windows/network compatibility
const player = new Player(client, {
  connectionTimeout: 30000,       // 30s wait for voice connection (default 20s)
  ffmpegPath: ffmpegPath || undefined,  // Explicit FFmpeg path for Windows
  // 🛡️ Skip queued tracks that fail to extract (instead of crashing)
  skipOnNoStream: true,
});

// Track failed tracks for retry (guildId -> attempt count)
const streamRetryMap = new Map();
const MAX_STREAM_RETRIES = 2;

// Player events
player.events.on('playerStart', (queue, track) => {
  const remaining = queue.tracks.size;

  const embed = new EmbedBuilder()
    .setTitle('🎵 Now Playing')
    .setDescription(`**[${track.title}](${track.url})**`)
    .setThumbnail(track.thumbnail)
    .setColor(config.embedColor)
    .addFields(
      { name: '⏱️ Duration', value: track.duration, inline: true },
      { name: '👤 Author', value: track.author, inline: true },
      { name: '📊 Queue Left', value: `${remaining} songs`, inline: true }
    )
    .setTimestamp();

  if (queue.metadata?.channel) {
    queue.metadata.channel.send({ embeds: [embed] }).catch(() => {});
  }
});

player.events.on('emptyQueue', (queue) => {
  if (queue.metadata?.channel) {
    queue.metadata.channel.send({ content: '✅ Queue finished! Want another song? Use \`/play\`.' }).catch(() => {});
  }
});

player.events.on('playerError', (queue, error) => {
  const guildId = queue?.guild?.id || 'unknown';
  console.error(`🎵 Track error in guild ${guildId}: ${error.message}`);
  
  if (!queue) return;
  
  // Track retry count for this guild
  const attempts = streamRetryMap.get(guildId) || 0;
  
  // If stream failed AND we haven't retried too many times — try to resume
  if (attempts < MAX_STREAM_RETRIES && (
    error.message?.includes('stream') ||
    error.message?.includes('signature') ||
    error.message?.includes('403') ||
    error.message?.includes('429') ||
    error.message?.includes('status code') ||
    error.message?.includes('ETIMEDOUT') ||
    error.message?.includes('socket')
  )) {
    streamRetryMap.set(guildId, attempts + 1);
    console.log(`🎵 Retrying playback (attempt ${attempts + 1}/${MAX_STREAM_RETRIES})...`);
    
    // Notify channel that we're reconnecting
    if (queue.metadata?.channel) {
      queue.metadata.channel.send('🔄 **Audio stream lost, reconnecting...**').catch(() => {});
    }
    
    // Try to play the current track again with a fresh stream
    setTimeout(async () => {
      try {
        if (queue.currentTrack && queue.channel) {
          await queue.node.play(queue.currentTrack, { connectionTimeout: 30000 });
          console.log(`🎵 Retry successful for ${queue.currentTrack.title}`);
          if (queue.metadata?.channel) {
            queue.metadata.channel.send('✅ **Reconnected!**').catch(() => {});
          }
        }
      } catch (retryErr) {
        console.error(`🎵 Retry failed: ${retryErr.message}`);
        if (queue.metadata?.channel) {
          queue.metadata.channel.send('❌ **Stream recovery failed, skipping...**').catch(() => {});
        }
        // Give up and skip to next
        if (queue.isPlaying()) queue.node.skip();
      }
    }, 2000);
    return;
  }
  
  // Reset retry counter after max attempts
  streamRetryMap.delete(guildId);
  
  // Skip to next track if playing
  if (queue.isPlaying()) {
    queue.node.skip();
  }
});

// Voice connection error — auto-reconnect with backoff
player.events.on('connectionError', (queue, error) => {
  console.error(`🔊 Voice connection error in ${queue?.guild?.name || 'unknown'}: ${error.message}`);

  // Try to reconnect if guild/channel still exists
  if (queue?.guild && queue?.channel) {
    const voiceChannel = queue.channel;
    setTimeout(async () => {
      try {
        await queue.connect(voiceChannel, { timeout: 30000 });
        console.log(`🔊 Reconnected to ${voiceChannel.name}`);
        if (queue.metadata?.channel) {
          queue.metadata.channel.send('🔊 Bot reconnected to voice channel!').catch(() => {});
        }
      } catch (err) {
        console.error(`🔊 Reconnect failed: ${err.message}`);
      }
    }, 3000); // 3s delay before reconnect
  }
});

// Debug logging for voice state changes (helps diagnose issues)
player.events.on('debug', (queue, message) => {
  if (message && message.includes('voice')) {
    console.log(`🔊 [Voice Debug] ${message}`);
  }
});

// Global error handlers — prevent crashes from API errors
client.on('error', (error) => {
  console.error('🚨 Client error (non-critical):', error.message);
});

// 🔄 Auto-reconnect on disconnect — Discord WebSocket drops are normal
client.on('disconnect', () => {
  console.warn('🔌 Bot disconnected from Discord — exiting for PM2 restart');
  youtubeChecker.stopPolling();
  server?.close();
  db.close();
  client.destroy();
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  // Interaction acknowledged/unknown — common Discord API errors, can ignore silently
  if (error?.code === 40060 || error?.code === 10062 || error?.status === 400 || error?.status === 404) {
    return;
  }
  // Log other unexpected errors
  console.error('🚨 Unhandled rejection:', error?.message || error);
});

process.on('uncaughtException', (error) => {
  console.error('🚨 Uncaught exception:', error?.message || error);
  console.error('📋 Stack:', error?.stack || 'N/A');
  // 🔄 Graceful exit — PM2 will auto-restart and bot recovers clean
  try {
    youtubeChecker.stopPolling();
    server?.close();
    db.close();
    client.destroy();
  } catch (e) { /* ignore cleanup errors */ }
  process.exit(1);
});

// Store commands and cooldowns
client.commands = new Collection();
client.cooldowns = new Collection();
client.player = player;

// Give musicQueue access to the player instance
musicQueue.setPlayer(player);

// Load all command files
const commands = [];
const commandsPath = path.join(__dirname, 'src/commands');

function loadCommands(dir) {
  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      loadCommands(fullPath);
    } else if (item.name.endsWith('.js')) {
      const command = require(fullPath);
      if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
        commands.push(command.data.toJSON());
      }
    }
  }
}
loadCommands(commandsPath);

console.log(`✅ Loaded ${commands.length} commands`);

// Load all event files
const eventsPath = path.join(__dirname, 'src/events');
const eventFiles = fs.readdirSync(eventsPath).filter(f => f.endsWith('.js'));
for (const file of eventFiles) {
  const event = require(path.join(eventsPath, file));
  if (event.once) {
    client.once(event.name, (...args) => event.execute(...args, client));
  } else {
    client.on(event.name, (...args) => event.execute(...args, client));
  }
}

// Register slash commands with Discord — BOTH guild (instant) AND global (for all servers)
async function registerCommands() {
  try {
    const rest = new REST({ version: '10' }).setToken(config.token);

    // Always register globally so commands work in ALL servers
    await rest.put(
      Routes.applicationCommands(config.clientId),
      { body: commands }
    );
    console.log('✅ Registered global slash commands (all servers)');

    // Also register for the main guild if set — instant refresh for development
    if (config.guildId) {
      await rest.put(
        Routes.applicationGuildCommands(config.clientId, config.guildId),
        { body: commands }
      );
      console.log('✅ Also registered guild commands for main server (instant refresh)');
    }
  } catch (error) {
    console.error('❌ Failed to register commands:', error);
  }
}

// Start bot
async function start() {
  if (!config.token || config.token === 'your_discord_bot_token_here') {
    console.error('❌ Please set DISCORD_TOKEN in .env file');
    console.log('📝 Copy .env.example to .env and fill in your credentials');
    process.exit(1);
  }

  await registerCommands();

  // Load extractors — Spotify, SoundCloud, Apple Music from DefaultExtractors
  // YouTube via discord-player-youtubei (community-maintained InnerTube extractor)
  try {
    // Register non-YouTube extractors individually (cleaner than loadMulti)
    await player.extractors.register(SpotifyExtractor, {});
    await player.extractors.register(SoundCloudExtractor, {});
    await player.extractors.register(AppleMusicExtractor, {});
    
    // YouTube via YoutubeiExtractor — optimized for stability
    // 🎯 useClient: 'IOS' is more stable than 'WEB' because YouTube is less strict with mobile clients
    // 🍪 Cookie from .env helps maintain an authenticated session (optional but recommended)
    const youtubeiOptions = {
      generateWithPoToken: true,
      streamOptions: {
        useClient: 'IOS',
        highWaterMark: 1024 * 1024 * 8, // 8MB buffer
      },
      logLevel: 'ERROR',
    };
    
    // Add cookie if available in .env (YOUTUBE_COOKIE)
    if (process.env.YOUTUBE_COOKIE) {
      youtubeiOptions.cookie = process.env.YOUTUBE_COOKIE;
      console.log('🍪 YouTube cookie loaded from .env');
    }
    
    await player.extractors.register(YoutubeiExtractor, youtubeiOptions);
    console.log('🎵 Music player loaded — YouTube via YoutubeiExtractor (IOS client), Spotify/SoundCloud/Apple Music via extractors');
    
    // Reset stream retry counters every 10 minutes
    setInterval(() => {
      streamRetryMap.clear();
    }, 600000);
    
  } catch (err) {
    console.error('❌ Failed to load music extractors:', err.message);
  }

  // Set config getter so youtubeChecker can read live config values
  youtubeChecker.setConfigGetter(() => ({
    youtubeChannelId: config.youtubeChannelId,
    youtubeApiKey: config.youtubeApiKey,
    youtubeCheckInterval: config.youtubeCheckInterval,
  }));

  // 📺 Start YouTube checker — watch configured channel
  // Notifications go to 🔔┃new-video channel (found by name)
  // @everyone ping controlled by YOUTUBE_NOTIFY_EVERYONE in .env (default: OFF)
  youtubeChecker.startPolling(async (video) => {
    for (const guild of client.guilds.cache.values()) {
      try {
        // Find 🔔┃new-video channel by name
        const newVideoChannel = guild.channels.cache.find(c =>
          c.name.toLowerCase().includes('new-video')
        );
        
        if (newVideoChannel) {
          const embed = new EmbedBuilder()
            .setTitle('📹 New Video Uploaded!')
            .setDescription(`**${video.title}**\n${video.url}`)
            .setColor(config.embedColor)
            .setImage(video.thumbnail)
            .setTimestamp();
          
          const notifyEveryone = config.youtubeNotifyEveryone;
          const content = notifyEveryone
            ? `@everyone **New video!** 🎬`
            : `📹 **New video!** 🎬`;
          
          await newVideoChannel.send({ content, embeds: [embed] });
          console.log(`📺 Notification sent to ${newVideoChannel.name} in ${guild.name}${notifyEveryone ? '' : ' (no @everyone)'}`);
        }
      } catch (err) {
        console.error(`YouTube notification error in ${guild.id}:`, err.message);
      }
    }
  }, { notifyEveryone: config.youtubeNotifyEveryone });

    // 🌐 Start HTTP health check server (needed for Render.com / fly.io hosting)
  // Render needs the app to bind to a port so it knows the service is "alive"
  const PORT = process.env.PORT || 3000;
  
  server = http.createServer((req, res) => {
    if (req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'online',
        bot: client.user?.tag || 'starting...',
        servers: client.guilds.cache.size,
        uptime: Math.floor(process.uptime()),
      }));
    } else {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('Bot is alive!');
    }
  });

  server.listen(PORT, () => {
    console.log(`🌐 Health check server running on port ${PORT}`);
  });

  // Login
  await client.login(config.token);
}

start().catch(console.error);

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  youtubeChecker.stopPolling();
  server?.close();
  db.close();
  client.destroy();
  process.exit(0);
});

process.on('SIGTERM', () => {
  youtubeChecker.stopPolling();
  server?.close();
  db.close();
  client.destroy();
  process.exit(0);
});
