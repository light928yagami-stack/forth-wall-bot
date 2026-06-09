const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('server_blueprint')
    .setDescription('🏗️ Create 6 categories, 30+ channels, 23+ roles, & auto-config in one go!')
    .addBooleanOption(option =>
      option.setName('include_recommended')
        .setDescription('Include recommended channels? (milestones, looking-to-play, staff-notes)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  cooldown: 600, // 10 min cooldown — yeh command heavy hai

  async execute(interaction, client) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const includeRecommended = interaction.options.getBoolean('include_recommended') ?? true;

    // ===== PERMISSION CHECKS =====
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels) ||
        !guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need **Manage Channels** and **Manage Roles** permissions!');
    }

    const progress = { categories: 0, channels: 0, roles: 0, errors: [] };

    // ===== HELPERS =====
    async function createCategory(name, position) {
      try {
        const cat = await guild.channels.create({ name, type: ChannelType.GuildCategory, position });
        progress.categories++;
        return cat;
      } catch (err) {
        progress.errors.push(`Category "${name}": ${err.message}`);
        return null;
      }
    }

    async function createText(name, category, perms = []) {
      try {
        const ch = await guild.channels.create({ name, type: ChannelType.GuildText, parent: category?.id || null, permissionOverwrites: perms });
        progress.channels++;
        return ch;
      } catch (err) {
        progress.errors.push(`Channel "#${name}": ${err.message}`);
        return null;
      }
    }

    async function createVoice(name, category, limit = 0) {
      try {
        const ch = await guild.channels.create({ name, type: ChannelType.GuildVoice, parent: category?.id || null, userLimit: limit });
        progress.channels++;
        return ch;
      } catch (err) {
        progress.errors.push(`VC "${name}": ${err.message}`);
        return null;
      }
    }

    async function createRole(name, hexColor, options = {}) {
      try {
        const existing = guild.roles.cache.find(r => r.name === name);
        if (existing) return existing;
        const role = await guild.roles.create({ name, color: hexColor, hoist: options.hoist ?? false, mentionable: options.mentionable ?? false, permissions: options.permissions ?? [], reason: 'Auto-created by /server_blueprint' });
        progress.roles++;
        return role;
      } catch (err) {
        progress.errors.push(`Role "${name}": ${err.message}`);
        return null;
      }
    }

    // Read-only perms for @everyone
    const readOnly = [
      { id: guild.id, deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.CreatePrivateThreads], allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory] },
      { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels] },
    ];
    // Staff-only perms
    const staffDeny = [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
      { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels] },
    ];

    // =============================================
    // ===== STEP 1: CREATE ALL CATEGORIES & CHANNELS =====
    // =============================================

    // CAT 1: INFORMATION
    const c1 = await createCategory('📜 ┃ INFORMATION', 0);
    if (c1) {
      await createText('📜┃rules', c1, readOnly);
      await createText('📢┃announcements', c1, readOnly);
      await createText('🎭┃self-roles', c1, readOnly);
      await createText('🔗┃links', c1, readOnly);
      await createText('✅┃verify', c1, readOnly);
      if (includeRecommended) await createText('📌┃server-info', c1, readOnly);
    }

    // CAT 2: COMMUNITY
    const c2 = await createCategory('💬 ┃ COMMUNITY', 1);
    if (c2) {
      await createText('💬┃general-chat', c2);
      await createText('🖼️┃media-gallery', c2);
      await createText('🤖┃bot-commands', c2);
      await createText('🌈┃off-topic', c2);
      await createText('🎁┃giveaways', c2);
    }

    // CAT 3: YOUTUBE HUB
    const c3 = await createCategory('🎥 ┃ YOUTUBE HUB', 2);
    if (c3) {
      await createText('🔔┃new-video', c3, readOnly);
      await createText('🎥┃sneak-peeks', c3, readOnly);
      await createText('💡┃suggestions', c3);
      await createText('🎬┃fan-clips', c3);
      if (includeRecommended) {
        await createText('🏆┃milestones', c3, readOnly);
        await createText('📅┃upload-schedule', c3, readOnly);
      }
    }

    // CAT 4: GAMING ZONE
    const c4 = await createCategory('🎮 ┃ GAMING ZONE', 3);
    if (c4) {
      await createText('🛡️┃valorant-hub', c4);
      await createText('⛏️┃minecraft-world', c4);
      await createText('🕹️┃other-games', c4);
      if (includeRecommended) await createText('🎮┃looking-to-play', c4);
    }

    // CAT 5: VOICE LOBBY
    const c5 = await createCategory('🔊 ┃ VOICE LOBBY', 4);
    if (c5) {
      await createVoice('🔊 Waiting Room', c5, 0);
      await createVoice('🔊 Duo 1', c5, 2);
      await createVoice('🔊 Duo 2', c5, 2);
      await createVoice('🔊 Trio 1', c5, 3);
      await createVoice('🔊 Trio 2', c5, 3);
      await createVoice('🔊 Squad 1', c5, 4);
      await createVoice('🔊 Squad 2', c5, 4);
      await createVoice('💤 AFK', c5, 0);
    }

    // CAT 6: STAFF AREA (Private)
    const c6 = await createCategory('🛠️ ┃ STAFF AREA', 5);
    if (c6) {
      try {
        await c6.permissionOverwrites.create(guild.id, { deny: [PermissionFlagsBits.ViewChannel] });
        await c6.permissionOverwrites.create(client.user.id, { allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels] });
      } catch (e) { progress.errors.push(`Staff category permissions: ${e.message}`); }
      await createText('🛡️┃staff-chat', c6, staffDeny);
      await createText('📜┃mod-logs', c6, staffDeny);
      await createText('🎫┃ticket-handle', c6, staffDeny);
      if (includeRecommended) await createText('📋┃staff-notes', c6, staffDeny);
    }

    // =============================================
    // ===== STEP 2: CREATE ALL ROLES =====
    // =============================================

    // Management
    await createRole('👑┃The Visionary', '#FF3131', { hoist: true, mentionable: true });
    await createRole('🛡️┃The Overseer', '#FFD700', { hoist: true, mentionable: true,
      permissions: [PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.PrioritySpeaker, PermissionFlagsBits.ReadMessageHistory],
    });
    await createRole('⚔️┃The Sentinel', '#0096FF', { hoist: true, mentionable: true,
      permissions: [PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.MuteMembers, PermissionFlagsBits.DeafenMembers, PermissionFlagsBits.MoveMembers],
    });
    await createRole('🎖️┃The Vanguard', '#87CEEB', { hoist: true,
      permissions: [PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory],
    });
    await createRole('🛠️┃System Architect', '#555555', { hoist: true,
      permissions: [PermissionFlagsBits.ManageWebhooks, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ManageNicknames, PermissionFlagsBits.ReadMessageHistory],
    });

    // Prestige
    await createRole('Mythic Legend', '#00E5FF', { hoist: true });
    await createRole('Elite Vanguard', '#FFE135', { hoist: true });
    await createRole('Rising Star', '#E8E8E8', { hoist: true });
    await createRole('Community Recruit', '#90EE90', { hoist: true });
    await createRole('The Newbie', '#A9A9A9');
    await createRole('OG Member', '#800080', { hoist: true, mentionable: true });

    // Gaming
    await createRole('Valorant Radiant', '#FF0000');
    await createRole('MC Architect', '#32CD32');
    await createRole('GTA Legend', '#FFD700');
    await createRole('Variety Gamer', '#FF69B4');

    // Notifications
    await createRole('Stream Alerts', '#FF4444');
    await createRole('Video Alerts', '#89CFF0');
    await createRole('Event Alerts', '#FFD700');
    await createRole('Server Updates', '#F5F5F5');

    // Special + ORV (Staff Role — required for admin commands)
    await createRole('Partner', '#FF00FF', { mentionable: true });
    await createRole('Server Booster', '#C77DFF', { hoist: true, mentionable: true });
    await createRole('VIP Member', '#00CED1', { hoist: true, mentionable: true,
      permissions: [PermissionFlagsBits.UseExternalEmojis, PermissionFlagsBits.UseExternalStickers, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.PrioritySpeaker],
    });

    // 👑 ORV Role — yeh role wale hi admin commands (kick, ban, mute, setup) use kar sakte hain
    const orvRole = await createRole(config.staffRoleName, '#9B59B6', { hoist: true, mentionable: true,
      permissions: [
        PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers,
        PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ViewAuditLog,
        PermissionFlagsBits.MuteMembers, PermissionFlagsBits.DeafenMembers, PermissionFlagsBits.MoveMembers,
        PermissionFlagsBits.ManageNicknames, PermissionFlagsBits.ManageWebhooks,
      ],
    });

    // =============================================
    // ===== STEP 3: AUTO-CONFIGURE SETTINGS =====
    // =============================================

    // Find channels and configure
    const verifyCh = guild.channels.cache.find(c => c.name.includes('✅┃verify') || c.name.includes('verify'));
    const newVideoCh = guild.channels.cache.find(c => c.name.includes('🔔┃new-video') || c.name.includes('new-video'));
    const generalCh = guild.channels.cache.find(c => c.name.includes('💬┃general-chat') || c.name.includes('general-chat'));

    if (verifyCh) {
      db.updateSetting(guild.id, 'welcome_channel', verifyCh.id);
      db.updateSetting(guild.id, 'welcome_enabled', 1);
      // Goodbye channel — use the same verify channel as default (user can change via /setup_goodbye)
      const existingGoodbye = db.getSettings(guild.id).goodbye_channel;
      if (!existingGoodbye) {
        db.updateSetting(guild.id, 'goodbye_channel', verifyCh.id);
        db.updateSetting(guild.id, 'goodbye_enabled', 1);
      }
    }
    if (newVideoCh) {
      db.updateSetting(guild.id, 'announcements_channel', newVideoCh.id);
    }
    if (generalCh) {
      db.updateSetting(guild.id, 'levelup_channel', generalCh.id);
    }

    // =============================================
    // ===== SUMMARY =====
    // =============================================
    const embed = new EmbedBuilder()
      .setTitle('🏗️ Server Blueprint Complete! 🚀')
      .setDescription([
        '**Everything created in one go!** Your server is ready.',
        '',
        `**${progress.categories}** Categories · **${progress.channels}** Channels · **${progress.roles}** Roles Created`,
      ].join('\n'))
      .setColor(config.successColor)
      .addFields(
        { name: '📂 Categories', value: `${progress.categories}/6`, inline: true },
        { name: '📝 Channels', value: `${progress.channels}`, inline: true },
        { name: '🎭 Roles', value: `${progress.roles}`, inline: true },
        { name: '✨ Recommended', value: includeRecommended ? '✅ Included' : '❌ Skipped', inline: true },
      )
      .setTimestamp();

    if (progress.errors.length > 0) {
      embed.addFields({ name: '⚠️ Warnings', value: `\`\`\`${progress.errors.slice(0, 5).join('\n')}\`\`\``, inline: false });
    }

    embed.addFields({
      name: '📋 Next Steps',
      value: [
        '1️⃣ **/setup_verify** #✅┃verify @role — Set up verification button',
        '2️⃣ **/set_autorole** @role — Auto-role for new members',
        '3️⃣ **/fix_staff_channels staff_role:@ORV** — Give staff access',
        '4️⃣ **/play (song)** — Enjoy some music! 🎵',
      ].join('\n'),
      inline: false,
    });

    await interaction.editReply({ embeds: [embed] });
  },
};
