const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_server')
    .setDescription('🚀 Auto-create the complete server structure (7 categories, 30+ channels)')
    .addBooleanOption(option =>
      option.setName('include_recommended')
        .setDescription('Include recommended channels? (milestones, looking-to-play, etc.)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  cooldown: 300, // 5 min cooldown for safety

  async execute(interaction, client) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const includeRecommended = interaction.options.getBoolean('include_recommended') ?? true;

    // Check bot permissions
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.editReply('❌ I need the **Manage Channels** permission to create categories and channels!');
    }
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need the **Manage Roles** permission to set channel permissions!');
    }

    const progress = {
      categories: 0,
      channels: 0,
      errors: [],
    };

    // Helper: Create category
    async function createCategory(name, position) {
      try {
        const category = await guild.channels.create({
          name,
          type: ChannelType.GuildCategory,
          position,
        });
        progress.categories++;
        return category;
      } catch (err) {
        progress.errors.push(`Failed to create category "${name}": ${err.message}`);
        return null;
      }
    }

    // Helper: Create text channel in category
    async function createTextChannel(name, category, permissionOverwrites = []) {
      try {
        const channel = await guild.channels.create({
          name,
          type: ChannelType.GuildText,
          parent: category?.id || null,
          permissionOverwrites,
        });
        progress.channels++;
        return channel;
      } catch (err) {
        progress.errors.push(`Failed to create channel "#${name}": ${err.message}`);
        return null;
      }
    }

    // Helper: Create voice channel in category
    async function createVoiceChannel(name, category, userLimit = 0) {
      try {
        const channel = await guild.channels.create({
          name,
          type: ChannelType.GuildVoice,
          parent: category?.id || null,
          userLimit,
        });
        progress.channels++;
        return channel;
      } catch (err) {
        progress.errors.push(`Failed to create voice channel "${name}": ${err.message}`);
        return null;
      }
    }

    // =============================================
    // ===== CATEGORY 1: INFORMATION =====
    // =============================================
    const cat1 = await createCategory('📜 ┃ INFORMATION', 0);
    if (cat1) {
      // Read-only for @everyone
      const everyoneReadOnly = [
        {
          id: guild.id,
          deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.CreatePrivateThreads],
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
        },
        {
          id: client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels],
        },
      ];

      await createTextChannel('📜┃rules', cat1, everyoneReadOnly);
      await createTextChannel('📢┃announcements', cat1, everyoneReadOnly);
      await createTextChannel('🎭┃self-roles', cat1, everyoneReadOnly);
      await createTextChannel('🔗┃links', cat1, everyoneReadOnly);
      await createTextChannel('✅┃verify', cat1, everyoneReadOnly);
      if (includeRecommended) {
        await createTextChannel('📌┃server-info', cat1, everyoneReadOnly);
      }
    }

    // =============================================
    // ===== CATEGORY 2: COMMUNITY =====
    // =============================================
    const cat2 = await createCategory('💬 ┃ COMMUNITY', 1);
    if (cat2) {
      await createTextChannel('💬┃general-chat', cat2);
      await createTextChannel('🖼️┃media-gallery', cat2);
      await createTextChannel('🤖┃bot-commands', cat2);
      await createTextChannel('🌈┃off-topic', cat2);
      await createTextChannel('🎁┃giveaways', cat2);
    }

    // =============================================
    // ===== CATEGORY 3: YOUTUBE HUB =====
    // =============================================
    const cat3 = await createCategory('🎥 ┃ YOUTUBE HUB', 2);
    if (cat3) {
      // Read-only for @everyone (new-video & sneak-peeks)
      const readOnlyPerms = [
        {
          id: guild.id,
          deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.CreatePrivateThreads],
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
        },
        {
          id: client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels],
        },
      ];

      await createTextChannel('🔔┃new-video', cat3, readOnlyPerms);
      await createTextChannel('🎥┃sneak-peeks', cat3, readOnlyPerms);
      await createTextChannel('💡┃suggestions', cat3);
      await createTextChannel('🎬┃fan-clips', cat3);
      if (includeRecommended) {
        await createTextChannel('🏆┃milestones', cat3, readOnlyPerms);
        await createTextChannel('📅┃upload-schedule', cat3, readOnlyPerms);
      }
    }

    // =============================================
    // ===== CATEGORY 4: NOTIFICATIONS =====
    // =============================================
    const catNotif = await createCategory('🔔 ┃ NOTIFICATIONS', 3);
    if (catNotif) {
      // Read-only for @everyone
      const readOnlyPerms = [
        {
          id: guild.id,
          deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.CreatePrivateThreads],
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
        },
        {
          id: client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels],
        },
      ];

      await createTextChannel('⬆️┃level-up-and-ban', catNotif, readOnlyPerms);
    }

    // =============================================
    // ===== CATEGORY 5: GAMING ZONE =====
    // =============================================
    const cat4 = await createCategory('🎮 ┃ GAMING ZONE', 4);
    if (cat4) {
      await createTextChannel('🛡️┃valorant-hub', cat4);
      await createTextChannel('⛏️┃minecraft-world', cat4);
      await createTextChannel('🕹️┃other-games', cat4);
      if (includeRecommended) {
        await createTextChannel('🎮┃looking-to-play', cat4);
      }
    }

    // =============================================
    // ===== CATEGORY 5: VOICE LOBBY =====
    // =============================================
    const cat5 = await createCategory('🔊 ┃ VOICE LOBBY', 5);
    if (cat5) {
      await createVoiceChannel('🔊 Waiting Room', cat5, 0);   // No limit
      await createVoiceChannel('🔊 Duo 1', cat5, 2);
      await createVoiceChannel('🔊 Duo 2', cat5, 2);
      await createVoiceChannel('🔊 Trio 1', cat5, 3);
      await createVoiceChannel('🔊 Trio 2', cat5, 3);
      await createVoiceChannel('🔊 Squad 1', cat5, 4);
      await createVoiceChannel('🔊 Squad 2', cat5, 4);
      await createVoiceChannel('💤 AFK', cat5, 0);           // No limit
    }

    // =============================================
    // ===== CATEGORY 7: STAFF AREA =====
    // =============================================
    const cat6 = await createCategory('🛠️ ┃ STAFF AREA', 7);
    if (cat6) {
      // Pehle category ko hi private banao — @everyone ko ViewChannel se deny karo
      try {
        await cat6.permissionOverwrites.create(guild.id, {
          deny: [PermissionFlagsBits.ViewChannel],
        });
        await cat6.permissionOverwrites.create(client.user.id, {
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels],
        });
      } catch (e) {
        progress.errors.push(`Staff category permissions: ${e.message}`);
      }

      // Staff-only: deny @everyone, allow bot only
      // Server owner always has access by default (Discord rule), no need to add them
      const staffPerms = [
        {
          id: guild.id,
          deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
        },
        {
          id: client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels],
        },
      ];

      await createTextChannel('🛡️┃staff-chat', cat6, staffPerms);
      await createTextChannel('📜┃mod-logs', cat6, staffPerms);
      await createTextChannel('🎫┃ticket-handle', cat6, staffPerms);
      if (includeRecommended) {
        await createTextChannel('📋┃staff-notes', cat6, staffPerms);
      }
      
      // Note: Staff channels are created but only the bot and owner can see them.
      // When you create the ORV role, run /fix_staff_channels to give
      // @ORV role access to these channels.
    }

    // =============================================
    // ===== SUMMARY =====
    // =============================================
    const embed = new EmbedBuilder()
      .setTitle('🚀 Server Setup Complete!')
      .setDescription(`Your server has been transformed into the **Elite Gaming Blueprint**!`)
      .setColor(config.successColor)
      .addFields(
        { name: '📂 Categories Created', value: `${progress.categories} / 7`, inline: true },
        { name: '📝 Channels Created', value: `${progress.channels}`, inline: true },
        { name: '✨ Recommended', value: includeRecommended ? '✅ Included' : '❌ Skipped', inline: true },
      )
      .setTimestamp();

    if (progress.errors.length > 0) {
      embed.addFields({
        name: '⚠️ Warnings',
        value: `\`\`\`${progress.errors.slice(0, 5).join('\n')}\`\`\``,
        inline: false,
      });
    }

    embed.addFields({
      name: '📋 Next Steps',
      value: [
        '1️⃣ **/set_welcome** — Set welcome in ✅┃verify',
        '2️⃣ **/set_autorole** — Auto-role for new members',
        '3️⃣ **/set_announcements** — YouTube alerts in 🔔┃new-video',
        '4️⃣ **/set_levelup_channel** — Level-up notifs',
        '5️⃣ **/help** — See all commands',
        '6️⃣ **/fix_staff_channels** — Give ORV role access to staff channels',
      ].join('\n'),
      inline: false,
    });

    await interaction.editReply({ embeds: [embed] });
  },
};
