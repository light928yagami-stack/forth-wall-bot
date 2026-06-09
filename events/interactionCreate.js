const { EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config/config');
const db = require('../utils/database');
const captcha = require('../utils/captcha');

// 🔐 Multi-Step Verification: Track user's current step
// userId → { guildId, step: 'captcha' | 'rules' }
const verifySteps = new Map();

// Cleanup stale verification states every 10 min
setInterval(() => {
  const cutoff = Date.now() - 600000;
  // No timestamp stored, just clear all — user can restart
  verifySteps.clear();
}, 600000);

// 👑 Admin commands — sirf ORV role walay use kar sakte hain
const ADMIN_COMMANDS = [
  'kick', 'ban', 'mute', 'timeout', 'unmute', 'clear', 'warn', 'warnings', 'lock',
  'setup_server', 'setup_verify', 'send_verify', 'setup_reaction_role', 'setup_onboarding',
  'set_welcome', 'set_autorole', 'set_announcements',
  'set_levelup_channel', 'set_level_reward', 'remove_level_reward', 'level_rewards',
  'set_mod_logs', 'help',
  'check_permissions'
];

// ===== MULTI-STEP VERIFICATION: Track user progress =====
// Step 1: Captcha (button click → modal)
// Step 2: Rule Agreement (button)
// Then: Role assigned

async function verifyStep1_Captcha(interaction, guild) {
  // Generate captcha math problem
  const captchaData = captcha.generateCaptcha(interaction.user.id);

  // Track current step
  verifySteps.set(interaction.user.id, { guildId: guild.id, step: 'captcha' });

  // Show captcha modal — question is in the label field so user sees it
  const modal = new ModalBuilder()
    .setCustomId('captcha_modal')
    .setTitle('🧮 Step 1/2: Solve the Math')
    .setComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('captcha_input')
          .setLabel(captchaData.question.replace(/\*\*/g, ''))  // Remove markdown bold for label
          .setPlaceholder('Type your answer (just the number)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMinLength(1)
          .setMaxLength(10)
      )
    );

  // IMPORTANT: Show modal directly WITHOUT deferring or replying first
  await interaction.showModal(modal);
}

async function verifyStep2_Rules(interaction, guild, role, verifiedCount) {
  // Mark user as being on step 2
  verifySteps.set(interaction.user.id, { guildId: guild.id, step: 'rules' });

  const rulesEmbed = new EmbedBuilder()
    .setTitle('📜 Step 2/2: Server Rules')
    .setDescription([
      '✅ **Captcha passed!** Now please read and agree to the server rules:',
      '',
      '📌 **Rule 1:** Respect all members — no harassment or hate speech.',
      '📌 **Rule 2:** No spamming or self-promotion without permission.',
      '📌 **Rule 3:** Keep content appropriate for all ages.',
      '📌 **Rule 4:** Follow the staff instructions at all times.',
      '📌 **Rule 5:** Have fun and enjoy your time here! 🎮',
      '',
      'By clicking **"I Agree"**, you confirm that you have read and will follow these rules.',
    ].join('\n'))
    .setColor(config.embedColor)
    .setThumbnail(guild.iconURL({ dynamic: true, size: 256 }) || null)
    .setFooter({ text: 'Step 2/2 — Click I Agree to finish verification' })
    .setTimestamp();

  const row = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('agree_rules')
        .setLabel('✅ I Agree')
        .setStyle(ButtonStyle.Success)
        .setEmoji('✅'),
      new ButtonBuilder()
        .setCustomId('cancel_verify')
        .setLabel('❌ Cancel')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('❌'),
    );

  await interaction.editReply({ content: '✅ **Captcha correct!** Now move to Step 2:', embeds: [rulesEmbed], components: [row] });
}

async function assignVerifyRole(interaction, guild, member, role, roleId) {
  try {
    await member.roles.add(role);
    db.markUserVerified(guild.id, interaction.user.id);
    const verifiedCount = db.getVerifiedCount(guild.id);

    // 🔓 Remove unverified role if verify-on-join is active
    const settings = db.getSettings(guild.id);
    if (settings.verify_on_join_enabled && settings.unverified_role) {
      try {
        if (member.roles.cache.has(settings.unverified_role)) {
          await member.roles.remove(settings.unverified_role);
          console.log(`🔓 Unverified role removed from ${interaction.user.tag}`);
        }
      } catch (err) {
        console.error('Failed to remove unverified role:', err.message);
      }
    }

    // Clean up tracking
    verifySteps.delete(interaction.user.id);

    const embed = new EmbedBuilder()
      .setTitle('✅ Verification Successful!')
      .setDescription([
        `You have been verified and given the **${role.name}** role! 🎉`,
        '',
        '**What now?**',
        '• 💬 Check out the community channels',
        '• 🎮 Find teammates in gaming zone',
        '• 🎁 Stay tuned for giveaways',
        '• 📜 Read the rules if you haven\'t already',
        '',
        `You are **#${verifiedCount}** verified member! 🎊`
      ].join('\n'))
      .setColor(config.successColor)
      .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }))
      .setTimestamp();

    await interaction.update({ content: null, embeds: [embed], components: [] });
    console.log(`✅ Verified ${interaction.user.tag} in ${guild.name} — Role: ${role.name}`);
  } catch (error) {
    console.error('Verify role assign error:', error.message);
    await interaction.update({ content: '❌ **Failed to assign role!** Contact an admin.', embeds: [], components: [] });
  }
}

