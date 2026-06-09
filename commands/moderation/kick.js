const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const { logModAction, sendLevelBanNotification } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('👢 Kick a member from the server')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to kick')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for kick (required)')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);

    if (!member) {
      return interaction.reply({ content: '❌ User is not in this server.', ephemeral: true });
    }

    if (!member.kickable) {
      return interaction.reply({ content: '❌ I cannot kick this user. They might have higher permissions.', ephemeral: true });
    }

    try {
      await member.kick(reason);

      const embed = new EmbedBuilder()
        .setTitle('👢 Member Kicked')
        .setDescription(`**${user.tag}** has been kicked.`)
        .setColor(config.embedColor)
        .addFields(
          { name: 'Reason', value: reason, inline: false },
          { name: 'Moderator', value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs channel
      await logModAction(
        interaction.guild,
        'Kick',
        user,
        interaction.user,
        reason
      );

      // 📌 Send notification to level-up-and-ban channel
      await sendLevelBanNotification(
        interaction.guild,
        'Kick',
        user,
        interaction.user,
        reason
      );
    } catch (error) {
      await interaction.reply({ content: '❌ Failed to kick the user.', ephemeral: true });
    }
  },
};
