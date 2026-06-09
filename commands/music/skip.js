const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const musicQueue = require('../../utils/musicQueue');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('⏭️ Current song skip karo'),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const current = musicQueue.getCurrentTrack(guildId);

    if (!current) {
      return interaction.reply('❌ Koi gaana nahi chal raha hai!');
    }

    const skippedTitle = current.title;
    musicQueue.skipTrack(guildId);

    const embed = new EmbedBuilder()
      .setTitle('⏭️ Skipped')
      .setDescription(`**${skippedTitle}** skip kar diya!`)
      .setColor('#3498DB')
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
