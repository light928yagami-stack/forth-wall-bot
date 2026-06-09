const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const musicQueue = require('../../utils/musicQueue');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('🎶 Currently playing song dikhao'),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const track = musicQueue.getCurrentTrack(guildId);

    if (!track) {
      return interaction.reply('❌ Koi gaana nahi chal raha hai!');
    }

    const tracks = musicQueue.getTrackList(guildId);
    const embed = new EmbedBuilder()
      .setTitle('🎶 Now Playing')
      .setDescription(`**[${track.title}](${track.url})**`)
      .setThumbnail(track.thumbnail)
      .setColor(config.embedColor)
      .addFields(
        { name: '⏱️ Duration', value: track.duration, inline: true },
        { name: '👤 Author', value: track.author, inline: true },
        { name: '📊 Queue', value: `${tracks.length} songs`, inline: true }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
