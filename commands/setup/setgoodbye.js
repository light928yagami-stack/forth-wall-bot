const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_goodbye')
    .setDescription('🚶 Set goodbye message settings')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel for goodbye messages')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('message')
        .setDescription('Goodbye message (use {user}, {server}, {member_count} as placeholders)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const channel = interaction.options.getChannel('channel');
    const message = interaction.options.getString('message');

    db.updateSetting(interaction.guild.id, 'goodbye_channel', channel.id);
    if (message) {
      db.updateSetting(interaction.guild.id, 'goodbye_message', message);
    }
    db.updateSetting(interaction.guild.id, 'goodbye_enabled', 1);

    const embed = new EmbedBuilder()
      .setTitle('🚶 Goodbye Settings Updated')
      .setColor(config.successColor)
      .addFields(
        { name: 'Channel', value: `${channel}`, inline: true },
        { name: 'Status', value: '✅ Enabled', inline: true },
        { name: 'Message', value: message ? `\`\`\`${message}\`\`\`` : 'Default message', inline: false }
      )
      .setFooter({ text: 'Use {user}, {server}, {member_count} in your message' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
