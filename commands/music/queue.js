const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const musicQueue = require('../../utils/musicQueue');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('📋 Music queue dikhao'),

  async execute(interaction) {
    const guildId = interaction.guild.id;
    const current = musicQueue.getCurrentTrack(guildId);
    const tracks = musicQueue.getTrackList(guildId);

    if (!current) {
      return interaction.reply('❌ Koi gaana nahi chal raha hai!');
    }

    if (tracks.length === 0) {
      const embed = new EmbedBuilder()
        .setTitle('📋 Queue')
        .setDescription(`**Now Playing:** [${current.title}](${current.url}) — ${current.author}\n\nQueue mein aur koi gaana nahi hai.`)
        .setColor(config.embedColor)
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    // Max 10 tracks dikhao
    const trackList = tracks.slice(0, 10).map((track, i) =>
      `**${i + 1}.** [${track.title}](${track.url}) — ${track.author} \`${track.duration}\``
    ).join('\n');

    const embed = new EmbedBuilder()
      .setTitle('📋 Music Queue')
      .setDescription(`**Now Playing:** [${current.title}](${current.url})\n\n${trackList}`)
      .setColor(config.embedColor)
      .setFooter({ text: `${tracks.length} songs in queue | Page 1/1` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
