const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const musicQueue = require('../../utils/musicQueue');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('🎵 Gaana chalao — naam ya YouTube link dono kaam karega')
    .addStringOption(option =>
      option.setName('query')
        .setDescription('Song name ya YouTube link')
        .setRequired(true)
    ),

  async execute(interaction) {
    try {
      await interaction.deferReply();
    } catch {
      return;
    }

    const voiceChannel = interaction.member.voice.channel;
    if (!voiceChannel) {
      return interaction.editReply('❌ Pehle ek voice channel mein join karo!');
    }

    const query = interaction.options.getString('query');
    const guildId = interaction.guild.id;

    try {
      const track = await musicQueue.play(voiceChannel, query, {
        channel: interaction.channel,
        requestedBy: interaction.user.tag,
      });

      const queue = musicQueue.getQueue(guildId);
      const position = queue.tracks.size;
      const isFirst = position === 0;

      const embed = new EmbedBuilder()
        .setTitle(isFirst ? '🎵 Now Playing' : '🎵 Added to Queue')
        .setDescription(`**[${track.title}](${track.url})**`)
        .setThumbnail(track.thumbnail)
        .setColor(config.embedColor)
        .addFields(
          { name: '⏱️ Duration', value: track.duration, inline: true },
          { name: '👤 Author', value: track.author, inline: true },
          { name: isFirst ? '🔗 Source' : '📊 Position', value: isFirst ? 'YouTube' : `#${position}`, inline: true }
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
      console.log(`🎵 Queued: ${track.title} in ${interaction.guild.name}`);

    } catch (error) {
      console.error('Play error:', error.message);
      let errorMsg = '❌ Gaana chalane mein error aaya.';
      if (error.message?.includes('No results') || error.message?.includes('no search results') || error.message?.includes('Could not find')) {
        errorMsg = '❌ Koi result nahi mila. Doosra naam try karo!';
      }
      await interaction.editReply(errorMsg).catch(() => {});
    }
  },
};
