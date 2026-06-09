const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_autorole')
    .setDescription('🎭 Set auto-role for new members')
    .addRoleOption(option =>
      option.setName('role')
        .setDescription('Role to assign to new members')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const role = interaction.options.getRole('role');

    // Check bot has Manage Roles permission
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: '❌ I do not have the Manage Roles permission. Please give me that permission first.', ephemeral: true });
    }

    if (role.position >= interaction.guild.members.me.roles.highest.position) {
      return interaction.reply({ content: '❌ I cannot assign a role higher than mine.', ephemeral: true });
    }

    db.updateSetting(interaction.guild.id, 'auto_role', role.id);

    const embed = new EmbedBuilder()
      .setTitle('🎭 Auto-Role Set')
      .setDescription(`New members will automatically get the ${role} role.`)
      .setColor(config.successColor)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
