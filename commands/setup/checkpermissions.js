const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('check_permissions')
    .setDescription('🔍 Check if the bot has all required permissions to work properly'),

  async execute(interaction) {
    const guild = interaction.guild;
    const botMember = guild.members.me;

    // All permissions the bot needs
    const requiredPermissions = [
      { name: 'View Channels', flag: PermissionFlagsBits.ViewChannel, emoji: '👁️', critical: true },
      { name: 'Send Messages', flag: PermissionFlagsBits.SendMessages, emoji: '💬', critical: true },
      { name: 'Embed Links', flag: PermissionFlagsBits.EmbedLinks, emoji: '🔗', critical: true },
      { name: 'Read Message History', flag: PermissionFlagsBits.ReadMessageHistory, emoji: '📖', critical: true },
      { name: 'Manage Messages', flag: PermissionFlagsBits.ManageMessages, emoji: '🧹', critical: true },
      { name: 'Moderate Members (Timeout)', flag: PermissionFlagsBits.ModerateMembers, emoji: '⏰', critical: true },
      { name: 'Ban Members', flag: PermissionFlagsBits.BanMembers, emoji: '🔨', critical: true },
      { name: 'Kick Members', flag: PermissionFlagsBits.KickMembers, emoji: '👢', critical: true },
      { name: 'Manage Channels', flag: PermissionFlagsBits.ManageChannels, emoji: '🔒', critical: true },
      { name: 'Manage Roles', flag: PermissionFlagsBits.ManageRoles, emoji: '🎭', critical: true },
      { name: 'Administrator', flag: PermissionFlagsBits.Administrator, emoji: '👑', critical: true },
      { name: 'Attach Files', flag: PermissionFlagsBits.AttachFiles, emoji: '📎', critical: false },
      { name: 'Use External Emojis', flag: PermissionFlagsBits.UseExternalEmojis, emoji: '😀', critical: false },
      { name: 'Move Members (VC)', flag: PermissionFlagsBits.MoveMembers, emoji: '🔊', critical: false },
      { name: 'Mute Members (VC)', flag: PermissionFlagsBits.MuteMembers, emoji: '🔇', critical: false },
      { name: 'Deafen Members (VC)', flag: PermissionFlagsBits.DeafenMembers, emoji: '🔇', critical: false },
      { name: 'Manage Nicknames', flag: PermissionFlagsBits.ManageNicknames, emoji: '✏️', critical: false },
      { name: 'Manage Webhooks', flag: PermissionFlagsBits.ManageWebhooks, emoji: '🪝', critical: false },
    ];

    const botPerms = botMember.permissions;
    const hasAdmin = botPerms.has(PermissionFlagsBits.Administrator);

    // Check bot role position
    const botRole = botMember.roles.highest;
    const botRolePosition = botRole.position;
    const totalRoles = guild.roles.cache.size;
    const isTopRole = botRolePosition >= Math.max(...guild.roles.cache.map(r => r.position));

    // Build permission status
    const permLines = requiredPermissions.map(p => {
      const has = hasAdmin || botPerms.has(p.flag);
      const status = has ? '✅' : (p.critical ? '❌ **MISSING!**' : '❌');
      return `${status} ${p.emoji} ${p.name}`;
    });

    // Count missing critical permissions
    const missingCritical = hasAdmin ? 0 : requiredPermissions
      .filter(p => p.critical && !botPerms.has(p.flag))
      .length;

    const embed = new EmbedBuilder()
      .setTitle('🔍 Bot Permissions Check')
      .setColor(missingCritical === 0 ? config.successColor : config.errorColor)
      .setThumbnail(botMember.user.displayAvatarURL({ dynamic: true, size: 128 }))
      .setDescription([
        `Bot: **${botMember.user.tag}**`,
        `Server: **${guild.name}**`,
        ``,
        `**Bot Role Position:** ${botRolePosition}/${totalRoles} ${isTopRole ? '👑 (Top!)' : '⬆️ (Move it higher!)'}`,
        `**Administrator:** ${hasAdmin ? '✅ Yes - Full Power!' : '❌ No - Limited Power'}`,
        ``,
        hasAdmin 
          ? '👑 **Bot has Administrator — can do everything!**' 
          : missingCritical > 0 
            ? `⚠️ **${missingCritical} critical permission${missingCritical > 1 ? 's' : ''} missing!**`
            : '✅ **All critical permissions granted!**',
      ].join('\n'))
      .addFields(
        { 
          name: `${hasAdmin ? '👑' : '🔐'} Permissions (${hasAdmin ? 'ALL - Admin' : requiredPermissions.length})`, 
          value: permLines.join('\n'), 
          inline: false 
        },
        {
          name: '⚠️ Role Hierarchy',
          value: [
            `Bot role **${botRole.name}** is at position **${botRolePosition}/${totalRoles}**.`,
            '',
            '⛔ Bot **CANNOT** timeout/ban members with roles higher than it!',
            '✅ Bot **CAN** timeout/ban members with roles lower than it.',
            '',
            isTopRole 
              ? '✅ **Bot role is at the top!** Can timeout/ban anyone.'
              : `⬆️ **Move bot role higher!** Server Settings → Roles → Drag **${botRole.name}** up.`,
          ].join('\n'),
          inline: false,
        },
        {
          name: '🔧 Quick Fix',
          value: [
            '**Option 1: Give Bot Administrator (Recommended)**',
            'Server Settings → Roles → Bot role → Enable **Administrator** ✅',
            '',
            '**Option 2: Move Bot Role Higher**',
            `Server Settings → Roles → Drag **${botRole.name}** to the top`,
            '',
            '**Option 3: Re-invite with Admin**',
            'Remove the bot and re-invite with `/bot_invite` with admin permissions',
          ].join('\n'),
          inline: false,
        }
      )
      .setFooter({ text: 'Give the bot Administrator permission for full functionality!' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
