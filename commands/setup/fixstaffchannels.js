const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('../../config/config');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fix_staff_channels')
    .setDescription('🛠️ Fix permissions on existing Staff Area channels (add @ORV role access)')
    .addRoleOption(option =>
      option.setName('staff_role')
        .setDescription('Select the @ORV or staff role to give access')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction, client) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const staffRole = interaction.options.getRole('staff_role');
    let fixed = 0;
    let errors = [];

    // Find Staff Area category (check multiple possible names)
    const staffCategory = guild.channels.cache.find(c =>
      c.type === ChannelType.GuildCategory &&
      (c.name.includes('STAFF') || c.name.includes('staff') || c.name.includes('🛠️'))
    );

    if (!staffCategory) {
      return interaction.editReply({
        content: '❌ **Staff Area category nahi mili!** Pehle `/setup_server` run karo taake staff channels ban jayein.',
      });
    }

    // Find all text channels inside the staff category
    const staffChannels = guild.channels.cache.filter(c =>
      c.parentId === staffCategory.id && c.type === ChannelType.GuildText
    );

    // Pehle category ki permissions set karo (taake category bhi private ho)
    try {
      await staffCategory.permissionOverwrites.create(guild.id, {
        deny: [PermissionFlagsBits.ViewChannel],
      });
      await staffCategory.permissionOverwrites.create(client.user.id, {
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels],
      });
      await staffCategory.permissionOverwrites.create(staffRole.id, {
        allow: [PermissionFlagsBits.ViewChannel],
      });
    } catch (err) {
      errors.push(`Category permissions: ${err.message}`);
    }

    // Permission overwrites to apply on each channel
    const perms = [
      {
        id: guild.id, // @everyone
        deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
      },
      {
        id: client.user.id, // Bot
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageChannels],
      },
      {
        id: staffRole.id, // ORV role
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks],
      },
    ];

    for (const channel of staffChannels.values()) {
      try {
        // Set permission overwrites (create() in discord.js v14 upserts — creates or updates)
        for (const perm of perms) {
          await channel.permissionOverwrites.create(perm.id, {
            allow: perm.allow || [],
            deny: perm.deny || [],
          });
        }
        fixed++;
      } catch (err) {
        errors.push(`#${channel.name}: ${err.message}`);
      }
    }

    // Agar koi channel nahi mila to bhi category fix ho gayi hogi
    if (staffChannels.size === 0) {
      // Channels nahi hain, but category fix ho gayi
      const embed = new EmbedBuilder()
        .setTitle('🛠️ Staff Category Fixed!')
        .setDescription(`Staff category (**${staffCategory.name}**) ki permissions set kar di gayi hain. Ab @everyone is category ko nahi dekh sakta.`)
        .setColor(config.successColor)
        .addFields(
          { name: 'Category', value: staffCategory.name, inline: true },
          { name: 'Role Given Access', value: `${staffRole}`, inline: true },
          { name: 'Note', value: 'Staff channels exist nahi karte. Pehle `/setup_server` run karo ya manual channels banao.', inline: false }
        )
        .setTimestamp();

      if (errors.length > 0) {
        embed.addFields({ name: '⚠️ Issues', value: `\`\`\`${errors.slice(0, 3).join('\n')}\`\`\``, inline: false });
      }

      return interaction.editReply({ embeds: [embed] });
    }

    const embed = new EmbedBuilder()
      .setTitle('🛠️ Staff Channels Fixed!')
      .setDescription(`**${fixed} / ${staffChannels.size}** staff channels updated.`)
      .setColor(config.successColor)
      .addFields(
        { name: 'Category', value: staffCategory.name, inline: true },
        { name: 'Role Given Access', value: `${staffRole}`, inline: true },
        { name: 'Channels Fixed', value: `${fixed}`, inline: true },
        { name: 'Permissions Set', value: '✅ @everyone Denied\n✅ Bot Allowed\n✅ Staff Role Allowed', inline: false }
      )
      .setTimestamp();

    if (errors.length > 0) {
      embed.addFields({
        name: '⚠️ Issues',
        value: `\`\`\`${errors.slice(0, 3).join('\n')}\`\`\``,
        inline: false,
      });
    }

    await interaction.editReply({ embeds: [embed] });
  },
};
