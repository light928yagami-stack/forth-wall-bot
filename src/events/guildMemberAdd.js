const { EmbedBuilder } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');

// ⏰ Time-based dedup: Same member ko 10 min ke andar wapas join kare to message nahi
// Agar 10 min ke baad join kare to naya welcome message (sirf 1 bar)
const welcomedMembers = new Map();  // key → timestamp

// Cleanup stale entries every 10 min
setInterval(() => {
  const cutoff = Date.now() - 600000; // 10 min
  for (const [key, time] of welcomedMembers.entries()) {
    if (time < cutoff) welcomedMembers.delete(key);
  }
}, 600000);

module.exports = {
  name: 'guildMemberAdd',
  async execute(member, client) {
    const guild = member.guild;
    const settings = db.getSettings(guild.id);

    // 🔄 Dedup: 10 min window — same member 10 min me wapas aaye to ignore
    const dedupKey = `${guild.id}:${member.id}`;
    const lastWelcome = welcomedMembers.get(dedupKey);
    const tenMinAgo = Date.now() - 600000;
    
    if (lastWelcome && lastWelcome > tenMinAgo) {
      console.log(`⏭️ ${member.user.tag} vaapas join hua 10 min ke andar — welcome skipped`);
      return;
    }
    
    // Mark dedup IMMEDIATELY — prevents double welcome if Discord fires event twice
    welcomedMembers.set(dedupKey, Date.now());

    // 🔒 VERIFY-ON-JOIN: Assign unverified role if enabled
    if (settings.verify_on_join_enabled && settings.unverified_role) {
      try {
        const unverifiedRole = await guild.roles.fetch(settings.unverified_role);
        if (unverifiedRole) {
          await member.roles.add(unverifiedRole);
          console.log(`🔒 Unverified role assigned to ${member.user.tag} — must verify`);
        }
      } catch (error) {
        console.error('Unverified role error:', error.message);
      }
    } else if (settings.auto_role) {
      // Normal auto-role (when verify-on-join is OFF)
      try {
        const role = await guild.roles.fetch(settings.auto_role);
        if (role) {
          await member.roles.add(role);
          console.log(`✅ Auto-role assigned to ${member.user.tag}`);
        }
      } catch (error) {
        console.error('Auto-role error:', error.message);
      }
    }

    // Welcome message — use welcome_channel only (goodbye goes to separate channel)
    const targetChannelId = settings.welcome_channel;
    if (settings.welcome_enabled && targetChannelId) {
      try {
        const channel = await guild.channels.fetch(targetChannelId);
        if (channel) {
          // Find relevant channels dynamically
          const rulesChannel = guild.channels.cache.find(c => c.name.includes('rules'));
          const verifyChannel = guild.channels.cache.find(c => c.name.includes('verify'));
          const rolesChannel = guild.channels.cache.find(c => c.name.includes('self') || c.name.includes('role'));
          const generalChannel = guild.channels.cache.find(c => c.name.includes('general') || c.name.includes('chat'));

          // Build quick start guide
          const quickStart = [];
          if (rulesChannel) quickStart.push(`📜 **Read Rules:** ${rulesChannel} — to avoid getting banned.`);
          if (verifyChannel) quickStart.push(`✅ **Verify Yourself:** ${verifyChannel} — to unlock the rest of the server.`);
          if (rolesChannel) quickStart.push(`🎭 **Get Roles:** ${rolesChannel} — Pick your games!`);
          if (generalChannel) quickStart.push(`💬 **Start Chatting:** ${generalChannel} — Say hi to everyone!`);

          const welcomeMessage = settings.welcome_message
            ? settings.welcome_message
                .replace('{user}', `<@${member.id}>`)
                .replace('{server}', guild.name)
                .replace('{count}', guild.memberCount)
            : `Welcome to the server, <@${member.id}>!`;

          const embed = new EmbedBuilder()
            .setTitle(`🌸 Welcome to ${guild.name}'s Community! 🚀`)
            .setDescription([
              `Hello <@${member.id}>, we are thrilled to have you here! You've just entered the ultimate gaming hub. 🎮`,
              '',
              '**Quick Start Guide:**',
              quickStart.length > 0 ? quickStart.join('\n') : 'Explore the channels and enjoy your stay!',
              '',
              'Enjoy your stay and let\'s game on! 🔥'
            ].join('\n'))
            .setColor(config.embedColor)
            .setThumbnail(member.user.displayAvatarURL({ dynamic: true, size: 256 }))
            .addFields(
              { name: '📝 Member Count', value: `${guild.memberCount}`, inline: true },
              { name: '📅 Account Created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
              { name: '🎮 Let\'s Play', value: 'Use `/help` to see all commands!', inline: true }
            )
            .setImage('https://media1.tenor.com/m/rhQmMV4-tJQAAAAC/welcome-to-the-server-welcome.gif')
            .setFooter({ text: `ID: ${member.id} • Welcome to the family!` })
            .setTimestamp();

          await channel.send({ content: `🌟 Welcome <@${member.id}>! 🎉`, embeds: [embed] });
        }
      } catch (error) {
        console.error('Welcome message error:', error.message);
      }
    }
  },
};
