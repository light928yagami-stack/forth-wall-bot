const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('🏆 Show the server leaderboard'),

  async execute(interaction) {
    const topUsers = db.getLeaderboard(interaction.guild.id, 10);

    if (topUsers.length === 0) {
      return interaction.reply('❌ No one has earned XP yet. Start chatting to earn XP!');
    }

    const leaderboard = await Promise.all(topUsers.map(async (entry, index) => {
      const member = await interaction.guild.members.fetch(entry.user_id).catch(() => null);
      const username = member ? member.user.username : 'Unknown User';
      const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`;
      return `${medal} **${username}** — Level ${entry.level} (${entry.xp} XP)`;
    }));

    const embed = new EmbedBuilder()
      .setTitle('🏆 Server Leaderboard')
      .setDescription(leaderboard.join('\n'))
      .setColor(config.embedColor)
      .setFooter({ text: 'Keep chatting to earn more XP!' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
