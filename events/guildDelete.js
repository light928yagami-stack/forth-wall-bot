const { EmbedBuilder } = require('discord.js');
const config = require('../config/config');

module.exports = {
  name: 'guildDelete',
  async execute(guild, client) {
    // Notify owner if bot was removed from the authorized server
    if (config.ownerId && guild.id === config.authorizedGuildId) {
      try {
        const owner = await client.users.fetch(config.ownerId).catch(() => null);
        if (owner) {
          const embed = new EmbedBuilder()
            .setTitle('⚠️ Bot Removed from Authorized Server')
            .setDescription(`Bot was removed or kicked from **${guild.name}**`)
            .setColor('#FFA500')
            .addFields(
              { name: 'Server Name', value: guild.name, inline: true },
              { name: 'Server ID', value: guild.id, inline: true },
              { name: 'Members', value: `${guild.memberCount}`, inline: true },
              { name: 'What to do', value: 'Re-invite the bot to get it working again.', inline: false }
            )
            .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
            .setTimestamp();
          await owner.send({ embeds: [embed] });
        }
      } catch (err) {
        console.error('Could not DM owner about guild delete:', err.message);
      }
    }

    console.log(`👋 Left/Kicked from guild: ${guild.name} (${guild.id})`);
  },
};
