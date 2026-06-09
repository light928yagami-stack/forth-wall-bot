const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_level_reward')
    .setDescription('🎁 Set a role reward for reaching a specific level')
    .addIntegerOption(option =>
      option.setName('level')
        .setDescription('Level at which to assign the role')
        .setRequired(true)
        .setMinValue(1)
    )
    .addRoleOption(option =>
      option.setName('role')
        .setDescription('Role to assign when level is reached')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const level = interaction.options.getInteger('level');
    const role = interaction.options.getRole('role');

    // Check bot permissions
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({ content: '❌ I need the Manage Roles permission to assign roles.', ephemeral: true });
    }

    if (role.position >= interaction.guild.members.me.roles.highest.position) {
      return interaction.reply({ content: '❌ I cannot assign a role higher than mine.', ephemeral: true });
    }

    if (role.managed) {
      return interaction.reply({ content: '❌ I cannot assign bot-managed roles.', ephemeral: true });
    }

    db.setLevelReward(interaction.guild.id, role.id, level);
    db.updateSetting(interaction.guild.id, 'level_rewards_enabled', 1);

    const embed = new EmbedBuilder()
      .setTitle('🎁 Level Reward Added')
      .setDescription(`When someone reaches **Level ${level}**, they will get the ${role} role.`)
      .setColor(config.successColor)
      .addFields(
        { name: 'Level', value: `${level}`, inline: true },
        { name: 'Role', value: `${role}`, inline: true },
        { name: 'Status', value: '✅ Active', inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
