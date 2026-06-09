const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_announcements')
    .setDescription('📢 Set the announcements channel for YouTube notifications')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel for announcements')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const channel = interaction.options.getChannel('channel');

    db.updateSetting(interaction.guild.id, 'announcements_channel', channel.id);

    const embed = new EmbedBuilder()
      .setTitle('📢 Announcements Channel Set')
      .setDescription(`YouTube video notifications will be posted in ${channel}.`)
      .setColor(config.successColor)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
