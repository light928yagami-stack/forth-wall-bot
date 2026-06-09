const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const musicQueue = require('../../utils/musicQueue');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('⏹️ Music band karo aur queue clear karo'),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const current = musicQueue.getCurrentTrack(guildId);

    if (!current) {
      return interaction.reply('❌ Koi gaana nahi chal raha hai!');
    }

    musicQueue.stopAll(guildId);

    const embed = new EmbedBuilder()
      .setTitle('⏹️ Stopped')
      .setDescription('Music band kar diya aur queue clear kar diya!')
      .setColor('#E74C3C')
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
