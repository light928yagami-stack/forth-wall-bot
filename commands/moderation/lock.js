const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');
const { logModAction } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('🔒 Lock or unlock the current channel')
    .addStringOption(option =>
      option.setName('action')
        .setDescription('Lock or unlock')
        .setRequired(true)
        .addChoices(
          { name: 'Lock', value: 'lock' },
          { name: 'Unlock', value: 'unlock' }
        )
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const action = interaction.options.getString('action');
    const channel = interaction.channel;

    if (action === 'lock') {
      await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
        SendMessages: false,
      });
      db.toggleChannelLock(interaction.guild.id, channel.id, true);

      const embed = new EmbedBuilder()
        .setTitle('🔒 Channel Locked')
        .setDescription(`This channel has been locked. Only moderators can send messages.`)
        .setColor(config.errorColor)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs
      await logModAction(
        interaction.guild,
        'Lock',
        null,
        interaction.user,
        `Channel locked by moderator`,
        [{ name: 'Channel', value: channel.toString(), inline: true }]
      );
    } else {
      await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
        SendMessages: null,
      });
      db.toggleChannelLock(interaction.guild.id, channel.id, false);

      const embed = new EmbedBuilder()
        .setTitle('🔓 Channel Unlocked')
        .setDescription(`This channel has been unlocked. Everyone can send messages.`)
        .setColor(config.successColor)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs
      await logModAction(
        interaction.guild,
        'Unlock',
        null,
        interaction.user,
        `Channel unlocked by moderator`,
        [{ name: 'Channel', value: channel.toString(), inline: true }]
      );
    }
  },
};
