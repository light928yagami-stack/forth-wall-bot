const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const DB_FILE = path.join(dataDir, 'reaction_roles.json');

function loadData() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  /**
   * Add a reaction role mapping for a message
   * @param {string} guildId
   * @param {string} channelId
   * @param {string} messageId
   * @param {string} emoji - The emoji to react with (e.g., '✅' or '🎮')
   * @param {string} roleId - The role to assign
   */
  addReactionRole(guildId, channelId, messageId, emoji, roleId) {
    const data = loadData();
    const key = `${guildId}:${messageId}`;
    
    if (!data[key]) {
      data[key] = {
        guild_id: guildId,
        channel_id: channelId,
        message_id: messageId,
        reactions: [],
      };
    }

    // Remove existing entry for same emoji (update)
    data[key].reactions = data[key].reactions.filter(r => r.emoji !== emoji);
    data[key].reactions.push({ emoji, role_id: roleId });
    
    saveData(data);
  },

  /**
   * Remove a specific emoji-role mapping from a message
   */
  removeReactionRole(guildId, messageId, emoji) {
    const data = loadData();
    const key = `${guildId}:${messageId}`;
    
    if (data[key]) {
      data[key].reactions = data[key].reactions.filter(r => r.emoji !== emoji);
      if (data[key].reactions.length === 0) {
        delete data[key];
      }
      saveData(data);
    }
  },

  /**
   * Find role info for a given message + emoji combo
   * Returns { role_id, channel_id, guild_id } or null
   */
  findReactionRole(guildId, messageId, emoji) {
    const data = loadData();
    const key = `${guildId}:${messageId}`;
    const entry = data[key];
    
    if (!entry) return null;
    
    const reaction = entry.reactions.find(r => r.emoji === emoji);
    if (!reaction) return null;
    
    return {
      guild_id: entry.guild_id,
      channel_id: entry.channel_id,
      message_id: entry.message_id,
      role_id: reaction.role_id,
      emoji: reaction.emoji,
    };
  },

  /**
   * Get all reaction role messages for a guild
   */
  getGuildReactionRoles(guildId) {
    const data = loadData();
    return Object.values(data).filter(e => e.guild_id === guildId);
  },

  /**
   * Delete all reaction role data for a message
   */
  deleteMessage(guildId, messageId) {
    const data = loadData();
    const key = `${guildId}:${messageId}`;
    delete data[key];
    saveData(data);
  },
};
