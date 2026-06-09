const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const { logModAction } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('🔊 Remove timeout/mute from a member')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to unmute')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for unmuting')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      return interaction.reply({ content: '❌ **User is not in this server!**', ephemeral: true });
    }

    if (!member.moderatable) {
      return interaction.reply({ content: '❌ **Cannot unmute!** This user has higher permissions than me.', ephemeral: true });
    }

    // Check if user is actually timed out
    if (!member.communicationDisabledUntil || member.communicationDisabledUntil < new Date()) {
      return interaction.reply({ content: `❌ **${user.tag}** is not currently timed out!`, ephemeral: true });
    }

    try {
      // Set timeout to null to remove it
      await member.timeout(null, reason);

      const embed = new EmbedBuilder()
        .setTitle('🔊 Member Unmuted')
        .setDescription(`**${user.tag}**'s timeout has been removed!`)
        .setColor(config.successColor)
        .addFields(
          { name: '📝 Reason', value: reason, inline: false },
          { name: '👮 Moderator', value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs channel
      await logModAction(
        interaction.guild,
        'Unmute',
        user,
        interaction.user,
        reason
      );
    } catch (error) {
      console.error('Unmute error:', error);
      await interaction.reply({ content: `❌ **Unmute fail!** ${error.message}`, ephemeral: true });
    }
  },
};
