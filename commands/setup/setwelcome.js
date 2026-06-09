const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_welcome')
    .setDescription('👋 Set welcome message settings')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel for welcome messages')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('message')
        .setDescription('Welcome message (use {user}, {server}, {count} as placeholders)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const channel = interaction.options.getChannel('channel');
    const message = interaction.options.getString('message');

    db.updateSetting(interaction.guild.id, 'welcome_channel', channel.id);
    if (message) {
      db.updateSetting(interaction.guild.id, 'welcome_message', message);
    }
    db.updateSetting(interaction.guild.id, 'welcome_enabled', 1);

    const embed = new EmbedBuilder()
      .setTitle('👋 Welcome Settings Updated')
      .setColor(config.successColor)
      .addFields(
        { name: 'Channel', value: `${channel}`, inline: true },
        { name: 'Status', value: '✅ Enabled', inline: true },
        { name: 'Message', value: message ? `\`\`\`${message}\`\`\`` : 'Default message', inline: false }
      )
      .setFooter({ text: 'Use {user}, {server}, {count} in your message' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
