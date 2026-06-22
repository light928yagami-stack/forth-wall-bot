const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const { logModAction, sendLevelBanNotification } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('🔨 Ban a member from the server')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to ban')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for ban (required)')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (member && !member.bannable) {
      return interaction.reply({ content: '❌ I cannot ban this user. They might have higher permissions.', ephemeral: true });
    }

    try {
      await interaction.guild.members.ban(user.id, { reason });

      const embed = new EmbedBuilder()
        .setTitle('🔨 Member Banned')
        .setDescription(`**${user.tag}** has been banned.`)
        .setColor(config.errorColor)
        .addFields(
          { name: 'Reason', value: reason, inline: false },
          { name: 'Moderator', value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs channel
      await logModAction(
        interaction.guild,
        'Ban',
        user,
        interaction.user,
        reason
      );

      // 📌 Send notification to level-up-and-ban channel
      await sendLevelBanNotification(
        interaction.guild,
        'Ban',
        user,
        interaction.user,
        reason
      );
    } catch (error) {
      await interaction.reply({ content: '❌ Failed to ban the user.', ephemeral: true });
    }
  },
};
