const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('📋 Check warnings for a member')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to check')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const warnings = db.getUserWarnings(interaction.guild.id, user.id);

    if (warnings.length === 0) {
      const embed = new EmbedBuilder()
        .setTitle('✅ Clean Record')
        .setDescription(`**${user.tag}** has no warnings.`)
        .setColor(config.successColor)
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    const warningList = warnings.map((w, i) => 
      `**${i + 1}.** ${w.reason} — <t:${Math.floor(w.timestamp / 1000)}:R>`
    ).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('📋 Warnings')
      .setDescription(`**${user.tag}** has ${warnings.length}/3 warnings.\n\n${warningList}`)
      .setColor('#F39C12')
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
