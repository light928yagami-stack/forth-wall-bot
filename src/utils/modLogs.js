const { EmbedBuilder } = require('discord.js');
const config = require('../config/config');
const db = require('./database');

// 📌 Level-up-and-ban channel name — match karo setup_server ke channel names
// Setup server creates 'level-up-and-ban' as a dedicated channel
const LEVEL_BAN_CHANNEL_NAME = 'level-up-and-ban';

// Store the default mod-logs channel name patterns to search for
const MOD_LOG_CHANNEL_NAMES = ['mod-logs', 'mod_logs', 'modlog', 'mod-logs', '📜┃mod-logs'];

/**
 * Find and return the mod-logs channel for a guild.
 * First checks settings, then falls back to searching by channel name.
 */
async function getModLogsChannel(guild) {
  const settings = db.getSettings(guild.id);
  
  // 1. Check if mod_logs_channel is set in db settings
  if (settings.mod_logs_channel) {
    const channel = await guild.channels.fetch(settings.mod_logs_channel).catch(() => null);
    if (channel) return channel;
  }

  // 2. Fallback: find by channel name
  const channel = guild.channels.cache.find(c =>
    MOD_LOG_CHANNEL_NAMES.some(name => c.name.includes(name))
  );
  return channel || null;
}

/**
 * Log a moderation action to the guild's mod-logs channel.
 *
 * @param {object} guild - Discord Guild object
 * @param {string} action - Action name (e.g., 'Ban', 'Kick', 'Mute', 'Warn', 'Clear', 'Lock', 'Unlock', 'Channel Create', 'Role Add')
 * @param {object|null} target - Target user (Discord User object) — can be null
 * @param {object|null} moderator - Moderator who performed the action (Discord User or GuildMember) — can be null for auto-actions
 * @param {string} reason - Reason for the action
 * @param {Array} extraFields - Additional embed fields [{ name, value, inline }]
 * @param {string} color - Optional override color
 */
async function logModAction(guild, action, target, moderator, reason = 'No reason provided', extraFields = [], color = null) {
  try {
    const channel = await getModLogsChannel(guild);
    if (!channel) return;

    const actionEmojis = {
      'Ban': '🔨',
      'Kick': '👢',
      'Mute': '🔇',
      'Timeout': '🔇',
      'Warn': '⚠️',
      'Clear': '🧹',
      'Lock': '🔒',
      'Unlock': '🔓',
      'Channel Create': '📝',
      'Channel Delete': '🗑️',
      'Role Add': '🎭',
      'Role Remove': '🎭',
      'Auto-Ban': '🤖',
      'Natural Language': '🧠',
      'Server Blueprint': '🏗️',
    };

    const emoji = actionEmojis[action] || '🛠️';
    const actionColor = color || (['Ban', 'Kick', 'Auto-Ban'].includes(action) ? config.errorColor : config.embedColor);

    const embed = new EmbedBuilder()
      .setTitle(`${emoji} ${action}`)
      .setColor(actionColor)
      .setDescription([
        target ? `**Target:** ${target.tag} (<@${target.id}>)` : null,
        moderator ? `**Moderator:** ${moderator.tag || moderator} (<@${moderator.id || moderator}>)` : null,
        `**Reason:** ${reason}`,
      ].filter(Boolean).join('\n'))
      .setTimestamp()
      .setFooter({ text: `Action • ${new Date().toLocaleString('en-IN')}` });

    // Add extra fields if provided
    for (const field of extraFields) {
      embed.addFields(field);
    }

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error(`Mod-logs error (${action}):`, error.message);
  }
}

/**
 * Send a moderation action notification to the 📌┃level-up-and-ban channel.
 */
async function sendLevelBanNotification(guild, action, target, moderator, reason, durationText = null) {
  try {
    // Search for channels containing "level-up-and-ban" or "level" in name
    const channel = guild.channels.cache.find(c =>
      c.name.toLowerCase().includes(LEVEL_BAN_CHANNEL_NAME) ||
      c.name.toLowerCase().includes('level-up') ||
      c.name.toLowerCase().includes('level and ban')
    );
    if (!channel) return;

    const actionEmojis = {
      'Ban': '🔨',
      'Kick': '👢',
      'Mute': '🔇',
      'Timeout': '🔇',
    };

    const emoji = actionEmojis[action] || '🛠️';

    const embed = new EmbedBuilder()
      .setTitle(`${emoji} ${action} — Reason`)
      .setDescription([
        `**User:** ${target.tag} (<@${target.id}>)`,
        `**Moderator:** ${moderator.tag || moderator}`,
        `**Reason:** ${reason}`,
        durationText ? `**Duration:** ${durationText}` : null,
      ].filter(Boolean).join('\n'))
      .setColor(config.errorColor)
      .setTimestamp()
      .setFooter({ text: `Moderator: ${moderator.tag || moderator}` });

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error(`Level-ban notification error (${action}):`, error.message);
  }
}

module.exports = { logModAction, getModLogsChannel, sendLevelBanNotification };
