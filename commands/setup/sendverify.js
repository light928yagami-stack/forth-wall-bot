const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('send_verify')
    .setDescription('📨 Re-send the verification embed in the configured verify channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction, client) {
    try {
      await interaction.deferReply({ flags: 64 });
    } catch {
      return interaction.editReply('⏱️ Interaction expired. Please run the command again.').catch(() => {});
    }

    const settings = db.getSettings(interaction.guild.id);
    const channelId = settings.verify_channel;
    const roleId = settings.verify_role;

    if (!channelId || !roleId) {
      return interaction.editReply('❌ **Verification system is not set up yet!**\nUse `/setup_verify` first to configure the channel and role.');
    }

    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      return interaction.editReply('❌ The configured verify channel no longer exists. Please run `/setup_verify` again.');
    }

    const role = await interaction.guild.roles.fetch(roleId).catch(() => null);
    if (!role) {
      return interaction.editReply('❌ The configured verify role no longer exists. Please run `/setup_verify` again.');
    }

    // Create verify button
    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('verify_me')
          .setLabel('✅ Verify Me!')
          .setStyle(ButtonStyle.Success)
          .setEmoji('✅')
      );

    // Build embed
    const embed = new EmbedBuilder()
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
      .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }) || null)
      .addFields(
        { name: '🎯 Role after verify', value: `${role}`, inline: true },
        { name: '👥 Server Members', value: `${interaction.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: 'Click the button below to get verified!' })
      .setTimestamp();

    try {
      const verifyMsg = await channel.send({
        content: '━━━━━━━━━━━━━━━━━━━━━━━━━',
        embeds: [embed],
        components: [row],
      });

      await verifyMsg.pin().catch(() => {});

      const successEmbed = new EmbedBuilder()
        .setTitle('📨 Verification Embed Sent!')
        .setDescription(`Verification message has been re-sent in ${channel}.`)
        .setColor(config.successColor)
        .setTimestamp();

      await interaction.editReply({ embeds: [successEmbed] });
    } catch (error) {
      console.error('Send verify error:', error.message);
      await interaction.editReply(`❌ Failed to send message in ${channel}. Check my permissions.`);
    }
  },
};
