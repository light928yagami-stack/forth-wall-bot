const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { Routes } = require('discord.js');
const { DiscordSnowflake } = require('@sapphire/snowflake');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_onboarding')
    .setDescription('🚀 Auto-configure Discord Onboarding — questions, roles & channels')
    .addBooleanOption(option =>
      option.setName('dry_run')
        .setDescription('Preview what will happen — nothing will be applied')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  cooldown: 120,

  async execute(interaction, client) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const dryRun = interaction.options.getBoolean('dry_run') ?? false;
    const steps = [];
    const errors = [];

    // ===== PERMISSION CHECKS =====
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.editReply('❌ I need **Manage Server** permission — Onboarding API requires it!');
    }
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need **Manage Roles** permission!');
    }
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.editReply('❌ I need **Manage Channels** permission!');
    }

    // ===== COMMUNITY MODE CHECK =====
    if (!guild.rulesChannelId) {
      return interaction.editReply(
        '❌ **Community Mode is not enabled!**\n\n' +
        'Go to **Server Settings → Enable Community** first.\n' +
        'Only then can I set up Onboarding.'
      );
    }
    steps.push('✅ Community Mode — Enabled');

    // ===== CREATE ROLES IF MISSING =====
    const roleConfigs = [
      { name: 'Member',       color: '#2ECC71' },
      { name: 'Subscriber',   color: '#FF4444' },
      { name: 'New Subscriber', color: '#FF8C00' },
      { name: 'Visitor',      color: '#A9A9A9' },
      { name: 'Girl',         color: '#FF69B4' },
      { name: 'Boy',          color: '#0096FF' },
      { name: 'Prefer not to say', color: '#808080' },
      { name: 'Under 18',     color: '#FFD700' },
      { name: 'Adult',        color: '#DC143C' },
    ];

    const roleMap = new Map();
    for (const cfg of roleConfigs) {
      let role = guild.roles.cache.find(r => r.name === cfg.name);
      if (!role && !dryRun) {
        try {
          role = await guild.roles.create({
            name: cfg.name,
            color: cfg.color,
            hoist: false,
            mentionable: false,
            reason: 'Auto-created for Onboarding',
          });
        } catch (e) {
          errors.push(`❌ ${cfg.name} — create failed: ${e.message}`);
          steps.push(`❌ ${cfg.name} — Create failed`);
          continue;
        }
      }
      if (role) roleMap.set(cfg.name, role);
      steps.push(`${role ? '✅' : '❌'} @${cfg.name} — ${role ? 'Ready' : 'Not found'}`);
    }

    // ===== FIND CHANNELS =====
    const channelPatterns = [
      { key: 'rules',         patterns: ['rules', '📜'] },
      { key: 'verify',        patterns: ['verify', '✅'] },
      { key: 'self-roles',    patterns: ['self', 'role', '🎭'] },
      { key: 'announcements', patterns: ['announce', '📢'] },
      { key: 'general',       patterns: ['general', '💬'] },
      { key: 'bot-commands',  patterns: ['bot', '🤖'] },
      { key: 'new-video',     patterns: ['new-video', 'new_video', '🔔'] },
      { key: 'sneak-peeks',   patterns: ['sneak', 'peek', '👀'] },
      { key: 'schedule',      patterns: ['schedule', 'upload', '📅'] },
      { key: 'milestones',    patterns: ['milestone', '🏆'] },
      { key: 'media',         patterns: ['media', 'gallery', '🖼️'] },
      { key: 'suggestions',   patterns: ['suggestion', '💡'] },
      { key: 'giveaways',     patterns: ['giveaway', '🎁'] },
    ];

    const channelMap = new Map();
    for (const { key, patterns } of channelPatterns) {
      const ch = guild.channels.cache.find(c =>
        patterns.some(p => c.name.toLowerCase().includes(p))
      );
      if (ch) channelMap.set(key, ch);
    }

    // ===== BUILD PROMPTS =====
    const r = (name) => roleMap.get(name)?.id;
    const c = (key) => channelMap.get(key)?.id;

    const prompts = [
      // Q1 — Fan Connection
      {
        title: 'Are you a subscriber?',
        singleSelect: true,
        required: true,
        inOnboarding: true,
        type: 0, // MultipleChoice
        options: [
          { title: "Yes, I'm a Subscriber!", description: 'You already subscribe!',    roles: r('Subscriber') ? [r('Subscriber')] : [],     emoji: '✅' },
          { title: 'Just subscribed now!',    description: 'Welcome new subscriber!',   roles: r('New Subscriber') ? [r('New Subscriber')] : [], emoji: '🔔' },
          { title: 'Just checking out',       description: 'Feel free to look around!', roles: r('Visitor') ? [r('Visitor')] : [],            emoji: '👀' },
        ],
      },
      // Q2 — Gender
      {
        title: 'What is your gender?',
        singleSelect: true,
        required: false,
        inOnboarding: true,
        type: 0,
        options: [
          { title: 'Girl',            roles: r('Girl') ? [r('Girl')] : [],                   emoji: '👩' },
          { title: 'Boy',             roles: r('Boy') ? [r('Boy')] : [],                     emoji: '👦' },
          { title: 'Prefer not to say', roles: r('Prefer not to say') ? [r('Prefer not to say')] : [], emoji: '😶' },
        ],
      },
      // Q3 — Age Group
      {
        title: 'What is your age group?',
        singleSelect: true,
        required: false,
        inOnboarding: true,
        type: 0,
        options: [
          { title: 'Under 18', roles: r('Under 18') ? [r('Under 18')] : [], emoji: '👶' },
          { title: 'Adult',    roles: r('Adult') ? [r('Adult')] : [],       emoji: '🔞' },
        ],
      },
      // Q4 — Community Engagement
      {
        title: 'How would you like to interact?',
        singleSelect: false,
        required: false,
        inOnboarding: true,
        type: 0,
        options: [
          { title: 'Chatting',       description: 'Hang out in general chat',     channels: c('general') ? [c('general')] : [],     emoji: '💬' },
          { title: 'Memes & Media',  description: 'Share memes and media',        channels: c('media') ? [c('media')] : [],        emoji: '🖼️' },
          { title: 'Suggestions',    description: 'Share your ideas',             channels: c('suggestions') ? [c('suggestions')] : [], emoji: '💡' },
          { title: 'Giveaways',      description: 'Participate in giveaways',     channels: c('giveaways') ? [c('giveaways')] : [], emoji: '🎁' },
        ],
      },
    ];

    // Default channels that new members get opted into
    const defaultChannelIds = [
      c('rules'), c('verify'), c('self-roles'), c('announcements'),
      c('general'), c('bot-commands'),
    ].filter(Boolean);

    // Default role IDs (always @Member)
    const defaultRoleIds = [r('Member')].filter(Boolean);

    // ===== DRY RUN =====
    if (dryRun) {
      const dryEmbed = new EmbedBuilder()
        .setTitle('🔍 Dry Run — Preview')
        .setDescription('This is what will be set up when you run **without dry_run**:')
        .setColor('#FEE75C')
        .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null);

      if (steps.length > 0) {
        dryEmbed.addFields({ name: '📋 Steps', value: steps.join('\n'), inline: false });
      }

      dryEmbed.addFields(
        {
          name: '❓ Questions',
          value: `${prompts.length} questions with ${prompts.reduce((s, p) => s + p.options.length, 0)} total options`,
          inline: true,
        },
        {
          name: '🎭 Default Role',
          value: r('Member') ? `✅ @Member ✅` : '❌ @Member not available',
          inline: true,
        },
        {
          name: '📢 Default Channels',
          value: defaultChannelIds.length > 0
            ? defaultChannelIds.map(id => `<#${id}>`).join(' ')
            : '⚠️ No channels found — they will show in onboarding but not as default',
          inline: false,
        },
      );

      // Show role assignments per prompt
      const roleAssignments = prompts.map(p => {
        const roles = p.options.filter(o => o.roles?.length > 0).map(o =>
          `  ${o.emoji || '•'} ${o.title} → <@&${o.roles[0]}>`
        ).join('\n');
        return roles ? `**${p.title}:**\n${roles}` : null;
      }).filter(Boolean);

      if (roleAssignments.length > 0) {
        dryEmbed.addFields({
          name: '🎯 Role Assignments',
          value: roleAssignments.join('\n\n'),
          inline: false,
        });
      }

      dryEmbed
        .setFooter({ text: 'Run /setup_onboarding (without dry_run) to apply' })
        .setTimestamp();

      return interaction.editReply({ embeds: [dryEmbed] });
    }

    // ===== APPLY ONBOARDING =====
    // Fetch existing onboarding to reuse prompt IDs (ensures clean update)
    let existingPromptIds = [];
    try {
      const existing = await guild.fetchOnboarding();
      if (existing?.prompts) {
        existingPromptIds = [...existing.prompts.values()].map(p => p.id);
      }
    } catch {
      // No existing onboarding — that's fine, will create new
    }

    // Build prompts payload — reuse existing IDs for positional matching
    // If no existing ID (first-time setup), generate one (Discord API requires them)
    const promptsPayload = prompts.map((prompt, i) => ({
      id: existingPromptIds[i] ?? DiscordSnowflake.generate().toString(),
      title: prompt.title,
      single_select: prompt.singleSelect,
      required: prompt.required,
      in_onboarding: prompt.inOnboarding,
      type: prompt.type,
      options: prompt.options.map(option => ({
        title: option.title,
        description: option.description,
        channel_ids: option.channels || [],
        role_ids: option.roles || [],
        emoji_name: option.emoji || undefined,
      })),
    }));

    // Prepare the full body including default_role_ids
    const body = {
      prompts: promptsPayload,
      default_channel_ids: defaultChannelIds,
      default_role_ids: defaultRoleIds,
      enabled: true,
      mode: 1, // Advanced mode (custom questions)
    };

    try {
      await client.rest.put(Routes.guildOnboarding(guild.id), {
        body,
        reason: 'Onboarding auto-configured by /setup_onboarding',
      });
    } catch (apiErr) {
      console.error('Onboarding API error:', apiErr);
      return interaction.editReply(
        '❌ **Onboarding setup failed!**\n\n' +
        `Error: ${apiErr.message}\n\n` +
        '**Common fixes:**\n' +
        '• Ensure Community Mode is enabled (Server Settings → Enable Community)\n' +
        '• Ensure I have **Manage Server** permission\n' +
        '• Check that all roles exist and are not above my highest role\n' +
        '• Try again in a few seconds'
      );
    }

    // Also save @Member as auto_role in database — ensures role is assigned on join
    const memberRoleId = r('Member');
    if (memberRoleId) {
      try {
        db.updateSetting(guild.id, 'auto_role', memberRoleId);
        console.log(`✅ Auto-role (@Member) saved for ${guild.name}`);
      } catch (dbErr) {
        console.error('Failed to save auto-role:', dbErr.message);
      }
    }

    // ===== SUCCESS =====
    const successEmbed = new EmbedBuilder()
      .setTitle('🚀 Onboarding Fully Configured!')
      .setDescription([
        '✅ **Discord Onboarding** has been automatically configured!',
        '',
        '**What happens when a new member joins?**',
        '1️⃣ Onboarding screen will appear with ' + prompts.length + ' questions',
        '2️⃣ Member answers questions → roles are automatically assigned',
        '3️⃣ @Member role is given immediately (default role)',
        '4️⃣ Selected channels will be unlocked',
        '',
        '**⚙️ What was configured:**',
        `• ❓ ${prompts.length} questions with ${prompts.reduce((s, p) => s + p.options.length, 0)} options`,
        `• 🎭 ${defaultRoleIds.length > 0 ? '@Member as default role' : 'No default role (create @Member first)'}`,
        `• 📢 ${defaultChannelIds.length} default channels`,
        `• 🔄 Mode: Advanced (custom questions)`,
      ].join('\n'))
      .setColor(config.successColor || '#57F287')
      .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
      .setFooter({ text: 'Onboarding is now LIVE!' })
      .setTimestamp();

    await interaction.editReply({ embeds: [successEmbed] });

    // Also send a preview in the channel
    try {
      const previewEmbed = new EmbedBuilder()
        .setTitle('🌐 Server Onboarding is Live!')
        .setDescription([
          `New members will now see the onboarding screen with **${prompts.length} questions**.\n`,
          '**Questions included:**',
          ...prompts.map((p, i) =>
            `  **${i + 1}.** ${p.title} (${p.options.map(o => o.emoji || o.title).join(' ').substring(0, 60)})`
          ),
          '',
          '🎯 Roles are auto-assigned based on their answers!',
        ].join('\n'))
        .setColor(config.embedColor || '#5865F2')
        .setTimestamp();

      await interaction.channel.send({ embeds: [previewEmbed] }).catch(() => {});
    } catch { /* preview is optional */ }

    console.log(`🚀 Onboarding configured in ${guild.name} (${guild.id}) by ${interaction.user.tag}`);
  },
};
