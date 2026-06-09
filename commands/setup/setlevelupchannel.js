const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_levelup_channel')
    .setDescription('⬆️ Set the channel for level-up notifications')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel for level-up messages')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const channel = interaction.options.getChannel('channel');

    db.updateSetting(interaction.guild.id, 'levelup_channel', channel.id);

    const embed = new EmbedBuilder()
      .setTitle('⬆️ Level-Up Channel Set')
      .setDescription(`Level-up notifications will be sent to ${channel}.`)
      .setColor(config.successColor)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
