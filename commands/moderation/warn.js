const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');
const { logModAction } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('⚠️ Warn a member')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to warn')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for warning (required)')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction, client) {
    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    const warningId = db.addWarning(interaction.guild.id, user.id, interaction.user.id, reason);
    const warnings = db.getUserWarnings(interaction.guild.id, user.id);

    const embed = new EmbedBuilder()
      .setTitle('⚠️ Warning Issued')
      .setDescription(`**${user.tag}** has been warned.`)
      .setColor('#F39C12')
      .addFields(
        { name: 'Reason', value: reason, inline: false },
        { name: 'Warnings', value: `${warnings.length}/3`, inline: true },
        { name: 'Moderator', value: interaction.user.tag, inline: true }
      )
      .setFooter({ text: `Warning ID: ${warningId}` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      interaction.guild,
      'Warn',
      user,
      interaction.user,
      reason,
      [{ name: 'Warnings', value: `${warnings.length}/3`, inline: true }]
    );

    // Auto-ban at 3 warnings
    if (warnings.length >= 3) {
      try {
        const member = await interaction.guild.members.fetch(user.id);
        if (member && member.bannable) {
          await member.ban({ reason: 'Auto-ban: Reached 3 warnings' });
          
          const banEmbed = new EmbedBuilder()
            .setTitle('🔨 Auto-Banned')
            .setDescription(`**${user.tag}** was auto-banned for reaching 3 warnings.`)
            .setColor(config.errorColor)
            .setTimestamp();

          await interaction.channel.send({ embeds: [banEmbed] });
          db.clearWarnings(interaction.guild.id, user.id);

          // Log auto-ban to mod-logs
          await logModAction(
            interaction.guild,
            'Auto-Ban',
            user,
            client.user || interaction.user,
            'Auto-ban: Reached 3 warnings'
          );
        }
      } catch (error) {
        console.error('Auto-ban error:', error.message);
      }
    }
  },
};
