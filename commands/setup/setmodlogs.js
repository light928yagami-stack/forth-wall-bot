const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('set_mod_logs')
    .setDescription('📜 Set the mod-logs channel where moderation actions are logged')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('The channel to send mod-logs to (default: 📜┃mod-logs)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const channel = interaction.options.getChannel('channel') || interaction.channel;

    // Validate it's a text channel
    if (channel.type !== ChannelType.GuildText) {
      return interaction.reply({ content: '❌ Please select a **text channel** for mod-logs!', ephemeral: true });
    }

    // Check bot permissions in that channel
    if (!channel.permissionsFor(interaction.guild.members.me).has(['ViewChannel', 'SendMessages', 'EmbedLinks'])) {
      return interaction.reply({
        content: '❌ Mujhe us channel me **View Channel**, **Send Messages**, aur **Embed Links** permissions chahiye!',
        ephemeral: true,
      });
    }

    db.updateSetting(interaction.guild.id, 'mod_logs_channel', channel.id);

    const embed = new EmbedBuilder()
      .setTitle('📜 Mod-Logs Channel Set!')
      .setDescription(`✅ Mod-logs ab ${channel} me bheje jaayenge!`)
      .setColor(config.successColor)
      .addFields(
        { name: 'Channel', value: channel.toString(), inline: true },
        { name: 'Set by', value: interaction.user.toString(), inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    // Send a test log to confirm it works
    const { logModAction } = require('../../utils/modLogs');
    await logModAction(
      interaction.guild,
      '🔧 Test',
      interaction.user,
      interaction.user,
      'Mod-logs channel configured successfully! ✅'
    );
  },
};
