const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');
const { getRank, xpForLevel } = require('../../utils/leveling');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('⭐ Check your level and XP')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to check (default: yourself)')
        .setRequired(false)
    ),

  async execute(interaction) {
    const user = interaction.options.getUser('user') || interaction.user;
    const userData = db.getUserLevel(interaction.guild.id, user.id);
    const rank = getRank(interaction.guild.id, user.id);

    const currentLevelXp = xpForLevel(userData.level);
    const nextLevelXp = xpForLevel(userData.level + 1);
    const xpProgress = nextLevelXp - currentLevelXp > 0 
      ? Math.floor(((userData.xp - currentLevelXp) / (nextLevelXp - currentLevelXp)) * 100)
      : 0;

    // Create progress bar
    const barLength = 15;
    const filled = Math.floor((xpProgress / 100) * barLength);
    const bar = '█'.repeat(filled) + '░'.repeat(barLength - filled);

    const embed = new EmbedBuilder()
      .setTitle(`⭐ ${user.username}'s Level`)
      .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }))
      .setColor(config.embedColor)
      .addFields(
        { name: 'Level', value: `${userData.level}`, inline: true },
        { name: 'Rank', value: rank ? `#${rank}` : 'N/A', inline: true },
        { name: 'Total XP', value: `${userData.xp}`, inline: true },
        { name: 'Progress', value: `\`${bar}\` ${xpProgress}%`, inline: false },
        { name: 'XP to Next Level', value: `${nextLevelXp - userData.xp} XP`, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
