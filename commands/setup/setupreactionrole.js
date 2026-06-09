const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const reactionRoles = require('../../utils/reactionRoles');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_reaction_role')
    .setDescription('🎭 Set up reaction role — react with emoji to get a role + verified instantly')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel where the reaction role message will be sent')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('emoji')
        .setDescription('Emoji to react with (e.g., ✅ or 🎮)')
        .setRequired(true)
    )
    .addRoleOption(option =>
      option.setName('role')
        .setDescription('Role to assign when user reacts')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('message')
        .setDescription('Custom message to show with the reaction role (optional)')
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
    const emoji = interaction.options.getString('emoji');
    const role = interaction.options.getRole('role');
    const customMessage = interaction.options.getString('message');

    // Validate channel type
    if (channel.type !== 0) { // GUILD_TEXT
      return interaction.editReply('❌ Please select a **text channel** for reaction roles.');
    }

    // Check bot permissions
    if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply('❌ I need the **Manage Roles** permission to assign roles.');
    }

    // Check role hierarchy
    if (role.position >= interaction.guild.members.me.roles.highest.position) {
      return interaction.editReply('❌ I cannot assign a role higher than my highest role. Please move my role above the selected role.');
    }

    // Build the embed
    const embed = new EmbedBuilder()
      .setTitle('🎭 Reaction Roles')
      .setDescription(
        customMessage ||
        `React with ${emoji} to get the **${role.name}** role!`
      )
      .addFields(
        { name: '🎯 Role', value: `${role}`, inline: true },
        { name: '🤖 React With', value: `${emoji}`, inline: true }
      )
      .setColor(config.embedColor)
      .setThumbnail(interaction.guild.iconURL({ dynamic: true, size: 256 }) || null)
      .setFooter({ text: 'React below to get your role!' })
      .setTimestamp();

    // Send the message
    try {
      const reactionMsg = await channel.send({
        content: '━━━━━━━━━━━━━━━━━━━━━━━━━',
        embeds: [embed],
      });

      // Add the reaction to the message
      await reactionMsg.react(emoji);

      // Save to database
      reactionRoles.addReactionRole(
        interaction.guild.id,
        channel.id,
        reactionMsg.id,
        emoji,
        role.id
      );

      const successEmbed = new EmbedBuilder()
        .setTitle('✅ Reaction Role Set Up!')
        .setDescription(`Reaction role system is now active in ${channel}.`)
        .setColor(config.successColor)
        .addFields(
          { name: '📍 Channel', value: `${channel}`, inline: true },
          { name: '🎭 Role', value: `${role}`, inline: true },
          { name: '👀 Emoji', value: `${emoji}`, inline: true }
        )
        .setTimestamp();

      await interaction.editReply({ embeds: [successEmbed] });
      console.log(`✅ Reaction role set up in ${interaction.guild.name}: ${emoji} → ${role.name}`);
    } catch (error) {
      console.error('Setup reaction role error:', error.message);
      await interaction.editReply(`❌ Failed to set up reaction role. Error: ${error.message}`);
    }
  },
};
