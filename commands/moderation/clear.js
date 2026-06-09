const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const { logModAction } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('🧹 Clear messages in the channel')
    .addIntegerOption(option =>
      option.setName('amount')
        .setDescription('Number of messages to delete (1-100)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    const amount = interaction.options.getInteger('amount');

    try {
      const messages = await interaction.channel.bulkDelete(amount, true);

      const embed = new EmbedBuilder()
        .setTitle('🧹 Messages Cleared')
        .setDescription(`Deleted **${messages.size}** messages in ${interaction.channel}.`)
        .setColor(config.successColor)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] }).then(msg => {
        setTimeout(() => msg.delete().catch(() => {}), 3000);
      });

      // Log to mod-logs channel
      await logModAction(
        interaction.guild,
        'Clear',
        null,
        interaction.user,
        `${messages.size} messages deleted in #${interaction.channel.name}`,
        [{ name: 'Channel', value: interaction.channel.toString(), inline: true }]
      );
    } catch (error) {
      await interaction.reply({ content: '❌ Failed to delete messages. Messages older than 14 days cannot be bulk deleted.', ephemeral: true });
    }
  },
};
