const { EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('../config/config');
const db = require('./database');
const { logModAction } = require('./modLogs');

// ============================================================
// TIME PARSER — parse duration from Hindi/English text
// ============================================================
function parseTime(text) {
  const patterns = [
    // "5 seconds", "5 sec", "5 second"
    { regex: /(\d+)\s*(second|seconds|sec)\b/i, multiplier: 1000 },
    // "10 minutes", "10 min", "10 mins", "10 minute", "10 mint", "10 mints"
    { regex: /(\d+)\s*(min(?:ute)?s?|mints?|mint)\b/i, multiplier: 60 * 1000 },
    // "2 hours", "2 hour", "2 hr", "2 hrs", "2 ghante", "2 ghanta"
    { regex: /(\d+)\s*(hour|hours|hr|hrs|ghante|ghanta)\b/i, multiplier: 60 * 60 * 1000 },
    // "1 day", "1 days", "1 din"
    { regex: /(\d+)\s*(day|days|din)\b/i, multiplier: 24 * 60 * 60 * 1000 },
    // Hindi: "10 minute ka", "2 ghante ka", "5 min ke liye"
    { regex: /(\d+)\s*(?:min(?:ute)?|ghante?|ghanta|hour|hr|second|sec|din|day)\s*(?:ka|ke\s*liye|keliye)?/i, multiplier: 60 * 1000 },
  ];

  for (const { regex, multiplier } of patterns) {
    const match = text.match(regex);
    if (match) {
      let val = parseInt(match[1]);
      // For ghante/ghanta, use hour multiplier
      if (/ghante|ghanta/.test(match[0])) {
        return val * 60 * 60 * 1000;
      }
      // For din/day
      if (/din|day/.test(match[0])) {
        return val * 24 * 60 * 60 * 1000;
      }
      return val * multiplier;
    }
  }

  // Default: 10 minutes for mute/timeout, permanent for ban
  return null; // null means caller should use default
}

// ============================================================
// TARGET EXTRACTION — find the user being acted upon
// ============================================================
function extractTarget(message, text) {
  // 1. If replying to a message, target is the replied message author
  if (message.reference?.messageId) {
    const repliedTo = message.channel.messages.cache.get(message.reference.messageId);
    if (repliedTo && !repliedTo.author.bot) return repliedTo.author;
  }

  // 2. User mentions in the message
  if (message.mentions.users.size > 0) {
    // Skip bot mentions
    for (const [, user] of message.mentions.users) {
      if (!user.bot) return user;
    }
  }

  return null;
}

// ============================================================
// REASON EXTRACTION — get the reason from text
// ============================================================
function extractReason(text, actionKeyword) {
  // Remove the action-related parts, keep the rest as reason
  // Patterns: "kyunki", "because", "reason:", "wajah", "karan"
  const reasonMatch = text.match(/(?:kyunki|because|reason|reasoning|wajah|karan|cause)[:\s]+(.+)/i);
  if (reasonMatch) return reasonMatch[1].trim();

  // For warn, everything after "warn" might be the reason
  if (/warn|warn\s+karo|warn\s+kar\s+do/i.test(text)) {
    const cleaned = text
      .replace(/<@!?\d+>/g, '')       // Remove mentions
      .replace(/\b(warn|warning)\s*(karo|karde|kar do|de)?\b/i, '')
      .replace(/\b(ko|be|the)\b/i, '')
      .trim();
    if (cleaned.length > 2) return cleaned;
  }

  return 'No reason provided';
}

// ============================================================
// INTENT DETECTION — what action does the user want?
// ============================================================
function detectIntent(text) {
  const lower = text.toLowerCase().trim();

  // === BAN ===
  // Hindi: "ko ban karo", "ko ban kar do", "ko ban de do", "ko ban karde", "ko ban"
  // English: "ban user", "ban user for"
  if (/\b(ban|बैन)\b/i.test(lower) && 
      /(ko|do|karo|karde|dedo|de do|kar do|user|member)/i.test(lower)) {
    return { action: 'ban', keyword: 'ban' };
  }
  if (/^ban\b/i.test(lower) && /<@!?\d+>/.test(text)) {
    return { action: 'ban', keyword: 'ban' };
  }

  // === KICK ===
  // Hindi: "ko kick karo", "ko nikaal do", "ko nikaalo", "ko bahar karo"
  // English: "kick user"
  if (/\b(kick|nikaal|nikalo|nikaal do|bahar karo)\b/i.test(lower)) {
    return { action: 'kick', keyword: 'kick' };
  }

  // === UNMUTE / REMOVE TIMEOUT (pehle check karo — warna "timeout hatao" ko mute samajh lega)
  // Hindi: "ko unmute karo", "timeout hatao", "timeout se hatao", "mute se hatao",
  //        "timeout se nikal do", "timeout remove karo", "bolne do", "mute hatado"
  // English: "unmute user", "remove timeout", "remove mute"
  if (
    /\b(unmute|un.?mute|remove\s*(timeout|mute)|timeout\s*(se\s*)?hata[o]?|mute\s*(se\s*)?hata[o]?|timeout\s*(se\s*)?nikal|mute\s*(se\s*)?nikal|bolne\s*do|hatado|timeout\s*remove|mute\s*remove)\b/i.test(lower)
  ) {
    return { action: 'unmute', keyword: 'unmute' };
  }

  // === MUTE / TIMEOUT ===
  // Hindi: "ko mute karo", "ko timeout karo", "ko mute kar do", "ko chup karo"
  // English: "mute user", "timeout user"
  if (/\b(mute|timeout|time.?out|chup\s*karo)\b/i.test(lower) &&
      /(ko|do|karo|karde|dedo)/i.test(lower)) {
    return { action: 'mute', keyword: 'mute' };
  }
  if (/^(mute|timeout)\b/i.test(lower) && /<@!?\d+>/.test(text)) {
    return { action: 'mute', keyword: 'mute' };
  }

  // === WARN ===
  // Hindi: "ko warn karo", "ko warning do"
  // English: "warn user"
  if (/\b(warn|warning|चेतावनी)\b/i.test(lower) &&
      /(ko|do|karo|karde|dedo)/i.test(lower)) {
    return { action: 'warn', keyword: 'warn' };
  }
  if (/^warn\b/i.test(lower) && /<@!?\d+>/.test(text)) {
    return { action: 'warn', keyword: 'warn' };
  }

  // === CLEAR ===
  // Hindi: "[number] messages hatao", "[number] messages clear karo", "saaf karo"
  // English: "clear [number] messages", "delete [number] messages"
  if (/\b(clear|delete|hatao|mitao|saaf\s*karo|delete\s*karo)\b/i.test(lower) &&
      /\d+/.test(lower)) {
    return { action: 'clear', keyword: 'clear' };
  }

  // === LOCK ===
  // Hindi: "channel lock karo", "lock kar do", "band karo channel"
  // English: "lock this channel", "lock channel"
  if (/\block\b/i.test(lower) && /(karo|do|kar do|channel|this|ye)/i.test(lower) &&
      !/\bunlock\b/i.test(lower)) {
    return { action: 'lock', keyword: 'lock' };
  }

  // === UNLOCK ===
  // Hindi: "channel unlock karo", "khol do"
  // English: "unlock channel", "unlock this channel"
  if (/\bunlock\b/i.test(lower) && /(karo|do|kar do|channel|this|ye)/i.test(lower)) {
    return { action: 'unlock', keyword: 'unlock' };
  }

  // === CREATE CHANNEL ===
  // Hindi: "naya channel banao", "channel create karo", "new channel banao"
  // English: "create a new channel", "make a channel", "create channel"
  if (/\b(?:naya?|new|create|banao|banaiye|bana do)\b/i.test(lower) &&
      /\b(channel|चैनल)\b/i.test(lower)) {
    // Check if it's a voice or text channel
    const isVoice = /\b(voice|vc|vocal|aawaz|bol|bolne)\b/i.test(lower);
    const channelName = extractChannelName(text);
    return { action: 'createChannel', keyword: 'create', isVoice, channelName };
  }

  // === GIVE ROLE ===
  // Hindi: "[user] ko [role] role do", "[user] ko [role] do"
  // English: "give [user] the [role] role", "assign [role] to [user]"
  if (/\b(?:role|role\s*do|role\s*dedo|assign)\b/i.test(lower) &&
      (/\b(do|dedo|de|dijiye|assign|give)\b/i.test(lower) || /give/i.test(lower))) {
    return { action: 'giveRole', keyword: 'role' };
  }

  // === SERVER BLUEPRINT ===
  // Hindi: "server banao", "server setup karo", "blueprint laga do"
  // English: "setup the server", "create server blueprint", "run blueprint"
  if (/\b(?:server|blueprint|blue.?print)\b/i.test(lower) &&
      /\b(?:banao|banaiye|setup|create|laga\s*do|laga\s*dalo|run)\b/i.test(lower)) {
    return { action: 'blueprint', keyword: 'blueprint' };
  }

  // === HELP ===
  if (/\b(?:help|madad|sahayata|commands|commands?)\b/i.test(lower) &&
      /\b(?:do|karo|chahiye|batao|kya|kaise)\b/i.test(lower) ||
      /^(?:help|madad)/i.test(lower)) {
    return { action: 'help', keyword: 'help' };
  }

  return null;
}

// ============================================================
// CHANNEL NAME EXTRACTION
// ============================================================
function extractChannelName(text) {
  // Remove the action keywords and keep the channel name
  const cleaned = text
    .replace(/<@!?\d+>/g, '')
    .replace(/<#\d+>/g, '')
    .replace(/\b(?:naya?|new|create|banao|banaiye|bana\s*do|channel|voice|text|vc)\b/ig, '')
    .replace(/[-\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .trim()
    .toLowerCase();

  if (cleaned.length > 0) return cleaned;
  return null;
}

// ============================================================
// ROLE FINDER — find a role by name in the guild
// ============================================================
async function findRole(guild, text) {
  // Check for role mention
  const mentionMatch = text.match(/<@&(\d+)>/);
  if (mentionMatch) {
    const role = await guild.roles.fetch(mentionMatch[1]).catch(() => null);
    if (role) return role;
  }

  // Extract potential role name from text
  // Pattern: "[user] ko [role name] role do" or "give [user] the [role name] role"
  const patterns = [
    // "[user] ko [role] role do" or "[user] ko [role] do" — capture role after ko/को
    text.match(/(?:ko|को)\s+['"]?(.+?)['"]?\s+(?:role|का role|वाला role|role)?\s*(?:do|dedo|de|dijiye|assign|give)/i),
    // "give [user] the [role] role"
    text.match(/(?:give|assign)\s+(?:\S+\s+)?(?:the\s+)?['"]?(.+?)['"]?\s+role/i),
    // "[role] role do" — just role name followed by "role do"
    text.match(/(.+?)\s+role\s+(?:do|dedo|de)/i),
  ];

  let roleName = null;
  for (const match of patterns) {
    if (match && match[1]) {
      roleName = match[1].trim();
      break;
    }
  }

  if (!roleName) {
    // Last resort: look for text that could be a role name
    const afterGive = text.match(/(?:do|dedo|de|dijiye|assign|give)\s+(?:the\s+)?['"]?(.+?)['"]?\s*(?:role)?\s*$/i);
    if (afterGive) roleName = afterGive[1].trim();
  }

  if (!roleName) return null;

  // Remove user mentions from role name
  roleName = roleName.replace(/<@!?\d+>/g, '').trim();
  if (!roleName) return null;

  // Try to find the role in guild
  const role = guild.roles.cache.find(r => 
    r.name.toLowerCase() === roleName.toLowerCase() ||
    r.name.toLowerCase().includes(roleName.toLowerCase()) ||
    roleName.toLowerCase().includes(r.name.toLowerCase())
  );

  return role || null;
}

// ============================================================
// COMMAND EXECUTORS
// ============================================================

async function executeBan(message, intent, client) {
  const targetUser = extractTarget(message, message.content);
  if (!targetUser) {
    return message.reply('❌ **Who?** Mention the user or reply to their message to ban them.');
  }

  // Fetch fresh user/member data
  let targetMember;
  try {
    targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);
  } catch { targetMember = null; }
  
  if (targetMember && !targetMember.bannable) {
    return message.reply('❌ **Cannot ban!** This user has higher permissions than me.');
  }

  const durationMs = parseTime(message.content);
  const targetTag = targetMember?.user?.tag || targetUser.tag || targetUser.username || 'Unknown';
  const reason = extractReason(message.content, 'ban') || `Banned via natural language command by ${message.author.tag}`;

  try {
    await message.guild.members.ban(targetUser.id, { reason });

    const timeText = durationMs 
      ? `for ${durationMs / 60000} minutes` 
      : 'permanently';

    const embed = new EmbedBuilder()
      .setTitle('🔨 Natural Language — Ban')
      .setDescription(`✅ **${targetTag}** has been banned **${timeText}**!`)
      .setColor(config.errorColor)
      .addFields(
        { name: 'Reason', value: reason, inline: false },
        { name: '👮 By', value: message.author.toString(), inline: true }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Ban',
      targetMember?.user || targetUser,
      message.author,
      reason,
      [{ name: 'Duration', value: timeText, inline: true }]
    );

    // If a duration was specified, unban after that time
    if (durationMs) {
      setTimeout(async () => {
        try {
          await message.guild.members.unban(targetUser.id, 'Temporary ban expired');
          const unbanEmbed = new EmbedBuilder()
            .setTitle('🔓 Ban Expired')
            .setDescription(`✅ **${targetTag}**'s ban has expired. They can join again!`)
            .setColor(config.successColor)
            .setTimestamp();
          await message.channel.send({ embeds: [unbanEmbed] }).catch(() => {});
        } catch (e) { /* user might already be unbanned */ }
      }, durationMs);
    }
  } catch (error) {
    await message.reply(`❌ **Ban fail!** ${error.message}`);
  }
}

async function executeKick(message, intent, client) {
  const targetUser = extractTarget(message, message.content);
  if (!targetUser) {
    return message.reply('❌ **Who?** Mention the user or reply to their message to kick them.');
  }

  const member = await message.guild.members.fetch(targetUser.id).catch(() => null);
  if (!member) {
    return message.reply('❌ **User is not in this server!**');
  }
  if (!member.kickable) {
    return message.reply('❌ **Cannot kick!** This user has higher permissions than me.');
  }

  const reason = extractReason(message.content, 'kick') || `Kicked via natural language by ${message.author.tag}`;
  const targetTag = member.user?.tag || targetUser.tag || targetUser.username || 'Unknown';

  try {
    await member.kick(reason);

    const embed = new EmbedBuilder()
      .setTitle('👢 Natural Language — Kick')
      .setDescription(`✅ **${targetTag}** has been kicked!`)
      .setColor(config.embedColor)
      .addFields(
        { name: 'Reason', value: reason, inline: false },
        { name: '👮 By', value: message.author.toString(), inline: true }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Kick',
      member.user || targetUser,
      message.author,
      reason
    );
  } catch (error) {
    await message.reply(`❌ **Kick fail!** ${error.message}`);
  }
}

async function executeMute(message, intent, client) {
  const targetUser = extractTarget(message, message.content);
  if (!targetUser) {
    return message.reply('❌ **Who?** Mention the user or reply to their message to mute them.');
  }

  const member = await message.guild.members.fetch(targetUser.id).catch(() => null);
  if (!member) {
    return message.reply('❌ **User is not in this server!**');
  }
  if (!member.moderatable) {
    return message.reply('❌ **Cannot mute!** This user has higher permissions than me.');
  }

  let durationMs = parseTime(message.content);
  if (!durationMs) durationMs = 10 * 60 * 1000; // Default: 10 minutes

  // Discord timeout max is 28 days
  if (durationMs > 28 * 24 * 60 * 60 * 1000) {
    return message.reply('❌ **Timeout cannot exceed 28 days!**');
  }

  const reason = extractReason(message.content, 'mute') || `Muted via natural language by ${message.author.tag}`;
  const targetTag = member.user?.tag || targetUser.tag || targetUser.username || 'Unknown';

  try {
    await member.timeout(durationMs, reason);

    const mins = Math.round(durationMs / 60000);
    const embed = new EmbedBuilder()
      .setTitle('🔇 Natural Language — Mute/Timeout')
      .setDescription(`✅ **${targetTag}** has been muted for **${mins} minutes**!`)
      .setColor('#F39C12')
      .addFields(
        { name: 'Reason', value: reason, inline: false },
        { name: '👮 By', value: message.author.toString(), inline: true }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Mute',
      member.user || targetUser,
      message.author,
      reason,
      [{ name: 'Duration', value: `${mins} minutes`, inline: true }]
    );
  } catch (error) {
    await message.reply(`❌ **Mute fail!** ${error.message}`);
  }
}

async function executeWarn(message, intent, client) {
  const targetUser = extractTarget(message, message.content);
  if (!targetUser) {
    return message.reply('❌ **Who?** Mention the user or reply to their message to warn them.');
  }

  const reason = extractReason(message.content, 'warn') || 'No reason provided';
  const targetTag = targetUser.tag || targetUser.username || 'Unknown';

  const warningId = db.addWarning(message.guild.id, targetUser.id, message.author.id, reason);
  const warnings = db.getUserWarnings(message.guild.id, targetUser.id);

  const embed = new EmbedBuilder()
    .setTitle('⚠️ Natural Language — Warning')
    .setDescription(`✅ **${targetTag}** has been warned!`)
    .setColor('#F39C12')
    .addFields(
      { name: 'Reason', value: reason, inline: false },
      { name: 'Warnings', value: `${warnings.length}/3`, inline: true },
      { name: '👮 By', value: message.author.toString(), inline: true }
    )
    .setFooter({ text: `Warning ID: ${warningId}` })
    .setTimestamp();

  await message.reply({ embeds: [embed] });

  // Log to mod-logs channel
  await logModAction(
    message.guild,
    'Natural Language — Warn',
    targetUser,
    message.author,
    reason,
    [{ name: 'Warnings', value: `${warnings.length}/3`, inline: true }]
  );

  // Auto-ban at 3 warnings
  if (warnings.length >= 3) {
    try {
      const member = await message.guild.members.fetch(targetUser.id);
      if (member && member.bannable) {
        await member.ban({ reason: 'Auto-ban: Reached 3 warnings' });
        const banEmbed = new EmbedBuilder()
          .setTitle('🔨 Auto-Banned')
          .setDescription(`**${targetTag}** was auto-banned for reaching 3 warnings.`)
          .setColor(config.errorColor)
          .setTimestamp();
        await message.channel.send({ embeds: [banEmbed] });
        db.clearWarnings(message.guild.id, targetUser.id);

        // Log auto-ban to mod-logs
        await logModAction(
          message.guild,
          'Natural Language — Auto-Ban',
          targetUser,
          client.user || message.author,
          'Auto-ban: Reached 3 warnings'
        );
      }
    } catch (error) {
      console.error('Auto-ban error:', error.message);
    }
  }
}

async function executeClear(message, intent, client) {
  // Extract number from text
  const numberMatch = message.content.match(/(\d+)/);
  let amount = numberMatch ? parseInt(numberMatch[1]) : 10;
  amount = Math.min(Math.max(amount, 1), 100);

  try {
    const messages = await message.channel.bulkDelete(amount, true);
    
    const embed = new EmbedBuilder()
      .setTitle('🧹 Natural Language — Clear')
      .setDescription(`✅ **${messages.size} messages** deleted from ${message.channel}!`)
      .setColor(config.successColor)
      .setTimestamp();

    await message.reply({ embeds: [embed] }).then(msg => {
      setTimeout(() => msg.delete().catch(() => {}), 3000);
    });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Clear',
      null,
      message.author,
      `${messages.size} messages deleted in #${message.channel.name}`,
      [{ name: 'Channel', value: message.channel.toString(), inline: true }]
    );
  } catch (error) {
    await message.reply('❌ **Clear failed!** Messages are older than 14 days or I don\'t have permission.');
  }
}

async function executeLock(message, intent, client) {
  const channel = message.channel;

  try {
    await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
      SendMessages: false,
    });
    db.toggleChannelLock(message.guild.id, channel.id, true);

    const embed = new EmbedBuilder()
      .setTitle('🔒 Natural Language — Channel Locked')
      .setDescription(`✅ ${channel} has been locked! Only moderators can send messages.`)
      .setColor(config.errorColor)
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Lock',
      null,
      message.author,
      `Channel locked by ${message.author.tag}`,
      [{ name: 'Channel', value: message.channel.toString(), inline: true }]
    );
  } catch (error) {
    await message.reply('❌ **Lock failed!** I need the Manage Channels permission.');
  }
}

async function executeUnlock(message, intent, client) {
  const channel = message.channel;

  try {
    await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
      SendMessages: null,
    });
    db.toggleChannelLock(message.guild.id, channel.id, false);

    const embed = new EmbedBuilder()
      .setTitle('🔓 Natural Language — Channel Unlocked')
      .setDescription(`✅ ${channel} has been unlocked! Everyone can send messages now.`)
      .setColor(config.successColor)
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Unlock',
      null,
      message.author,
      `Channel unlocked by ${message.author.tag}`,
      [{ name: 'Channel', value: message.channel.toString(), inline: true }]
    );
  } catch (error) {
    await message.reply('❌ **Unlock failed!** I need the Manage Channels permission.');
  }
}

async function executeCreateChannel(message, intent, client) {
  let channelName = intent.channelName;
  if (!channelName) {
    // Try to extract channel name from text
    channelName = extractChannelName(message.content);
  }
  if (!channelName) {
    return message.reply('❌ **What should I name the channel?** For example: "general-chat" or "music-room"');
  }

  const isVoice = intent.isVoice || /\b(voice|vc)\b/i.test(message.content);
  const channelType = isVoice ? ChannelType.GuildVoice : ChannelType.GuildText;

  try {
    const channel = await message.guild.channels.create({
      name: channelName,
      type: channelType,
      reason: `Created via natural language by ${message.author.tag}`,
    });

    const embed = new EmbedBuilder()
      .setTitle('📝 Natural Language — Channel Created')
      .setDescription(`✅ New ${isVoice ? 'voice' : 'text'} channel created: ${channel}`)
      .setColor(config.successColor)
      .addFields(
        { name: 'Name', value: channel.name, inline: true },
        { name: 'Type', value: isVoice ? '🔊 Voice' : '💬 Text', inline: true },
        { name: '👮 By', value: message.author.toString(), inline: true }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Channel Create',
      null,
      message.author,
      `Created ${isVoice ? 'voice' : 'text'} channel #${channel.name}`,
      [{ name: 'Channel', value: channel.toString(), inline: true }]
    );
  } catch (error) {
    await message.reply(`❌ **Channel create fail!** ${error.message}`);
  }
}

async function executeGiveRole(message, intent, client) {
  const targetUser = extractTarget(message, message.content);
  if (!targetUser) {
    return message.reply('❌ **Who?** Mention the user or reply to their message to give them a role.');
  }

  const member = await message.guild.members.fetch(targetUser.id).catch(() => null);
  if (!member) {
    return message.reply('❌ **User is not in this server!**');
  }

  const role = await findRole(message.guild, message.content);
  if (!role) {
    return message.reply('❌ **Role not found!** Check the role name or mention the role directly.');
  }

  try {
    await member.roles.add(role);

    const targetTag = member.user?.tag || targetUser.tag || targetUser.username || 'Unknown';

    const embed = new EmbedBuilder()
      .setTitle('🎭 Natural Language — Role Assigned')
      .setDescription(`✅ **${role.name}** role has been given to **${targetTag}**!`)
      .setColor(config.successColor)
      .addFields(
        { name: 'Role', value: role.toString(), inline: true },
        { name: '👮 By', value: message.author.toString(), inline: true }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Role Add',
      member.user || targetUser,
      message.author,
      `Assigned role ${role.name}`,
      [{ name: 'Role', value: role.toString(), inline: true }]
    );
  } catch (error) {
    await message.reply(`❌ **Role assign fail!** ${error.message}`);
  }
}

async function executeBlueprint(message, intent, client) {
  // Check if bot has required permissions
  if (!message.guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels) ||
      !message.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return message.reply('❌ **I need the Manage Channels and Manage Roles permissions!**');
  }

  await message.reply('🏗️ **Building the server blueprint...** This may take a few seconds. ⏳');

  // Import and run the blueprint command
  try {
    const blueprint = require('../commands/setup/server_blueprint');
    // Create a fake interaction-like object
    const fakeInteraction = {
      guild: message.guild,
      channel: message.channel,
      member: message.member,
      user: message.author,
      client: client,
      deferred: true,
      replied: false,
      options: {
        getBoolean: () => true,
      },
      deferReply: async () => {},
      editReply: async (content) => {
        if (typeof content === 'object' && content.embeds) {
          await message.channel.send({ embeds: content.embeds });
        } else if (typeof content === 'string') {
          await message.channel.send(content);
        }
      },
      reply: async (content) => {
        if (typeof content === 'object' && content.embeds) {
          await message.channel.send({ embeds: content.embeds });
        } else if (typeof content === 'string') {
          await message.channel.send(content);
        }
      },
    };

    await blueprint.execute(fakeInteraction, client);
  } catch (error) {
    await message.reply(`❌ **Blueprint fail!** ${error.message}`);
  }
}

async function executeUnmute(message, intent, client) {
  const targetUser = extractTarget(message, message.content);
  if (!targetUser) {
    return message.reply('❌ **Who?** Mention the user or reply to their message to unmute them.');
  }

  const member = await message.guild.members.fetch(targetUser.id).catch(() => null);
  if (!member) {
    return message.reply('❌ **User is not in this server!**');
  }
  if (!member.moderatable) {
    return message.reply('❌ **Cannot unmute!** This user has higher permissions than me.');
  }

  // Check if user is actually timed out
  if (!member.communicationDisabledUntil || member.communicationDisabledUntil < new Date()) {
    return message.reply(`❌ **${targetUser.tag}** is not currently timed out!`);
  }

  const reason = extractReason(message.content, 'unmute') || `Unmuted via natural language by ${message.author.tag}`;
  const targetTag = member.user?.tag || targetUser.tag || targetUser.username || 'Unknown';

  try {
    await member.timeout(null, reason);

    const embed = new EmbedBuilder()
      .setTitle('🔊 Natural Language — Unmute')
      .setDescription(`✅ **${targetTag}**'s timeout has been removed!`)
      .setColor(config.successColor)
      .addFields(
        { name: 'Reason', value: reason, inline: false },
        { name: '👮 By', value: message.author.toString(), inline: true }
      )
      .setTimestamp();

    await message.reply({ embeds: [embed] });

    // Log to mod-logs channel
    await logModAction(
      message.guild,
      'Natural Language — Unmute',
      member.user || targetUser,
      message.author,
      reason
    );
  } catch (error) {
    await message.reply(`❌ **Unmute fail!** ${error.message}`);
  }
}

async function executeHelp(message, intent, client) {
  const embed = new EmbedBuilder()
    .setTitle('🤖 Natural Language Commands — Guide')
    .setDescription([
      '**Only @ORV role members can use these commands!**',
      '',
      'You can speak in **Hindi** or **English** to control the bot:',
      '',
      '**🔨 Moderation**',
      '• `ban @user 10 min` — Ban a user (with duration)',
      '• `kick @user` — Kick a user',
      '• `mute @user 5 min` — Mute/timeout a user',
      '• `unmute @user` — Remove timeout from a user',
      '• `warn @user because spam` — Warn a user',
      '',
      '**🧹 Channel Management**',
      '• `clear 10 messages` — Delete messages',
      '• `lock channel` — Lock current channel',
      '• `unlock channel` — Unlock current channel',
      '• `create channel general-chat` — Create a new text channel',
      '• `create voice channel Music` — Create a voice channel',
      '',
      '**🎭 Role Management**',
      '• `give @user the ORV role` — Give a role to a user',
      '',
      '**🏗️ Server Setup**',
      '• `setup server` — Create full server blueprint (6 categories, 30+ channels, 23+ roles)',
      '',
      '**💡 Tips**',
      '• Target a user with **@mention** or **reply** to their message',
      '• Duration: `10 min`, `2 hour`, `1 day`',
      '• Reason: `because ...`, `reason: ...`',
    ].join('\n'))
    .setColor(config.embedColor)
    .setTimestamp();

  await message.reply({ embeds: [embed] });
}

// ============================================================
// MAIN FUNCTION — entry point for NLP processing
// ============================================================
async function processNaturalLanguage(message, client) {
  // Ignore bot messages and commands starting with /
  if (message.author.bot || message.content.startsWith('/')) return;

  const guild = message.guild;
  if (!guild) return;

  // Check if user has ORV role permission
  const member = message.member;
  if (!member) return;

  const isOwner = member.id === guild.ownerId || member.id === config.ownerId;
  const hasORV = member.roles.cache.some(r => r.name.toLowerCase() === config.staffRoleName.toLowerCase());

  if (!isOwner && !hasORV) return;

  // Detect intent
  const intent = detectIntent(message.content);
  if (!intent) return;

  console.log(`🧠 NLP: "${message.content}" → ${intent.action} (by ${message.author.tag})`);

  // Execute the appropriate action
  switch (intent.action) {
    case 'ban':
      await executeBan(message, intent, client);
      break;
    case 'kick':
      await executeKick(message, intent, client);
      break;
    case 'mute':
      await executeMute(message, intent, client);
      break;
    case 'warn':
      await executeWarn(message, intent, client);
      break;
    case 'clear':
      await executeClear(message, intent, client);
      break;
    case 'lock':
      await executeLock(message, intent, client);
      break;
    case 'unlock':
      await executeUnlock(message, intent, client);
      break;
    case 'createChannel':
      await executeCreateChannel(message, intent, client);
      break;
    case 'giveRole':
      await executeGiveRole(message, intent, client);
      break;
    case 'blueprint':
      await executeBlueprint(message, intent, client);
      break;
    case 'unmute':
      await executeUnmute(message, intent, client);
      break;
    case 'help':
      await executeHelp(message, intent, client);
      break;
    default:
      // Unknown action — silently ignore
      break;
  }
}

module.exports = { processNaturalLanguage };
