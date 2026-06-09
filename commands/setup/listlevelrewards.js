const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('level_rewards')
    .setDescription('📋 Show all level reward roles'),

  async execute(interaction) {
    const rewards = db.getLevelRewards(interaction.guild.id);

    if (!rewards.length) {
      const embed = new EmbedBuilder()
        .setTitle('📋 Level Rewards')
        .setDescription('No level rewards configured yet.\nUse `/set_level_reward <level> <role>` to add one!')
        .setColor(config.embedColor)
        .setTimestamp();
      return interaction.reply({ embeds: [embed] });
    }

    const rewardList = await Promise.all(rewards.map(async (r, i) => {
      const role = await interaction.guild.roles.fetch(r.roleId).catch(() => null);
      const roleName = role ? role.name : 'Deleted Role';
      return `**${i + 1}.** Level **${r.level}** → 🎭 ${roleName}`;
    }));

    const embed = new EmbedBuilder()
      .setTitle('📋 Level Rewards')
      .setDescription(rewardList.join('\n'))
      .setColor(config.embedColor)
      .setFooter({ text: `Total: ${rewards.length} rewards` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};
