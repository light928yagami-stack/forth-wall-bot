const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config/config');
const db = require('../../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup_welcome')
    .setDescription('🌸 Auto-set welcome messages in a welcome channel')
    .addChannelOption(option =>
      option.setName('channel')
        .setDescription('Channel for welcome messages (default: auto-detect)')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option.setName('reset')
        .setDescription('♻️ Delete old welcome channel and create a new one? (Needs Manage Channels)')
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const shouldReset = interaction.options.getBoolean('reset');

    // Use specified channel or auto-find
    let welcomeChannel = interaction.options.getChannel('channel');
    
    // ♻️ RESET MODE: Delete old channel, create new one
    if (shouldReset) {
      // First find the current welcome channel
      const settings = db.getSettings(guild.id);
      let oldChannel = null;
      if (settings.welcome_channel) {
        oldChannel = await guild.channels.fetch(settings.welcome_channel).catch(() => null);
      }
      
      if (!oldChannel) {
        // Try to find by name
        oldChannel = guild.channels.cache.find(c =>
          c.name.includes('welcome') || c.name.includes('🌸')
        );
      }
      
      if (!oldChannel) {
        // No old channel, just create a new one
        welcomeChannel = await guild.channels.create({
          name: 'welcome',
          type: 0, // GuildText
          topic: '🌸 New members welcome!',
          reason: 'Welcome channel reset by admin',
        });
      } else {
        // Save old channel properties
        const oldName = oldChannel.name;
        const oldTopic = oldChannel.topic || '🌸 New members welcome!';
        const oldPosition = oldChannel.position;
        const oldParent = oldChannel.parentId;
        const oldPerms = oldChannel.permissionOverwrites.cache.map(p => ({
          id: p.id,
          type: p.type,
          allow: p.allow.bitfield.toString(),
          deny: p.deny.bitfield.toString(),
        }));
        
        await interaction.editReply('♻️ **Deleting old channel...**');
        
        // Delete old channel
        await oldChannel.delete('Welcome channel reset by admin');
        
        // Create new channel with same properties
        welcomeChannel = await guild.channels.create({
          name: oldName,
          type: 0, // GuildText
          topic: oldTopic,
          position: oldPosition,
          parent: oldParent,
          reason: 'Welcome channel recreated by admin',
        });
        
        // Restore permission overwrites
        for (const perm of oldPerms) {
          try {
            await welcomeChannel.permissionOverwrites.create(perm.id, {
              allow: BigInt(perm.allow),
              deny: BigInt(perm.deny),
              type: Number(perm.type),
            });
          } catch { /* skip invalid perms */ }
        }
      }
    } else if (!welcomeChannel) {
      welcomeChannel = guild.channels.cache.find(c =>
        c.name.includes('welcome') || c.name.includes('🌸')
      );
    }

    if (!welcomeChannel) {
      return interaction.editReply('❌ **Welcome channel not found!** Create a channel named "welcome" or specify one (`/setup_welcome channel:#channel`).');
    }

    // Find relevant channels dynamically for the quick start guide
    const rulesChannel = guild.channels.cache.find(c => c.name.includes('rules'));
    const verifyChannel = guild.channels.cache.find(c => c.name.includes('verify'));
    const rolesChannel = guild.channels.cache.find(c => c.name.includes('self') || c.name.includes('role'));
    const generalChannel = guild.channels.cache.find(c => c.name.includes('general') || c.name.includes('chat'));

    // Build the professional welcome message
    let quickStartParts = [];
    if (rulesChannel) quickStartParts.push(`📜 Read Rules: <#${rulesChannel.id}> — to avoid getting banned.`);
    if (verifyChannel) quickStartParts.push(`✅ Verify Yourself: <#${verifyChannel.id}> — to unlock the rest of the server.`);
    if (rolesChannel) quickStartParts.push(`🎭 Get Roles: <#${rolesChannel.id}> — Pick your games!`);
    if (generalChannel) quickStartParts.push(`💬 Start Chatting: <#${generalChannel.id}> — Say hi to everyone!`);

    const welcomeMsg = `▎ Welcome to {server}'s Community! 🚀
▎
▎ Hello {user}, we are thrilled to have you here! You've just entered the ultimate gaming hub. 🎮
▎
▎ Quick Start Guide:
${quickStartParts.map(p => `▎ ${p}`).join('\n')}
▎
▎ Enjoy your stay and let's game on! 🔥`;

    // Save to database — ONLY welcome settings
    db.updateSetting(guild.id, 'welcome_channel', welcomeChannel.id);
    db.updateSetting(guild.id, 'welcome_message', welcomeMsg);
    db.updateSetting(guild.id, 'welcome_enabled', 1);

    // Send test welcome
    try {
      const testEmbed = new EmbedBuilder()
        .setTitle(`🌸 Welcome to ${guild.name}'s Community! 🚀`)
        .setDescription([
          `Hello <@${interaction.user.id}>, we are thrilled to have you here! You've just entered the ultimate gaming hub. 🎮`,
          '',
          '**Quick Start Guide:**',
          quickStartParts.length > 0 ? quickStartParts.join('\n') : 'Explore the channels and enjoy your stay!',
          '',
          'Enjoy your stay and let\'s game on! 🔥'
        ].join('\n'))
        .setColor(config.embedColor)
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true, size: 256 }))
        .addFields(
          { name: '📝 Member Count', value: `${guild.memberCount}`, inline: true },
          { name: '📅 Account Created', value: `<t:${Math.floor(interaction.user.createdTimestamp / 1000)}:R>`, inline: true },
          { name: '🎮 Let\'s Play', value: 'Use `/help` to see all commands!', inline: true }
        )
        .setImage('https://media1.tenor.com/m/rhQmMV4-tJQAAAAC/welcome-to-the-server-welcome.gif')
        .setFooter({ text: `ID: ${interaction.user.id} • Welcome to the family!` })
        .setTimestamp();

      await welcomeChannel.send({ content: `✅ **Welcome configured!** (Test preview)`, embeds: [testEmbed] });
    } catch (e) {
      console.error('Test welcome message failed:', e.message);
    }

    const embed = new EmbedBuilder()
      .setTitle('🌸 Welcome System Activated!')
      .setDescription(`✅ Welcome messages will now be sent to ${welcomeChannel}!`)
      .setColor(config.successColor)
      .addFields(
        { name: '📢 Channel', value: `${welcomeChannel}`, inline: true },
        { name: '👋 Welcome', value: '✅ Enabled', inline: true },
        { name: '🚶 Goodbye', value: '❌ Not Configured (use /setup_goodbye)', inline: true },
        { name: '🎯 Quick Start', value: quickStartParts.length > 0 ? `${quickStartParts.length} channels linked` : 'No extra channels found', inline: true },
      )
      .setFooter({ text: 'Use /setup_goodbye for goodbye messages — can be in a different channel!' })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};
