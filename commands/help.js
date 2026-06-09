const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const config = require('../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('📚 Show all available commands'),

  async execute(interaction, client) {
    const embed = new EmbedBuilder()
      .setTitle('📚 Bot Commands')
      .setDescription('Here are all the available commands divided by category.')
      .setColor(config.embedColor)
      .addFields(
        {
          name: '🎵 **Music**',
          value: '`/play <query>` — Play a song\n`/skip` — Skip current song\n`/stop` — Stop music\n`/queue` — Show queue\n`/nowplaying` — Current song',
          inline: false,
        },
        {
          name: '⬆️ **Leveling**',
          value: '`/rank [user]` — Check level\n`/leaderboard` — Server rankings',
          inline: false,
        },
        {
          name: '🎁 **Level Rewards**',
          value: '`/set_level_reward <level> <role>` — Role on level up\n`/remove_level_reward <role>` — Remove reward\n`/level_rewards` — List all rewards',
          inline: false,
        },
        {
          name: '👋 **Welcome & Auto-Role**',
          value: '`/set_welcome <channel> [message]` — Welcome setup\n`/set_autorole <role>` — Auto-role on join',
          inline: false,
        },
        {
          name: '🛡️ **Moderation**',
          value: '`/kick <user> [reason]`\n`/ban <user> [reason]`\n`/mute <user> [duration] [reason]`\n`/warn <user> [reason]`\n`/warnings <user>`\n`/clear <amount>`\n`/lock <lock/unlock>`',
          inline: false,
        },
        {
          name: '⚙️ **Setup**',
          value: '`/setup_server [include_recommended]` — 🚀 Auto-create full server structure\n`/set_announcements <channel>` — YouTube notifs\n`/set_levelup_channel <channel>` — Level-up notifs',
          inline: false,
        },
        {
          name: '📺 **YouTube**',
          value: 'Bot auto-checks for new uploads and posts in announcements channel.',
          inline: false,
        },
      )
      .setFooter({ text: 'Made for Harsh | All-in-One Discord Bot' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
