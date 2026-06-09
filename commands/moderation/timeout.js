const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const { logModAction } = require('../../utils/modLogs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('⏰ Timeout a member (mute temporarily)')
    .addUserOption(option =>
      option.setName('user')
        .setDescription('User to timeout')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for timeout (required)')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('duration')
        .setDescription('Duration (e.g. 10m, 1h, 2d, 30min) — default: 10m')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const user = interaction.options.getUser('user');
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const durationStr = interaction.options.getString('duration') || '10m';

    // Parse duration string — supports: 10m, 30min, 1h, 2h, 1d, 2d, 5 (minutes), etc.
    let durationMs;
    const match = durationStr.match(/^(\d+)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|din)?$/i);
    if (match) {
      const value = parseInt(match[1]);
      const unit = (match[2] || 'm').toLowerCase();
      switch (unit) {
        case 'd':
        case 'day':
        case 'days':
        case 'din':
          durationMs = value * 24 * 60 * 60 * 1000;
          break;
        case 'h':
        case 'hr':
        case 'hrs':
        case 'hour':
        case 'hours':
          durationMs = value * 60 * 60 * 1000;
          break;
        default: // minutes
          durationMs = value * 60 * 1000;
      }
    } else {
      // Fallback: try to parse as plain minutes
      const plainNum = parseInt(durationStr);
      durationMs = (plainNum && !isNaN(plainNum)) ? plainNum * 60 * 1000 : 10 * 60 * 1000;
    }

    // Discord timeout max is 28 days
    if (durationMs > 28 * 24 * 60 * 60 * 1000) {
      return interaction.reply({ content: '❌ **Timeout cannot exceed 28 days!**', ephemeral: true });
    }

    if (durationMs < 60 * 1000) {
      return interaction.reply({ content: '❌ **Timeout must be at least 1 minute!**', ephemeral: true });
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      return interaction.reply({ content: '❌ **User is not in this server!**', ephemeral: true });
    }

    if (!member.moderatable) {
      return interaction.reply({ content: '❌ **Cannot timeout!** This user has higher permissions than me.', ephemeral: true });
    }

    try {
      await member.timeout(durationMs, reason);

      // Format duration for display
      const hours = Math.floor(durationMs / (60 * 60 * 1000));
      const minutes = Math.floor((durationMs % (60 * 60 * 1000)) / (60 * 1000));
      const days = Math.floor(hours / 24);
      const remainingHours = hours % 24;

      let durationText = '';
      if (days > 0) durationText += `${days} day${days > 1 ? 's' : ''} `;
      if (remainingHours > 0) durationText += `${remainingHours} hour${remainingHours > 1 ? 's' : ''} `;
      if (minutes > 0 || (days === 0 && remainingHours === 0)) durationText += `${minutes || Math.round(durationMs / 60000)} minute${minutes !== 1 ? 's' : ''}`;
      durationText = durationText.trim();

      const embed = new EmbedBuilder()
        .setTitle('⏰ Member Timed Out')
        .setDescription(`**${user.tag}** has been timed out!`)
        .setColor('#F39C12')
        .addFields(
          { name: '⏱️ Duration', value: durationText, inline: true },
          { name: '📝 Reason', value: reason, inline: false },
          { name: '👮 Moderator', value: interaction.user.tag, inline: true }
        )
        .setFooter({ text: `Timeout ends: ${new Date(Date.now() + durationMs).toLocaleString('en-IN')}` })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Log to mod-logs channel
      await logModAction(
        interaction.guild,
        'Timeout',
        user,
        interaction.user,
        reason,
        [
          { name: 'Duration', value: durationText, inline: true },
          { name: 'Ends At', value: `<t:${Math.floor((Date.now() + durationMs) / 1000)}:R>`, inline: true }
        ]
      );
    } catch (error) {
      console.error('Timeout error:', error);
      await interaction.reply({ content: `❌ **Timeout fail!** ${error.message}`, ephemeral: true });
    }
  },
};
