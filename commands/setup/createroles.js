const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('create_roles')
    .setDescription('🎭 Auto-create all server roles (Management, Prestige, Gaming, Notifications, Special)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction, client) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;

    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need **Manage Roles** permission!');
    }

    let created = 0;
    let skipped = 0;
    let errors = [];

    async function createRole(name, hexColor, options = {}) {
      try {
        // Check if role already exists
        const existing = guild.roles.cache.find(r => r.name === name);
        if (existing) {
          skipped++;
          return existing;
        }

        const role = await guild.roles.create({
          name,
          color: hexColor,
          hoist: options.hoist ?? false,
          mentionable: options.mentionable ?? false,
          permissions: options.permissions ?? [],
          reason: 'Auto-created by /create_roles',
        });
        created++;
        return role;
      } catch (err) {
        errors.push(`❌ ${name}: ${err.message}`);
        return null;
      }
    }

    // =============================================
    // SECTION 1: MANAGEMENT (The Power)
    // =============================================
    await createRole('👑┃The Visionary', '#FF3131', {
      hoist: true,
      mentionable: true,
    });

    await createRole('🛡️┃The Overseer', '#FFD700', {
      hoist: true,
      mentionable: true,
      permissions: [
        PermissionFlagsBits.ManageGuild,        // Server settings manage kar sake
        PermissionFlagsBits.ManageChannels,      // Channels create/edit/delete
        PermissionFlagsBits.ManageMessages,      // Messages delete/edit
        PermissionFlagsBits.ViewAuditLog,        // Dekh sake kaun kya kar raha
        PermissionFlagsBits.ModerateMembers,     // Timeout kar sake
        PermissionFlagsBits.KickMembers,         // Kick kar sake
        PermissionFlagsBits.BanMembers,          // Ban kar sake (admin hai to do)
        PermissionFlagsBits.PrioritySpeaker,     // VC mein priority
        PermissionFlagsBits.ReadMessageHistory,  // Purani messages padh sake
      ],
    });

    await createRole('⚔️┃The Sentinel', '#0096FF', {
      hoist: true,
      mentionable: true,
      permissions: [
        PermissionFlagsBits.ModerateMembers,     // Timeout kar sake
        PermissionFlagsBits.KickMembers,         // Kick kar sake
        PermissionFlagsBits.BanMembers,          // Ban kar sake (mod hai to)
        PermissionFlagsBits.ManageMessages,      // Delete messages
        PermissionFlagsBits.ReadMessageHistory,  // Purani messages padh sake
        PermissionFlagsBits.ViewAuditLog,        // Caught in 4K
        PermissionFlagsBits.MuteMembers,         // Voice mute
        PermissionFlagsBits.DeafenMembers,       // Voice deafen
        PermissionFlagsBits.MoveMembers,         // Move between VCs
      ],
    });

    await createRole('🎖️┃The Vanguard', '#87CEEB', {
      hoist: true,
      permissions: [
        PermissionFlagsBits.ModerateMembers,     // Sirf timeout (trial basis)
        PermissionFlagsBits.ManageMessages,      // Messages clean kar sake
        PermissionFlagsBits.ReadMessageHistory,  // Dekh sake kya ho raha
      ],
    });

    await createRole('🛠️┃System Architect', '#555555', {
      hoist: true,
      permissions: [
        PermissionFlagsBits.ManageWebhooks,      // Bot/webhook setup
        PermissionFlagsBits.ViewAuditLog,        // Debugging ke liye
        PermissionFlagsBits.ManageNicknames,     // Nicknames manage
        PermissionFlagsBits.ReadMessageHistory,  // Technical logs padhne ke liye
      ],
    });

    // =============================================
    // SECTION 2: LOYALTY & PRESTIGE (The Status)
    // =============================================
    await createRole('Mythic Legend', '#00E5FF', { hoist: true });
    await createRole('Elite Vanguard', '#FFE135', { hoist: true });
    await createRole('Rising Star', '#E8E8E8', { hoist: true });
    await createRole('Community Recruit', '#90EE90', { hoist: true });
    await createRole('The Newbie', '#A9A9A9');
    await createRole('OG Member', '#800080', { hoist: true, mentionable: true });

    // =============================================
    // SECTION 3: GAMING ROLES (The Interests)
    // =============================================
    await createRole('Valorant Radiant', '#FF0000');
    await createRole('MC Architect', '#32CD32');
    await createRole('GTA Legend', '#FFD700');
    await createRole('Variety Gamer', '#FF69B4');

    // =============================================
    // SECTION 4: NOTIFICATION ROLES (The Alerts)
    // =============================================
    await createRole('Stream Alerts', '#FF4444');
    await createRole('Video Alerts', '#89CFF0');
    await createRole('Event Alerts', '#FFD700');
    await createRole('Server Updates', '#F5F5F5');

    // =============================================
    // SECTION 5: SPECIAL ROLES (The Niche)
    // =============================================
    await createRole('Partner', '#FF00FF', { mentionable: true });
    await createRole('Server Booster', '#C77DFF', { hoist: true, mentionable: true });
    await createRole('VIP Member', '#00CED1', { 
      hoist: true, 
      mentionable: true,
      permissions: [
        PermissionFlagsBits.UseExternalEmojis,   // Outside emojis use kar sake
        PermissionFlagsBits.UseExternalStickers, // Outside stickers use kar sake
        PermissionFlagsBits.AttachFiles,         // Files attach kar sake
        PermissionFlagsBits.PrioritySpeaker,     // VC priority
      ],
    });

    // =============================================
    // SECTION 6: ONBOARDING ROLES (Self-Selection via Discord Onboarding)
    // =============================================
    await createRole('Subscriber', '#FF4444');
    await createRole('New Subscriber', '#FF8C00');
    await createRole('Visitor', '#A9A9A9');
    await createRole('Girl', '#FF69B4');
    await createRole('Boy', '#0096FF');
    await createRole('Prefer not to say', '#808080');
    await createRole('Under 18', '#FFD700');
    await createRole('Adult', '#DC143C');

    // =============================================
    // SUMMARY
    // =============================================
    const total = 30;
    const embed = new EmbedBuilder()
      .setTitle('🎭 Role Creation Complete!')
      .setDescription(`**${created}** new roles created | **${skipped}** already existed | Out of ${total} total`)
      .setColor(config.successColor)
      .setTimestamp();

    if (created > 0 || skipped > 0) {
      const managementRoles = ['👑┃The Visionary', '🛡️┃The Overseer', '⚔️┃The Sentinel', '🎖️┃The Vanguard', '🛠️┃System Architect'];
      const prestigeRoles = ['Mythic Legend', 'Elite Vanguard', 'Rising Star', 'Community Recruit', 'The Newbie', 'OG Member'];
      const gamingRoles = ['Valorant Radiant', 'MC Architect', 'GTA Legend', 'Variety Gamer'];
      const notifRoles = ['Stream Alerts', 'Video Alerts', 'Event Alerts', 'Server Updates'];
      const specialRoles = ['Partner', 'Server Booster', 'VIP Member'];

      embed.addFields(
        { 
          name: '👑 Management (Power)', 
          value: managementRoles.map(r => guild.roles.cache.find(role => role.name === r) ? `✅ ${r}` : `❌ ${r}`).join('\n'),
          inline: true 
        },
        { 
          name: '💎 Prestige (Status)', 
          value: prestigeRoles.map(r => guild.roles.cache.find(role => role.name === r) ? `✅ ${r}` : `❌ ${r}`).join('\n'),
          inline: true 
        },
        { 
          name: '🎮 Gaming (Self-Roles)', 
          value: gamingRoles.map(r => guild.roles.cache.find(role => role.name === r) ? `✅ ${r}` : `❌ ${r}`).join('\n'),
          inline: true 
        },
        { 
          name: '🔔 Notification Roles', 
          value: notifRoles.map(r => guild.roles.cache.find(role => role.name === r) ? `✅ ${r}` : `❌ ${r}`).join('\n'),
          inline: true 
        },
        { 
          name: '🎫 Special', 
          value: specialRoles.map(r => guild.roles.cache.find(role => role.name === r) ? `✅ ${r}` : `❌ ${r}`).join('\n'),
          inline: true 
        },
      );
    }

    if (errors.length > 0) {
      embed.addFields({
        name: '⚠️ Errors',
        value: `\`\`\`${errors.slice(0, 5).join('\n')}\`\`\``,
        inline: false,
      });
    }

    embed.addFields({
      name: '📋 Recommended Next Steps',
      value: [
        '1️⃣ **Server Settings → Roles** → Arrange roles (put Management at the top)',
        '2️⃣ Give **🛡️┃The Overseer** and **⚔️┃The Sentinel** access to staff channels',
        '3️⃣ **/fix_staff_channels staff_role: @ORV** — grant access if already created',
        '4️⃣ Let users select gaming roles (self-roles setup)',
      ].join('\n'),
      inline: false,
    });

    await interaction.editReply({ embeds: [embed] });
  },
};
