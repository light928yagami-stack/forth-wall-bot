const reactionRoles = require('../utils/reactionRoles');
const db = require('../utils/database');

module.exports = {
  name: 'messageReactionAdd',
  async execute(reaction, user, client) {
    // Ignore bot's own reactions
    if (user.bot) return;

    // If reaction is uncached (partial), fetch the full message
    if (reaction.partial) {
      try {
        await reaction.fetch();
      } catch (err) {
        console.error('Failed to fetch partial reaction:', err.message);
        return;
      }
    }

    const guild = reaction.message.guild;
    if (!guild) return; // DM reaction, ignore

    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member) return;

    // Check if this message has any reaction role mappings
    const emoji = reaction.emoji.name; // Custom emojis need emoji.id handling, but simple unicode emojis use .name
    // For custom emojis, use the identifier format
    const emojiId = reaction.emoji.id ? `<:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;

    // Try matching with both forms
    let roleInfo = reactionRoles.findReactionRole(guild.id, reaction.message.id, emoji);
    if (!roleInfo && reaction.emoji.id) {
      // Also try with the custom emoji format
      roleInfo = reactionRoles.findReactionRole(guild.id, reaction.message.id, emojiId);
    }

    if (!roleInfo) return; // Not a reaction role message

    // Found a reaction role! Assign the role
    const role = await guild.roles.fetch(roleInfo.role_id).catch(() => null);
    if (!role) {
      console.log(`⚠️ Reaction role ${roleInfo.role_id} not found in ${guild.name}`);
      return;
    }

    // Don't assign if user already has the role
    if (member.roles.cache.has(role.id)) return;

    try {
      await member.roles.add(role);
      
      // ✅ Also mark user as verified (first-time or re-verify)
      db.markUserVerified(guild.id, user.id);

      console.log(`✅ Reaction role: ${role.name} given to ${user.tag} in ${guild.name}`);
    } catch (error) {
      console.error(`❌ Failed to assign reaction role to ${user.tag}:`, error.message);
    }
  },
};
