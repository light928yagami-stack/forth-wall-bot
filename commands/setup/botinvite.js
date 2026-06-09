const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('bot_invite')
    .setDescription('🔗 Get the bot invite link with all required permissions (Admin recommended)'),

  async execute(interaction) {
    const clientId = config.clientId;

    // Permission integer for Administrator + essential permissions
    // Administrator = 8, but we calculate all needed perms for clarity
    const requiredPerms = [
      PermissionFlagsBits.Administrator,       // 👑 Full power
      PermissionFlagsBits.ViewChannel,          // 👁️ See channels
      PermissionFlagsBits.SendMessages,         // 💬 Send messages
      PermissionFlagsBits.EmbedLinks,           // 🔗 Embed links
      PermissionFlagsBits.ReadMessageHistory,   // 📖 Read history
      PermissionFlagsBits.ManageMessages,       // 🧹 Delete messages
      PermissionFlagsBits.ModerateMembers,      // ⏰ Timeout
      PermissionFlagsBits.BanMembers,           // 🔨 Ban
      PermissionFlagsBits.KickMembers,          // 👢 Kick
      PermissionFlagsBits.ManageChannels,       // 🔒 Lock/unlock
      PermissionFlagsBits.ManageRoles,          // 🎭 Role management
      PermissionFlagsBits.AttachFiles,          // 📎 Files
      PermissionFlagsBits.UseExternalEmojis,    // 😀 External emojis
      PermissionFlagsBits.MoveMembers,          // 🔊 Move in VC
      PermissionFlagsBits.MuteMembers,          // 🔇 Mute in VC
      PermissionFlagsBits.DeafenMembers,        // 🔇 Deafen in VC
      PermissionFlagsBits.ManageNicknames,      // ✏️ Nicknames
      PermissionFlagsBits.ManageWebhooks,       // 🪝 Webhooks
    ];

    // Bitwise OR all permissions together
    let permInteger = 0n;
    for (const perm of requiredPerms) {
      permInteger |= perm;
    }

    // Generate invite URL with all permissions
    const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=${permInteger.toString()}&scope=bot%20applications.commands`;

    // Alternative: simpler URL with just Administrator
    const adminInviteUrl = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`;

    const embed = new EmbedBuilder()
      .setTitle('🔗 Bot Invite Link')
      .setDescription([
        'Use the button below to invite the bot with proper permissions:',
        '',
        '👑 **Administrator permission** is recommended — the bot can do everything:',
        '• ⏰ Can **timeout** any member',
        '• 🔨 Can **ban** any member',
        '• 👢 Can **kick** any member',
        '• 🔒 Can **lock/unlock** channels',
        '• 🎭 Can **assign** roles',
        '',
        '> ⚠️ **Note:** The bot can only timeout/ban members whose role',
        '> is **BELOW** the bot\'s role. So keep the bot\'s role',
        '> **at the top** of the role list!',
      ].join('\n'))
      .setColor(config.embedColor)
      .setTimestamp();

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setLabel('👑 Invite with Admin (Recommended)')
          .setStyle(ButtonStyle.Link)
          .setURL(adminInviteUrl),
        new ButtonBuilder()
          .setLabel('🔧 Custom Permissions')
          .setStyle(ButtonStyle.Link)
          .setURL(inviteUrl),
      );

    await interaction.reply({ embeds: [embed], components: [row] });
  },
};
