const { EmbedBuilder } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');
const { addXP, getRank } = require('../utils/leveling');
const { processNaturalLanguage } = require('../utils/naturalLanguage');
const { logModAction } = require('../utils/modLogs');

// 📌 Level-up aur ban/timeout notifications sirf is channel mein jayenge
const LEVEL_BAN_CHANNEL_NAME = 'level-up-and-ban';

/**
 * Helper: Find the 📌┃level-up-and-ban channel, or return null
 */
async function getLevelBanChannel(guild) {
  const channel = guild.channels.cache.find(c => 
    c.name.toLowerCase().includes(LEVEL_BAN_CHANNEL_NAME)
  );
  return channel || null;
}

// Anti-link patterns — Discord invite links
const inviteLinkRegex = /(discord\.(gg|com\/invite|app\/invite)|discord\.com\/api\/v\d+\/invite)\/\S+/gi;

module.exports = {
  name: 'messageCreate',
  async execute(message, client) {
    // Ignore bot messages
    if (message.author.bot) return;

    const guild = message.guild;
    if (!guild) return;

    // === NATURAL LANGUAGE COMMANDS (ORV role only) ===
    // Admins aur ORV role wale log Hindi/English me baat kar ke commands execute kara sakte hain
    await processNaturalLanguage(message, client);

    // === ANTI-LINK SYSTEM — PROGRESSIVE PUNISHMENT ===
    // 1st offense: 5h timeout → 2nd: 5d timeout → 3rd: permanent ban
    const settings = db.getSettings(guild.id);
    if (settings.anti_link_enabled !== 0) {
      if (inviteLinkRegex.test(message.content)) {
        try {
          await message.delete();

          // Track this offense in warnings database
          const warningId = db.addWarning(guild.id, message.author.id, client.user.id, 'Posting Discord invite links');
          const warnings = db.getUserWarnings(guild.id, message.author.id);
          const offenseCount = warnings.length;

          let punishmentEmbed;
          let actionName = '';
          let dmEmbed;

          if (offenseCount === 1) {
            // 1st offense: 5 hours timeout
            const durationMs = 5 * 60 * 60 * 1000; // 5 hours
            if (message.member && message.member.moderatable) {
              await message.member.timeout(durationMs, 'Auto-mod: Server invite link posting (1st offense)');
            }

            punishmentEmbed = new EmbedBuilder()
              .setTitle('🚫 Link Blocked — 1st Offense')
              .setDescription([
                `${message.author}, Discord invite links are **NOT** allowed!`,
                '',
                `⏰ **5 hours timeout** given!`,
                `⚠️ **${offenseCount}/3** — Next time will be **5 days timeout**!`,
              ].join('\n'))
              .setColor('#F39C12')
              .setTimestamp();

            actionName = 'Auto-Timeout (5h)';

            // 📨 DM embed for the user — reason ke saath
            dmEmbed = new EmbedBuilder()
              .setTitle('🚫 Auto-Mod: You were timed out')
              .setDescription([
                `You received a **5-hour timeout** in **${guild.name}**.`,
                '',
                '**Reason:** Posting Discord invite links',
                'Discord invite links are not allowed in this server.',
                '',
                `⚠️ Offense **${offenseCount}/3** — Next time will be **5 days timeout**.`,
              ].join('\n'))
              .setColor('#F39C12')
              .setTimestamp();

            await logModAction(
              guild,
              '🚫 Link Auto-Mod',
              message.author,
              client.user,
              'Posted Discord invite link (1st offense) — 5h timeout',
              [{ name: 'Punishment', value: '⏰ 5 hours Timeout', inline: true }]
            );

          } else if (offenseCount === 2) {
            // 2nd offense: 5 days timeout
            const durationMs = 5 * 24 * 60 * 60 * 1000; // 5 days
            if (message.member && message.member.moderatable) {
              await message.member.timeout(durationMs, 'Auto-mod: Server invite link posting (2nd offense)');
            }

            punishmentEmbed = new EmbedBuilder()
              .setTitle('🚫 Link Blocked — 2nd Offense')
              .setDescription([
                `${message.author}, **invite link again!**`,
                '',
                `⏰ **5 days timeout** given!`,
                `⚠️ **${offenseCount}/3** — Next time will be **permanent ban**!`,
              ].join('\n'))
              .setColor('#E67E22')
              .setTimestamp();

            actionName = 'Auto-Timeout (5d)';

            // 📨 DM embed for the user — reason ke saath
            dmEmbed = new EmbedBuilder()
              .setTitle('🚫 Auto-Mod: You were timed out')
              .setDescription([
                `You received a **5-day timeout** in **${guild.name}**.`,
                '',
                '**Reason:** Posting Discord invite links (2nd offense)',
                'You have been warned before about posting invite links.',
                '',
                `⚠️ Offense **${offenseCount}/3** — Next time will be a **permanent ban**.`,
              ].join('\n'))
              .setColor('#E67E22')
              .setTimestamp();

            await logModAction(
              guild,
              '🚫 Link Auto-Mod',
              message.author,
              client.user,
              'Posted Discord invite link (2nd offense) — 5d timeout',
              [{ name: 'Punishment', value: '⏰ 5 days Timeout', inline: true }]
            );

          } else {
            // 3rd+ offense: permanent ban

            // 📨 DM embed for the user — SEND BEFORE BAN so DM goes through
            dmEmbed = new EmbedBuilder()
              .setTitle('🔨 Auto-Mod: You were banned')
              .setDescription([
                `You have been **permanently banned** from **${guild.name}**.`,
                '',
                '**Reason:** Repeatedly posting Discord invite links',
                `You received **${offenseCount} warnings** but continued violating the rules.`,
                '',
                'If you believe this was a mistake, please contact the server owner.',
              ].join('\n'))
              .setColor(config.errorColor)
              .setTimestamp();

            // Send DM before ban so it reaches the user
            try {
              await message.author.send({ embeds: [dmEmbed] });
              console.log(`📨 Anti-link DM sent to ${message.author.tag} (Auto-Ban)`);
            } catch (dmError) {
              console.log(`📨 Could not DM ${message.author.tag} about ban: ${dmError.message}`);
            }

            if (message.member && message.member.bannable) {
              await message.member.ban({ reason: 'Auto-ban: Repeated Discord invite link posting (3+ offenses)' });
            }

            punishmentEmbed = new EmbedBuilder()
              .setTitle('🔨 Link Blocked — Banned')
              .setDescription([
                `${message.author.tag} has been **permanently banned**!`,
                '',
                `❌ This action was taken after **${offenseCount} times** posting invite links.`,
              ].join('\n'))
              .setColor(config.errorColor)
              .setTimestamp();

            actionName = 'Auto-Ban';

            await logModAction(
              guild,
              '🚫 Link Auto-Mod',
              message.author,
              client.user,
              'Posted Discord invite link (3+ offenses) — Permanent ban',
              [{ name: 'Punishment', value: '🔨 Permanent Ban', inline: true }]
            );

            // Clear warnings after ban
            db.clearWarnings(guild.id, message.author.id);
          }

          // 📨 Send DM to the user with reason (for timeout offenses, ban DM already sent above)
          if (dmEmbed && offenseCount < 3) {
            try {
              await message.author.send({ embeds: [dmEmbed] });
              console.log(`📨 Anti-link DM sent to ${message.author.tag} (${actionName})`);
            } catch (dmError) {
              // User might have DMs disabled — silently ignore
              console.log(`📨 Could not DM ${message.author.tag} about anti-link action: ${dmError.message}`);
            }
          }

          if (punishmentEmbed) {
            // 📌 Send punishment notification to level-up-and-ban channel
            const levelBanChannel = await getLevelBanChannel(guild);
            if (levelBanChannel) {
              await levelBanChannel.send({ embeds: [punishmentEmbed] });
            } else {
              await message.channel.send({ embeds: [punishmentEmbed] }).then(m => {
                setTimeout(() => m.delete().catch(() => {}), 8000);
              });
            }
          }
        } catch (error) {
          console.error('Anti-link error:', error.message);
        }
        return;
      }
    }

    // === LEVELING SYSTEM ===
    // Only count messages in text channels, not DMs
    if (!message.guild || message.author.bot) return;

    const result = await addXP(guild.id, message.author.id);
    if (result && result.leveledUp) {
      // === LEVEL REWARDS: Auto-assign role on level up ===
      const levelRewards = db.getLevelRewards(guild.id);
      const rewardForLevel = levelRewards.find(r => r.level === result.newLevel);
      if (rewardForLevel) {
        try {
          const role = await guild.roles.fetch(rewardForLevel.roleId).catch(() => null);
          if (role && message.member) {
            const botMember = guild.members.me;
            if (botMember.permissions.has('ManageRoles') && role.position < botMember.roles.highest.position) {
              await message.member.roles.add(role);
            }
          }
        } catch (error) {
          console.error('Level reward role error:', error.message);
        }
      }

      // 📌 Level up notification → level-up-and-ban channel (fallback to normal channel)
      const levelBanChannel = await getLevelBanChannel(guild);
      const levelUpChannelId = settings.levelup_channel;
      const channel = levelBanChannel || (
        levelUpChannelId 
          ? await guild.channels.fetch(levelUpChannelId).catch(() => null)
          : message.channel
      );

      if (channel) {
        const rank = getRank(guild.id, message.author.id);
        const roleText = rewardForLevel 
          ? `\n🎁 **Reward:** <@&${rewardForLevel.roleId}> role unlocked!` 
          : '';
        
        const embed = new EmbedBuilder()
          .setTitle('⬆️ Level Up!')
          .setDescription(`${message.author} reached **Level ${result.newLevel}**! 🎉${roleText}`)
          .setColor(config.embedColor)
          .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
          .addFields(
            { name: 'New Level', value: `${result.newLevel}`, inline: true },
            { name: 'Rank', value: `#${rank || 'N/A'}`, inline: true },
            { name: 'Total XP', value: `${result.totalXp}`, inline: true }
          )
          .setTimestamp();

        await channel.send({ embeds: [embed] });
      }
    }
  },
};
