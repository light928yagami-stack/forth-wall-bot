const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_goodbye')
    .setDescription('🚶 Auto-set goodbye messages in a goodbye channel')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel for goodbye messages (default: auto-detect)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;

    // Use specified channel or auto-find
    let channel = interaction.options.getChannel('channel');
    if (!channel) {
      channel = guild.channels.cache.find(c =>
        c.name.includes('goodbye') || c.name.includes('good-bye')
      );
    }

    if (!channel) {
      return interaction.editReply({
        content: '❌ **Goodbye channel not found!** Create a channel named "goodbye" or specify one (`/setup_goodbye channel:#channel`).',
      });
    }

    // Build the goodbye message
    const goodbyeMsg = `▎ Member Left 🚶
▎
▎ {user} has left the community.
▎ Total members remaining: {member_count}`;

    // Save to database — ONLY goodbye settings
    db.updateSetting(guild.id, 'goodbye_channel', channel.id);
    db.updateSetting(guild.id, 'goodbye_message', goodbyeMsg);
    db.updateSetting(guild.id, 'goodbye_enabled', 1);

    // Send test goodbye
    try {
      const testEmbed = new EmbedBuilder()
        .setTitle('🚶 Member Left')
        .setDescription(goodbyeMsg
          .replace('{user}', interaction.user.tag)
          .replace('{server}', guild.name)
          .replace('{member_count}', guild.memberCount)
        )
        .setColor(config.errorColor)
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }))
        .addFields(
          { name: '📝 Total Members', value: `${guild.memberCount}`, inline: true },
          { name: '📅 Account Created', value: `<t:${Math.floor(interaction.user.createdTimestamp / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: `ID: ${interaction.user.id}` })
        .setTimestamp();

      await channel.send({ content: `✅ **Goodbye configured!** (Test preview)`, embeds: [testEmbed] });
    } catch (e) {
      console.error('Test goodbye message failed:', e.message);
    }

    const embed = new EmbedBuilder()
      .setTitle('🚶 Goodbye System Activated!')
      .setDescription(`✅ Goodbye messages will now be sent to ${channel}!`)
      .setColor(config.successColor)
      .addFields(
        { name: '📢 Channel', value: `${channel}`, inline: true },
        { name: '🚶 Goodbye', value: '✅ Enabled', inline: true },
        { name: '👋 Welcome', value: '❌ Not Configured (use /setup_welcome)', inline: true },
      )
      .setFooter({ text: 'Use /setup_welcome for welcome messages — can be in a different channel!' })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};
