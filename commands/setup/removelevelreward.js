const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('remove_level_reward')
    .setDescription('🗑️ Remove a level reward role')
    .addRoleOption(option =>
      option.setName('role')
        .setDescription('Role to remove from level rewards')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const role = interaction.options.getRole('role');

    db.removeLevelReward(interaction.guild.id, role.id);

    const embed = new EmbedBuilder()
      .setTitle('🗑️ Level Reward Removed')
      .setDescription(`The ${role} role reward has been removed.`)
      .setColor(config.embedColor)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
