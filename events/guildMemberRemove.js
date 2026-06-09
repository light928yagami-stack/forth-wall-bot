const { EmbedBuilder } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');

// 🔥 Permanent dedup: Same member ko sirf 1 baar goodbye milega (bot restart tak)
const goodbyeMembers = new Set();

module.exports = {
  name: 'guildMemberRemove',
  async execute(member, client) {
    const guild = member.guild;
    const settings = db.getSettings(guild.id);

    // 🔄 Sirf 1 baar — duplicate events ignore
    const dedupKey = `${guild.id}:${member.id}`;
    if (goodbyeMembers.has(dedupKey)) {
      console.log(`⏭️ Duplicate guildMemberRemove ignored for ${member.user.tag}`);
      return;
    }
    goodbyeMembers.add(dedupKey);

    // Goodbye message — use goodbye_channel only (welcome goes to separate channel)
    const targetChannelId = settings.goodbye_channel;
    if (settings.goodbye_enabled && targetChannelId) {
      try {
        let channel = await guild.channels.fetch(targetChannelId);
        if (channel) {
          // Check if bot has permission to send messages in this channel
          const botMember = guild.members.me;
          const permissions = channel.permissionsFor(botMember);
          if (!permissions || !permissions.has('SendMessages')) {
            console.log(`🚶 No 'SendMessages' permission in goodbye channel #${channel.name} — looking for fallback...`);
            // Try to find any channel where bot CAN send messages
            const fallbackChannel = guild.channels.cache.find(c => 
              c.type === 0 && c.permissionsFor(botMember)?.has('SendMessages')
            );
            if (fallbackChannel && fallbackChannel.id !== channel.id) {
              console.log(`🚶 Using fallback channel #${fallbackChannel.name} for goodbye message`);
              channel = fallbackChannel;
            } else {
              console.log('🚶 No suitable fallback channel found for goodbye message — skipping');
              return;
            }
          }

          // Build goodbye message from settings or use default
          const goodbyeMessage = (settings.goodbye_message || '▎ Member Left 🚶\n▎\n▎ {user} has left the community.\n▎ Total members remaining: {member_count}')
            .replace('{user}', member.user.tag)
            .replace('{server}', guild.name)
            .replace('{member_count}', guild.memberCount);

          const embed = new EmbedBuilder()
            .setTitle('🚶 Member Left')
            .setDescription(goodbyeMessage)
            .setColor(config.errorColor)
            .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
            .addFields(
              { name: '📝 Total Members', value: `${guild.memberCount}`, inline: true },
              { name: '📅 Joined Server', value: member.joinedTimestamp
                ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>`
                : 'Unknown', inline: true },
              { name: '📅 Account Created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true }
            )
            .setFooter({ text: `ID: ${member.id}` })
            .setTimestamp();

          await channel.send({ embeds: [embed] });
        }
      } catch (error) {
        // Silently ignore "Missing Access" — common when channel permissions change
        if (error.message !== 'Missing Access') {
          console.error('Goodbye message error:', error.message);
        }
      }
    }
  },
};
