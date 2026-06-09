const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_verify_join')
    .setDescription('🔒 Auto-move new members to verify channel — assigns unverified role')
    .addChannelOption(option =>
      option.setName('verify_channel')
        .setDescription('✅ Verification channel (where the verify button will be)')
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName('unverified_role')
        .setDescription('🚫 Role for unverified members — can only see verify channel')
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName('verified_role')
        .setDescription('✅ Role to assign after verification (Member role)')
        .setRequired(true)
    )
    .addBooleanOption(option =>
      option.setName('setup_permissions')
        .setDescription('🔧 Auto-set channel permissions? (default: false) — ⚠️ Only use if sure')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option.setName('disable')
        .setDescription('🛑 Disable verify-on-join? (turns off this system)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ flags: 64 });

    const guild = interaction.guild;
    const disable = interaction.options.getBoolean('disable');

    // 🛑 DISABLE MODE
    if (disable) {
      db.updateSetting(guild.id, 'verify_on_join_enabled', 0);

      const disabledEmbed = new EmbedBuilder()
        .setTitle('🛑 Verify-on-Join Disabled')
        .setDescription('Auto-verify-on-join system has been disabled. New members will no longer receive the unverified role.')
        .setColor(config.errorColor)
        .setTimestamp();

      return interaction.editReply({ embeds: [disabledEmbed] });
    }

    const verifyChannel = interaction.options.getChannel('verify_channel');
    const unverifiedRole = interaction.options.getRole('unverified_role');
    const verifiedRole = interaction.options.getRole('verified_role');
    const setupPerms = interaction.options.getBoolean('setup_permissions') ?? false;

    // Validate channel type
    if (verifyChannel.type !== ChannelType.GuildText) {
      return interaction.editReply('❌ Please select a **text channel** for verification.');
    }

    // Check bot permissions
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need **Manage Roles** permission!');
    }
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.editReply('❌ I need **Manage Channels** permission!');
    }

    // Check role hierarchy
    if (unverifiedRole.position >= guild.members.me.roles.highest.position) {
      return interaction.editReply('❌ **Unverified role** is above my highest role! Please move my role above it.');
    }
    if (verifiedRole.position >= guild.members.me.roles.highest.position) {
      return interaction.editReply('❌ **Verified role** is above my highest role! Please move my role above it.');
    }

    // 🛑 Warning: Verify that unverified role is NOT @everyone
    if (unverifiedRole.id === guild.roles.everyone.id) {
      return interaction.editReply('❌ You cannot use **@everyone** as the unverified role! Create a new role.');
    }

    // ===== AUTO-SETUP CHANNEL PERMISSIONS =====
    const permResults = [];
    let permSuccess = true;

    if (setupPerms) {
      try {
        // Step 1: Set up VERIFY CHANNEL permissions
        // @everyone → deny view (so only role-holders can see it)
        await verifyChannel.permissionOverwrites.edit(guild.roles.everyone, {
          ViewChannel: false,
          SendMessages: false,
          ReadMessageHistory: false,
        });
        permResults.push('✅ Verify channel: @everyone access denied');

        // Unverified role → allow view + send in verify channel
        await verifyChannel.permissionOverwrites.edit(unverifiedRole, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        });
        permResults.push(`✅ Verify channel: @${unverifiedRole.name} can view & send`);

        // Verified role → allow view in verify channel (so they can still see it)
        await verifyChannel.permissionOverwrites.edit(verifiedRole, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        });
        permResults.push(`✅ Verify channel: @${verifiedRole.name} can view & send`);

        // Step 2: Deny unverified role access to ALL OTHER channels
        // Use small delay between edits to avoid rate limits
        const delay = (ms) => new Promise(r => setTimeout(r, ms));
        
        const textChannels = guild.channels.cache.filter(
          c => (c.type === ChannelType.GuildText || c.type === ChannelType.GuildForum || c.type === ChannelType.GuildAnnouncement) && c.id !== verifyChannel.id
        );
        const voiceChannels = guild.channels.cache.filter(
          c => c.type === ChannelType.GuildVoice || c.type === ChannelType.GuildStageVoice
        );

        let deniedCount = 0;
        for (const [cid, channel] of textChannels) {
          try {
            const existing = channel.permissionOverwrites.cache.get(unverifiedRole.id);
            if (!existing || existing.deny.has(PermissionFlagsBits.ViewChannel) === false) {
              await channel.permissionOverwrites.edit(unverifiedRole, {
                ViewChannel: false,
                SendMessages: false,
                ReadMessageHistory: false,
              });
              deniedCount++;
              await delay(200); // ⏱️ Rate limit protection
            }
          } catch (e) {
            // Skip channels we can't edit
          }
        }

        for (const [cid, channel] of voiceChannels) {
          try {
            const existing = channel.permissionOverwrites.cache.get(unverifiedRole.id);
            if (!existing || existing.deny.has(PermissionFlagsBits.ViewChannel) === false) {
              await channel.permissionOverwrites.edit(unverifiedRole, {
                ViewChannel: false,
                Connect: false,
                Speak: false,
              });
              deniedCount++;
              await delay(200); // ⏱️ Rate limit protection
            }
          } catch (e) {
            // Skip
          }
        }

        permResults.push(`✅ ${deniedCount} channels blocked for @${unverifiedRole.name}`);
      } catch (error) {
        console.error('Permission setup error:', error.message);
        permResults.push(`❌ Permission error: ${error.message}`);
        permSuccess = false;
      }
    }

    // ===== SAVE SETTINGS =====
    db.updateSetting(guild.id, 'verify_on_join_enabled', 1);
    db.updateSetting(guild.id, 'verify_channel', verifyChannel.id);
    db.updateSetting(guild.id, 'verify_role', verifiedRole.id);
    db.updateSetting(guild.id, 'unverified_role', unverifiedRole.id);

    // ===== SUCCESS EMBED =====
    const successEmbed = new EmbedBuilder()
      .setTitle('🔒 Verify-on-Join System Activated!')
      .setDescription([
        '✅ **System is now active!** When a new member joins:',
        '',
        '1️⃣ They will receive **@' + unverifiedRole.name + '** role on join',
        `2️⃣ Only ${verifyChannel} will be visible — all others blocked`,
        '3️⃣ Click verify → solve captcha → agree to rules',
        `4️⃣ **@${verifiedRole.name}** role assigned & @${unverifiedRole.name} removed`,
        `5️⃣ All channels become accessible! 🎉`,
      ].join('\n'))
      .setColor(config.successColor)
      .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
      .addFields(
        { name: '📍 Verify Channel', value: `${verifyChannel}`, inline: true },
        { name: '🚫 Unverified Role', value: `${unverifiedRole}`, inline: true },
        { name: '✅ Verified Role', value: `${verifiedRole}`, inline: true },
      );

    if (setupPerms) {
      successEmbed.addFields({
        name: '🔧 Channel Permissions',
        value: permResults.join('\n') || '⚠️ No changes made',
        inline: false,
      });
    }

    if (!permSuccess) {
      successEmbed.setFooter({ text: '⚠️ Some channel permissions could not be set. Check manually.' });
    }

    successEmbed.setTimestamp();

    await interaction.editReply({ embeds: [successEmbed] });

    // ===== AUTO-SEND VERIFY BUTTON IN THE VERIFY CHANNEL =====
    try {
      const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
      
      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('verify_me')
            .setLabel('✅ Verify Me!')
            .setStyle(ButtonStyle.Success)
            .setEmoji('✅')
        );

      const verifyEmbed = new EmbedBuilder()
        .setTitle('🔐 Server Verification')
        .setDescription(
          'Welcome to the server! 👋\n\n' +
          'To gain access to all channels, please verify yourself by clicking the button below.\n\n' +
          '**Why verify?**\n' +
          '• 🔓 Unlock all channels\n' +
          '• 🎮 Access gaming zones\n' +
          '• 💬 Join the community chat\n' +
          '• 🎁 Participate in giveaways'
        )
        .setColor(config.embedColor)
        .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
        .addFields(
          { name: '🎯 Role after verify', value: `${verifiedRole}`, inline: true },
          { name: '👥 Server Members', value: `${guild.memberCount}`, inline: true }
        )
        .setFooter({ text: 'Click the button below to get verified!' })
        .setTimestamp();

      const verifyMsg = await verifyChannel.send({
        content: '━━━━━━━━━━━━━━━━━━━━━━━━━',
        embeds: [verifyEmbed],
        components: [row],
      });

      await verifyMsg.pin().catch(() => {});
      console.log(`✅ Verify button auto-sent in #${verifyChannel.name}`);
    } catch (err) {
      console.error('Failed to auto-send verify button:', err.message);
      // Non-fatal — user can manually run /send_verify
    }

    console.log(`🔒 Verify-on-Join enabled in ${guild.name}: Channel=${verifyChannel.name}, Unverified=${unverifiedRole.name}, Verified=${verifiedRole.name}`);
  },
};
