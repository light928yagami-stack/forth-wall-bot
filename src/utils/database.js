const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 📂 Backup directory — automatic hourly backups
const backupDir = path.join(dataDir, 'backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

// In-memory database (auto-saves to JSON files)
const DB_FILES = {
  levels: path.join(dataDir, 'levels.json'),
  warnings: path.join(dataDir, 'warnings.json'),
  settings: path.join(dataDir, 'settings.json'),
  lockedChannels: path.join(dataDir, 'locked_channels.json'),
  levelRewards: path.join(dataDir, 'level_rewards.json'),
  verifiedUsers: path.join(dataDir, 'verified_users.json'),
};

// Allowed setting columns (whitelist to prevent injection)
const SETTING_COLUMNS = [
  'welcome_channel', 'welcome_message', 'welcome_enabled',
  'goodbye_channel', 'goodbye_message', 'goodbye_enabled',
  'announcements_channel', 'auto_role', 'levelup_channel', 'anti_link_enabled',
  'level_rewards_enabled', 'authorized',
  'verify_channel', 'verify_role',
  'unverified_role', 'verify_on_join_enabled',
  'mod_logs_channel'
];

// ⏰ Last backup timestamp per table (throttle to 1/hour)
const lastBackupTime = new Map();

/**
 * Load a JSON file, return empty object if doesn't exist
 */
function loadTable(name) {
  try {
    const raw = fs.readFileSync(DB_FILES[name], 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/**
 * 🔒 Atomic write — writes to a temp file first, then renames (never corrupts original)
 */
function atomicWrite(filePath, data) {
  const tmpPath = filePath + '.tmp' + Date.now();
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * 📦 Auto-backup — saves a copy to backups/ folder (max 1/hour per table)
 */
function autoBackup(name) {
  const now = Date.now();
  const lastBackup = lastBackupTime.get(name) || 0;
  
  // Only backup if 1 hour has passed since last backup
  if (now - lastBackup < 3600000) return;
  
  lastBackupTime.set(name, now);
  
  try {
    const srcPath = DB_FILES[name];
    if (!fs.existsSync(srcPath)) return;
    
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const backupPath = path.join(backupDir, `${name}_${dateStr}.json`);
    fs.copyFileSync(srcPath, backupPath);
    console.log(`💾 Database backup: ${name} → backups/`);
    
    // 🧹 Clean old backups — keep last 10 only
    cleanOldBackups(name);
  } catch (err) {
    console.warn(`⚠️ Backup failed for ${name}:`, err.message);
  }
}

/**
 * 🧹 Remove old backups for a table, keep only the 10 most recent
 */
function cleanOldBackups(name) {
  try {
    const files = fs.readdirSync(backupDir)
      .filter(f => f.startsWith(name + '_'))
      .map(f => ({ name: f, time: fs.statSync(path.join(backupDir, f)).mtimeMs }))
      .sort((a, b) => b.time - a.time); // newest first
    
    if (files.length > 10) {
      for (const file of files.slice(10)) {
        fs.unlinkSync(path.join(backupDir, file.name));
      }
    }
  } catch (err) {
    // Silently ignore cleanup errors
  }
}

/**
 * Save data to a JSON file (atomic write + auto-backup)
 */
function saveTable(name, data) {
  atomicWrite(DB_FILES[name], data);
  autoBackup(name);
}

module.exports = {
  // === LEVELING ===
  getUserLevel(guildId, userId) {
    const data = loadTable('levels');
    const key = `${guildId}:${userId}`;
    return data[key] || { xp: 0, level: 0, last_xp_time: 0 };
  },

  updateUserXP(guildId, userId, xp, level, timestamp) {
    const data = loadTable('levels');
    const key = `${guildId}:${userId}`;
    data[key] = { guild_id: guildId, user_id: userId, xp, level, last_xp_time: timestamp };
    saveTable('levels', data);
  },

  getLeaderboard(guildId, limit = 10) {
    const data = loadTable('levels');
    return Object.values(data)
      .filter(e => e.guild_id === guildId)
      .sort((a, b) => b.level - a.level || b.xp - a.xp)
      .slice(0, limit);
  },

  // === WARNINGS ===
  addWarning(guildId, userId, moderatorId, reason) {
    const data = loadTable('warnings');
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    data[id] = { id, guild_id: guildId, user_id: userId, moderator_id: moderatorId, reason, timestamp: Date.now() };
    saveTable('warnings', data);
    return id;
  },

  getUserWarnings(guildId, userId) {
    const data = loadTable('warnings');
    return Object.values(data)
      .filter(w => w.guild_id === guildId && w.user_id === userId)
      .sort((a, b) => b.timestamp - a.timestamp);
  },

  removeWarning(id) {
    const data = loadTable('warnings');
    delete data[id];
    saveTable('warnings', data);
  },

  clearWarnings(guildId, userId) {
    const data = loadTable('warnings');
    for (const [id, w] of Object.entries(data)) {
      if (w.guild_id === guildId && w.user_id === userId) {
        delete data[id];
      }
    }
    saveTable('warnings', data);
  },

  // === SETTINGS ===
  getSettings(guildId) {
    const data = loadTable('settings');
    return data[guildId] || {};
  },

  updateSetting(guildId, key, value) {
    if (!SETTING_COLUMNS.includes(key)) {
      throw new Error(`Invalid setting column: ${key}`);
    }
    const data = loadTable('settings');
    if (!data[guildId]) data[guildId] = {};
    data[guildId][key] = value;
    saveTable('settings', data);
  },

  // === LEVEL REWARDS ===
  getLevelRewards(guildId) {
    const data = loadTable('levelRewards');
    return data[guildId] || [];
  },

  setLevelReward(guildId, roleId, level) {
    const data = loadTable('levelRewards');
    if (!data[guildId]) data[guildId] = [];
    // Remove existing entry for same role or level
    data[guildId] = data[guildId].filter(r => r.roleId !== roleId && r.level !== level);
    data[guildId].push({ roleId, level });
    data[guildId].sort((a, b) => a.level - b.level);
    saveTable('levelRewards', data);
  },

  removeLevelReward(guildId, roleId) {
    const data = loadTable('levelRewards');
    if (data[guildId]) {
      data[guildId] = data[guildId].filter(r => r.roleId !== roleId);
      saveTable('levelRewards', data);
    }
  },

  // === PASSWORD AUTHORIZATION ===
  isGuildAuthorized(guildId) {
    const data = loadTable('settings');
    return data[guildId]?.authorized === true || data[guildId]?.authorized === 'true' || data[guildId]?.authorized === 1;
  },

  authorizeGuild(guildId) {
    const data = loadTable('settings');
    if (!data[guildId]) data[guildId] = {};
    data[guildId].authorized = true;
    saveTable('settings', data);
  },

  deauthorizeGuild(guildId) {
    const data = loadTable('settings');
    if (data[guildId]) {
      delete data[guildId].authorized;
      saveTable('settings', data);
    }
  },

  // === LOCKED CHANNELS ===
  isChannelLocked(guildId, channelId) {
    const data = loadTable('lockedChannels');
    const key = `${guildId}:${channelId}`;
    return !!data[key];
  },

  toggleChannelLock(guildId, channelId, lock) {
    const data = loadTable('lockedChannels');
    const key = `${guildId}:${channelId}`;
    if (lock) {
      data[key] = { guild_id: guildId, channel_id: channelId };
    } else {
      delete data[key];
    }
    saveTable('lockedChannels', data);
  },

  getLockedChannels(guildId) {
    const data = loadTable('lockedChannels');
    return Object.values(data)
      .filter(e => e.guild_id === guildId)
      .map(e => e.channel_id);
  },

  // === VERIFICATION ===
  isUserVerified(guildId, userId) {
    const data = loadTable('verifiedUsers');
    const key = `${guildId}:${userId}`;
    return !!data[key];
  },

  markUserVerified(guildId, userId) {
    const data = loadTable('verifiedUsers');
    const key = `${guildId}:${userId}`;
    data[key] = { guild_id: guildId, user_id: userId, verified_at: Date.now() };
    saveTable('verifiedUsers', data);
  },

  getVerifiedCount(guildId) {
    const data = loadTable('verifiedUsers');
    return Object.values(data).filter(e => e.guild_id === guildId).length;
  },

  close() {
    // Nothing to close for JSON files
  }
};
