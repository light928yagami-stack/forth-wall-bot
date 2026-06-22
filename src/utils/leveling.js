const config = require('../config/config');
const db = require('./database');

const xpCooldowns = new Map();

// Clean up stale cooldown entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, time] of xpCooldowns.entries()) {
    if (now - time > 300000) { // 5 minutes
      xpCooldowns.delete(key);
    }
  }
}, 300000);

/**
 * Calculate XP needed for a given level
 */
function xpForLevel(level) {
  return 100 * level + 50 * (level * (level - 1)) / 2;
}

/**
 * Calculate level from XP
 */
function levelFromXp(xp) {
  let level = 0;
  while (xp >= xpForLevel(level + 1)) {
    level++;
  }
  return level;
}

/**
 * Add XP to a user
 * Returns { leveledUp, newLevel, oldLevel } or null if on cooldown
 */
async function addXP(guildId, userId) {
  const now = Date.now();
  const cooldownKey = `${guildId}-${userId}`;
  const lastTime = xpCooldowns.get(cooldownKey) || 0;

  if (now - lastTime < config.xpCooldown * 1000) {
    return null;
  }

  xpCooldowns.set(cooldownKey, now);

  const userData = db.getUserLevel(guildId, userId);
  const oldLevel = userData.level;
  const xpToAdd = Math.floor(Math.random() * (config.xpMax - config.xpMin + 1)) + config.xpMin;
  const newXp = userData.xp + xpToAdd;
  const newLevel = levelFromXp(newXp);

  db.updateUserXP(guildId, userId, newXp, newLevel, now);

  return {
    leveledUp: newLevel > oldLevel,
    newLevel,
    oldLevel,
    xpAdded: xpToAdd,
    totalXp: newXp,
    xpForNext: xpForLevel(newLevel + 1) - newXp,
  };
}

/**
 * Get rank of a user in the server
 */
function getRank(guildId, userId) {
  const allUsers = db.getLeaderboard(guildId, 1000);
  const index = allUsers.findIndex(u => u.user_id === userId);
  return index === -1 ? null : index + 1;
}

module.exports = {
  addXP,
  getRank,
  levelFromXp,
  xpForLevel,
};
