const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');

// 🛡️ Anti-spam: prevent repeated DM notifications for the same guild
const notifiedGuilds = new Map();

/**
 * Generate an invite link for a guild by finding a suitable text channel.
 * Returns null if no invite could be created.
 */
async function generateInviteLink(guild) {
  try {
    // Find the first text channel where bot has CreateInstantInvite permission
    const channels = await guild.channels.fetch();
    const targetChannel = channels.find(c =>
      c.type === 0 && // GUILD_TEXT
      c.permissionsFor(guild.members.me)?.has('CreateInstantInvite')
    );

    if (!targetChannel) {
      console.log(`⚠️ No suitable channel found for invite in ${guild.name}`);
      return null;
    }

    const invite = await targetChannel.createInvite({
      maxAge: 0,     // 0 = never expires (falls back to guild default settings)
      maxUses: 0,     // Unlimited uses
      reason: 'Bot owner invite for server monitoring',
    });

    return invite.url;
  } catch (err) {
    console.log(`⚠️ Could not create invite for ${guild.name}: ${err.message}`);
    return null;
  }
}

module.exports = {
  name: 'guildCreate',
  async execute(guild, client) {
    // 🔒 GUILD ID CHECK: If authorizedGuildId is set, only allow that guild
    const allowedGuild = config.authorizedGuildId;
    const isExactMatch = allowedGuild && guild.id === allowedGuild;

    if (isExactMatch) {
      // ✅ Exact GUILD_ID match — auto-authorize
      db.authorizeGuild(guild.id);
      console.log(`✅ Joined authorized server (GUILD_ID match): ${guild.name} (${guild.id})`);

      if (config.ownerId) {
        try {
          const owner = await client.users.fetch(config.ownerId).catch(() => null);
          if (owner) {
            const inviteUrl = await generateInviteLink(guild);
            const embed = new EmbedBuilder()
              .setTitle('🔐 Bot Added — Authorized Server')
              .setDescription(`Bot was added to **${guild.name}** (GUILD_ID match — auto-authorized)`)
              .setColor(config.successColor)
              .addFields(
                { name: 'Server Name', value: guild.name, inline: true },
                { name: 'Server ID', value: guild.id, inline: true },
                { name: 'Owner', value: `<@${guild.ownerId}>`, inline: true },
                { name: 'Members', value: `${guild.memberCount}`, inline: true }
              )
              .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
              .setTimestamp();

            // Add invite link as clickable button if available
            const components = [];
            if (inviteUrl) {
              const inviteRow = new ActionRowBuilder()
                .addComponents(
                  new ButtonBuilder()
                    .setLabel('🔗 Join Server')
                    .setStyle(ButtonStyle.Link)
                    .setURL(inviteUrl)
                );
              components.push(inviteRow);
            }

            await owner.send({ embeds: [embed], components });
            console.log(`📨 Sent authorized guild notification to owner for ${guild.name}`);
          }
        } catch (err) {
          console.error('❌ Could not DM owner about authorized guild join:', err.message);
        }
      }
      return;
    }

    // 🔑 PASSWORD PROTECTION:
    // Bot joins a random server — mark as unauthorized, prompt for password
    console.log(`🔑 New server joined: ${guild.name} (${guild.id}) — Password required.`);
    db.deauthorizeGuild(guild.id);

    // 📢 Register slash commands for this guild so /password appears instantly
    try {
      const { REST, Routes } = require('discord.js');
      const rest = new REST({ version: '10' }).setToken(config.token);
      // Use already-loaded commands from the client — no need to re-read files
      const commandsData = [...client.commands.values()].map(cmd => cmd.data.toJSON());

      await rest.put(
        Routes.applicationGuildCommands(config.clientId, guild.id),
        { body: commandsData }
      );
      console.log(`✅ Registered slash commands for new guild: ${guild.name}`);
    } catch (err) {
      console.error(`❌ Failed to register commands for ${guild.name}:`, err.message);
    }

    // Send password prompt in system channel
    let promptChannel = guild.systemChannel;

    // If no system channel, find first text channel where bot can speak
    if (!promptChannel) {
      try {
        const channels = await guild.channels.fetch();
        promptChannel = channels.find(c =>
          c.type === 0 && // GUILD_TEXT
          c.permissionsFor(guild.members.me)?.has('SendMessages')
        );
      } catch (e) { /* ignore */ }
    }

    const passwordPromptEmbed = new EmbedBuilder()
      .setTitle('🔒 Password Required')
      .setDescription([
        'This bot is **password protected**.',
        '',
        `🔑 **Password:** ||${config.botPassword}||`,
        '⬇️ Click the button below — **enter the password** to authorize!',
        '',
        '⏱️ You have **5 minutes** to enter the correct password.',
        '',
        '*Contact the bot owner if you don\'t know the password.*'
      ].join('\n'))
      .setColor('#FFA500')
      .setFooter({ text: 'Bot will auto-leave if password is not entered in time' })
      .setTimestamp();

    const passwordButton = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('bot_password_btn')
          .setLabel('🔑 Enter Password')
          .setStyle(ButtonStyle.Primary)
      );

    if (promptChannel) {
      try {
        await promptChannel.send({ embeds: [passwordPromptEmbed], components: [passwordButton] });
      } catch (e) {
        console.log(`Could not send password prompt in ${guild.name}: ${e.message}`);
      }
    }

    // ⏱️ Set a 5-minute timeout: if no password, bot leaves
    if (!client.pendingTimeouts) client.pendingTimeouts = new Map();

    const timeout = setTimeout(async () => {
      // Check if still not authorized after timeout
      if (!db.isGuildAuthorized(guild.id)) {
        console.log(`⏰ Password timeout — Leaving ${guild.name} (${guild.id})`);

        // Notify in server before leaving
        try {
          if (promptChannel) {
            await promptChannel.send('⏰ **Time\'s up!** Bot is leaving because no valid password was entered.');
          }
        } catch (e) { /* ignore */ }

        // Notify owner
        if (config.ownerId) {
          try {
            const owner = await client.users.fetch(config.ownerId).catch(() => null);
            if (owner) {
              const inviteUrl = await generateInviteLink(guild);
              const embed = new EmbedBuilder()
                .setTitle('⏰ Password Timeout — Bot Left')
                .setDescription(`Bot left **${guild.name}** because password was not entered in time.`)
                .setColor(config.errorColor)
                .addFields(
                  { name: 'Server Name', value: guild.name, inline: true },
                  { name: 'Server ID', value: guild.id, inline: true },
                  { name: 'Members', value: `${guild.memberCount}`, inline: true }
                )
                .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
                .setTimestamp();

              const components = [];
              if (inviteUrl) {
                const inviteRow = new ActionRowBuilder()
                  .addComponents(
                    new ButtonBuilder()
                      .setLabel('🔗 Join Server')
                      .setStyle(ButtonStyle.Link)
                      .setURL(inviteUrl)
                  );
                components.push(inviteRow);
              }

              await owner.send({ embeds: [embed], components });
              console.log(`📨 Sent password timeout notification to owner for ${guild.name}`);
            }
          } catch (err) {
            console.error('❌ Could not DM owner about password timeout:', err.message);
          }
        }

        try {
          await guild.leave();
          console.log(`✅ Left ${guild.name} due to password timeout`);
        } catch (err) {
          console.error(`❌ Failed to leave ${guild.name}:`, err.message);
        }
      }
      client.pendingTimeouts.delete(guild.id);
    }, 5 * 60 * 1000); // 5 minutes

    client.pendingTimeouts.set(guild.id, timeout);

    // 🚫 SPAM CHECK: Notify owner about this join attempt (once per hour per guild)
    const lastNotified = notifiedGuilds.get(guild.id);
    const now = Date.now();
    if (!lastNotified || (now - lastNotified) >= 3600000) {
      notifiedGuilds.set(guild.id, now);

      if (config.ownerId) {
        try {
          const owner = await client.users.fetch(config.ownerId).catch(() => null);
          if (owner) {
            const inviteUrl = await generateInviteLink(guild);
            const embed = new EmbedBuilder()
              .setTitle('🔑 New Server — Password Pending')
              .setDescription(`Bot was added to **${guild.name}** — waiting for password.`)
              .setColor('#FFA500')
              .addFields(
                { name: 'Server Name', value: guild.name, inline: true },
                { name: 'Server ID', value: guild.id, inline: true },
                { name: 'Server Owner', value: `<@${guild.ownerId}>`, inline: true },
                { name: 'Status', value: '⏳ Password pending (5 min timeout)', inline: true }
              )
              .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
              .setTimestamp();

            const components = [];
            if (inviteUrl) {
              const inviteRow = new ActionRowBuilder()
                .addComponents(
                  new ButtonBuilder()
                    .setLabel('🔗 Join Server')
                    .setStyle(ButtonStyle.Link)
                    .setURL(inviteUrl)
                );
              components.push(inviteRow);
            }

            await owner.send({ embeds: [embed], components });
            console.log(`📨 Sent new server notification to owner for ${guild.name}`);
          }
        } catch (err) {
          console.error('❌ Could not DM owner about new server:', err.message);
        }
      }
    }
  },
};