// ===== BUTTON HANDLER =====
async function handleButtonInteraction(interaction, client) {
  // ===== VERIFY: Step 1 — Start Captcha =====
  if (interaction.customId === 'verify_me') {
    const guild = interaction.guild;
    const member = interaction.member;
    const settings = db.getSettings(guild.id);
    const roleId = settings.verify_role;

    if (!roleId) {
      return interaction.reply({ content: '❌ **Verification is not configured!** Contact an admin.', ephemeral: true });
    }

    const role = await guild.roles.fetch(roleId).catch(() => null);
    if (!role) {
      return interaction.reply({ content: '❌ **Verification role not found!** Contact an admin.', ephemeral: true });
    }

    if (member.roles.cache.has(roleId)) {
      return interaction.reply({ content: '✅ **You are already verified!**', ephemeral: true });
    }

    // Show captcha modal directly — NO deferReply before showModal!
    return verifyStep1_Captcha(interaction, guild);
  }

  // ===== VERIFY: Step 2 — Agree to Rules =====
  if (interaction.customId === 'agree_rules') {
    const userStep = verifySteps.get(interaction.user.id);
    if (!userStep || userStep.step !== 'rules') {
      return interaction.reply({ content: '❌ Please start verification from the beginning. Click "✅ Verify Me!"', ephemeral: true });
    }

    const guild = interaction.guild;
    const member = interaction.member;
    const settings = db.getSettings(guild.id);
    const roleId = settings.verify_role;

    if (!roleId) {
      return interaction.reply({ content: '❌ Verification not configured.', ephemeral: true });
    }

    const role = await guild.roles.fetch(roleId).catch(() => null);
    if (!role || member.roles.cache.has(roleId)) {
      verifySteps.delete(interaction.user.id);
      return interaction.update({ content: '✅ Already verified!', embeds: [], components: [] });
    }

    return assignVerifyRole(interaction, guild, member, role, roleId);
  }

  // ===== VERIFY: Cancel =====
  if (interaction.customId === 'cancel_verify') {
    verifySteps.delete(interaction.user.id);
    return interaction.update({ content: '❌ Verification cancelled. You can try again anytime.', embeds: [], components: [] });
  }

  // ===== PASSWORD BUTTON — Show Modal =====
  if (interaction.customId === 'bot_password_btn') {
    const modal = new ModalBuilder()
      .setCustomId('password_modal')
      .setTitle('🔑 Bot Password');

    const passwordInput = new TextInputBuilder()
      .setCustomId('password_input')
      .setLabel('Enter the bot password')
      .setPlaceholder('Type password here...')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMinLength(1)
      .setMaxLength(100);

    modal.addComponents(new ActionRowBuilder().addComponents(passwordInput));
    await interaction.showModal(modal);
  }
}

// ===== CAPTCHA MODAL HANDLER =====
async function handleCaptchaModal(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const userAnswer = interaction.fields.getTextInputValue('captcha_input');
  const userStep = verifySteps.get(interaction.user.id);

  // Verify the captcha answer
  const correct = captcha.verifyCaptcha(interaction.user.id, userAnswer);

  if (!correct) {
    verifySteps.delete(interaction.user.id);
    return interaction.editReply('❌ **Wrong answer!** Verification failed.\nClick **✅ Verify Me!** again to try a new question.');
  }

  // ✅ Captcha passed! Move to Step 2: Rules Agreement
  const guild = interaction.guild;
  const member = interaction.member;
  const settings = db.getSettings(guild.id);
  const roleId = settings.verify_role;

  if (!roleId) {
    verifySteps.delete(interaction.user.id);
    return interaction.editReply('❌ Verification not configured. Contact an admin.');
  }

  const role = await guild.roles.fetch(roleId).catch(() => null);
  if (!role || member.roles.cache.has(roleId)) {
    verifySteps.delete(interaction.user.id);
    return interaction.editReply('✅ Already verified!');
  }

  return verifyStep2_Rules(interaction, guild, role);
}

