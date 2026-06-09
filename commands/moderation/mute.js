const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const { logModAction, sendLevelBanNotification } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('🔇 Timeout/mute a member')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to mute')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for mute (required)')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('duration')
        .setDescription('Duration in minutes (default: 10)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const duration = (interaction.options.getInteger('duration') || 10) * 60 * 1000;
    const reason = interaction.options.getString('reason');

    if (duration > 28 * 24 * 60 * 60 * 1000) {
      return interaction.reply({ content: '❌ Timeout cannot exceed 28 days.', ephemeral: true });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      return interaction.reply({ content: '❌ User is not in this server.', ephemeral: true });
    }

    if (!member.moderatable) {
      return interaction.reply({ content: '❌ I cannot mute this user.', ephemeral: true });
    }

    try {
      await member.timeout(duration, reason);

      const durationMinutes = duration / 60000;

      const embed = new EmbedBuilder()
        .setTitle('🔇 Member Muted')
        .setDescription(`**${user.tag}** has been muted.`)
        .setColor('#F39C12')
        .addFields(
          { name: 'Duration', value: `${durationMinutes} minutes`, inline: true },
          { name: 'Reason', value: reason, inline: false },
          { name: 'Moderator', value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs channel
      await logModAction(
        interaction.guild,
        'Mute',
        user,
        interaction.user,
        reason,
        [{ name: 'Duration', value: `${durationMinutes} minutes`, inline: true }]
      );

      // 📌 Send notification to level-up-and-ban channel
      await sendLevelBanNotification(
        interaction.guild,
        'Mute',
        user,
        interaction.user,
        reason,
        `${durationMinutes} minutes`
      );
    } catch (error) {
      await interaction.reply({ content: '❌ Failed to mute the user.', ephemeral: true });
    }
  },
};
