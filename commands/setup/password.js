const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('password')
    .setDescription('🔑 Enter the bot password to authorize this server')
    .addStringOption(option =>
      option.setName('password')
        .setDescription('Enter the bot password')
        .setRequired(true)
    ),

  cooldown: 60,

  async execute(interaction, client) {
    const enteredPassword = interaction.options.getString('password');
    const guild = interaction.guild;

    // Check if already authorized
    if (db.isGuildAuthorized(guild.id)) {
      return interaction.reply({
        content: '✅ **This server is already authorized!** No password needed.',
        ephemeral: true,
      });
    }

    // Check password
    if (enteredPassword !== config.botPassword) {
      return interaction.reply({
        content: '❌ **Wrong password!** Access denied. Make sure you have the correct password from the bot owner.',
        ephemeral: true,
      });
    }

    // ✅ Correct password! Authorize the guild
    db.authorizeGuild(guild.id);

    // Cancel any pending leave timeout for this guild
    if (client.pendingTimeouts && client.pendingTimeouts.has(guild.id)) {
      clearTimeout(client.pendingTimeouts.get(guild.id));
      client.pendingTimeouts.delete(guild.id);
      console.log(`⏱️ Leave timeout cancelled for ${guild.name} — password verified.`);
    }

    const embed = new EmbedBuilder()
      .setTitle('🔓 Server Authorized!')
      .setDescription('✅ **Password accepted!** The bot is now fully operational in this server.')
      .setColor(config.successColor)
      .addFields(
        { name: '📂 Server', value: guild.name, inline: true },
        { name: '👑 Authorized by', value: `<@${interaction.user.id}>`, inline: true }
      )
      .setFooter({ text: 'Use /help to see all available commands' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    // Also send a confirmation in the system channel if available
    try {
      const sysChannel = guild.systemChannel;
      if (sysChannel && sysChannel.id !== interaction.channelId) {
        await sysChannel.send('🔓 **Server authorized!** All bot commands are now available. Type `/help` to get started!');
      }
    } catch (e) { /* ignore */ }

    console.log(`🔓 Authorized guild: ${guild.name} (${guild.id}) by ${interaction.user.tag}`);
  },
};