// ===== PASSWORD MODAL HANDLER =====
async function handleModalSubmit(interaction, client) {
  // Handle captcha modal
  if (interaction.customId === 'captcha_modal') {
    return handleCaptchaModal(interaction);
  }

  if (interaction.customId !== 'password_modal') return;

  const enteredPassword = interaction.fields.getTextInputValue('password_input');
  const guild = interaction.guild;

  await interaction.deferReply({ ephemeral: true });

  // Check if already authorized
  if (db.isGuildAuthorized(guild.id)) {
    return interaction.editReply('✅ **This server is already authorized!** No password needed.');
  }

  // Check password
  if (enteredPassword !== config.botPassword) {
    return interaction.editReply(`❌ **Wrong password!** Access denied. Try again — password is: ||${config.botPassword}|| (click to reveal)`);
  }

  // ✅ Correct password! Authorize the guild
  db.authorizeGuild(guild.id);

  // Cancel any pending leave timeout for this guild
  if (client.pendingTimeouts && client.pendingTimeouts.has(guild.id)) {
    clearTimeout(client.pendingTimeouts.get(guild.id));
    client.pendingTimeouts.delete(guild.id);
    console.log(`⏱️ Leave timeout cancelled for ${guild.name} — password verified.`);
  }

  const embed = new EmbedBuilder()
    .setTitle('🔓 Server Authorized!')
    .setDescription('✅ **Password accepted!** The bot is now fully operational in this server.')
    .setColor(config.successColor)
    .addFields(
      { name: '📂 Server', value: guild.name, inline: true },
      { name: '👑 Authorized by', value: `<@${interaction.user.id}>`, inline: true }
    )
    .setFooter({ text: 'Use /help to see all available commands' })
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });

  // Also send a confirmation in the system channel if available
  try {
    const sysChannel = guild.systemChannel;
    if (sysChannel) {
      await sysChannel.send('🔓 **Server authorized!** All bot commands are now available. Type `/help` to get started!');
    }
  } catch (e) { /* ignore */ }

  console.log(`🔓 Authorized guild: ${guild.name} (${guild.id}) by ${interaction.user.tag}`);
}

module.exports = {
  name: 'interactionCreate',
  async execute(interaction, client) {
    // ===== HANDLE MODAL SUBMISSIONS =====
    if (interaction.isModalSubmit()) {
      return handleModalSubmit(interaction, client);
    }

    // ===== HANDLE BUTTON INTERACTIONS =====
    if (interaction.isButton()) {
      return handleButtonInteraction(interaction, client);
    }

    // Handle slash commands
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    // 🔒 PASSWORD CHECK: Only /password command works if guild is not authorized
    const isPasswordCommand = command.data.name === 'password';
    if (!isPasswordCommand && interaction.guild && !db.isGuildAuthorized(interaction.guild.id)) {          return interaction.reply({
            content: '🔒 **This server is not authorized!** Use `/password` to enter the bot password first.\n⏱️ You have limited time before the bot leaves.',
            flags: 64,
          });
    }

    // 👑 ORV ROLE CHECK: Admin commands sirf ORV role walay use kar sakte hain
    const isAdminCommand = ADMIN_COMMANDS.includes(command.data.name);
    if (isAdminCommand && interaction.guild) {
      const member = interaction.member;
      const userId = member?.id || interaction.user.id;
      
      // 👑 Owner bypass: Server owner + config.ownerId dono ko permission hai
      const isOwner = interaction.guild.ownerId === userId || config.ownerId === userId;
      
      if (!isOwner) {
        // Check if member has ORV role (case-insensitive)
        const hasORV = member?.roles?.cache?.some(r => r.name.toLowerCase() === config.staffRoleName.toLowerCase());
        
        if (!hasORV) {
          return interaction.reply({
            content: `❌ **Access Denied!** Only **@${config.staffRoleName}** role members can use this command.\n\nIf you think this is wrong, contact the server admin.`,
            flags: 64,
          });
        }
      }
    }

    // Cooldown check
    const cooldowns = client.cooldowns;
    const cooldownKey = `${interaction.user.id}-${command.data.name}`;
    const cooldownAmount = command.cooldown || config.defaultCooldown;

    if (cooldowns.has(cooldownKey)) {
      const expirationTime = cooldowns.get(cooldownKey) + cooldownAmount * 1000;
      if (Date.now() < expirationTime) {
        const timeLeft = ((expirationTime - Date.now()) / 1000).toFixed(1);
        return interaction.reply({
          content: `⏳ Please wait ${timeLeft}s before using \`/${command.data.name}\` again.`,
          flags: 64,
        });
      }
    }

    // Set cooldown
    cooldowns.set(cooldownKey, Date.now());
    setTimeout(() => cooldowns.delete(cooldownKey), cooldownAmount * 1000);

    // Execute command
    try {
      await command.execute(interaction, client);
    } catch (error) {
      console.error(`❌ Error executing ${interaction.commandName}:`, error);

      const reply = {
        content: '❌ There was an error executing this command. Please try again.',
        flags: 64,
      };

      try {
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(reply);
        } else {
          await interaction.reply(reply);
        }
      } catch (innerErr) {
        console.error('❌ Failed to send error response:', innerErr.message);
      }
    }
  },
};
