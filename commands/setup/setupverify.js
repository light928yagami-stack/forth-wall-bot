const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_verify')
    .setDescription('✅ Set up button verification system')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel where verify button will be placed')
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName('role')
        .setDescription('Role to assign after verification')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('message')
        .setDescription('Custom message above the verify button (optional)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction, client) {
    try {
      await interaction.deferReply({ flags: 64 });
    } catch {
      return interaction.editReply('⏱️ Interaction expired. Please run the command again.').catch(() => {});
    }

    const channel = interaction.options.getChannel('channel');
    const role = interaction.options.getRole('role');
    const customMessage = interaction.options.getString('message');

    // Validate channel type
    if (channel.type !== 0) { // GUILD_TEXT
      return interaction.editReply('❌ Please select a **text channel** for verification.');
    }

    // Check bot permissions
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need the **Manage Roles** permission to assign roles.');
    }

    // Check role hierarchy
    if (role.position >= interaction.guild.members.me.roles.highest.position) {
      return interaction.editReply('❌ I cannot assign a role higher than my highest role. Please move my role above the selected role.');
    }

    // Save settings
    db.updateSetting(interaction.guild.id, 'verify_channel', channel.id);
    db.updateSetting(interaction.guild.id, 'verify_role', role.id);

    // Create verify button
    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId('verify_me')
          .setLabel('✅ Verify Me!')
          .setStyle(ButtonStyle.Success)
          .setEmoji('✅')
      );

    // Build embed
    const embed = new EmbedBuilder()
      .setTitle('🔐 Server Verification')
      .setDescription(
        customMessage || 
        'Welcome to the server! 👋\n\n' +
        'To gain access to all channels, please verify yourself by clicking the button below.\n\n' +
        '**Why verify?**\n' +
        '• 🔓 Unlock all channels\n' +
        '• 🎮 Access gaming zones\n' +
        '• 💬 Join the community chat\n' +
        '• 🎁 Participate in giveaways'
      )
      .setColor(config.embedColor)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }) || null)
      .addFields(
        { name: '🎯 Role after verify', value: `${role}`, inline: true },
        { name: '👥 Server Members', value: `${interaction.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: 'Click the button below to get verified!' })
      .setTimestamp();

    // Send verification message
    try {
      const verifyMsg = await channel.send({
        content: '━━━━━━━━━━━━━━━━━━━━━━━━━',
        embeds: [embed],
        components: [row],
      });

      // Pin the message
      await verifyMsg.pin().catch(() => {});

      const successEmbed = new EmbedBuilder()
        .setTitle('✅ Verification System Active!')
        .setDescription(`Verification has been set up successfully.`)
        .setColor(config.successColor)
        .addFields(
          { name: '📍 Channel', value: `${channel}`, inline: true },
          { name: '🎭 Role', value: `${role}`, inline: true },
          { name: '📌 Message Pinned', value: '✅ Yes', inline: true }
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [successEmbed] });

      console.log(`✅ Verification system set up in ${interaction.guild.name}: Channel=${channel.name}, Role=${role.name}`);
    } catch (error) {
      console.error('Setup verify error:', error.message);
      await interaction.editReply(`❌ Failed to send message in ${channel}. Please make sure I have permission to send messages there.`);
    }
  },
};
