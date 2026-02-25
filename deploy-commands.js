const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const CLIENT_ID = "1474359088443035724"; // Your Application ID
const GUILD_ID = "1343354439121113110"; // Your Server ID
const TOKEN = process.env.DISCORD_BOT_TOKEN;

// =============================
// ALL SLASH COMMANDS
// =============================

const commands = [

  // ===== BASIC =====
  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show bot commands"),

  new SlashCommandBuilder()
    .setName("invite")
    .setDescription("Get bot invite link"),

  new SlashCommandBuilder()
    .setName("invites")
    .setDescription("Check server invites"),

  // ===== MODERATION =====
  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Warn a user")
    .addUserOption(o => o.setName("user").setDescription("User to warn").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason")),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kick a user")
    .addUserOption(o => o.setName("user").setDescription("User to kick").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason")),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Ban a user")
    .addUserOption(o => o.setName("user").setDescription("User to ban").setRequired(true))
    .addStringOption(o => o.setName("reason").setDescription("Reason")),

  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Set slowmode")
    .addIntegerOption(o => o.setName("seconds").setDescription("Seconds").setRequired(true)),

  // ===== PREMIUM =====
  new SlashCommandBuilder()
    .setName("order")
    .setDescription("Create a premium order")
    .addStringOption(o => o.setName("id").setDescription("Order ID").setRequired(true))
    .addStringOption(o => o.setName("customer").setDescription("Customer").setRequired(true))
    .addStringOption(o => o.setName("text").setDescription("Details").setRequired(true)),

  new SlashCommandBuilder()
    .setName("order-complete")
    .setDescription("Complete an order")
    .addStringOption(o => o.setName("id").setDescription("Order ID").setRequired(true)),

  new SlashCommandBuilder()
    .setName("pending-logs")
    .setDescription("Set pending log channel")
    .addChannelOption(o => o.setName("channel").setDescription("Channel").setRequired(true)),

  new SlashCommandBuilder()
    .setName("completed-logs")
    .setDescription("Set completed log channel")
    .addChannelOption(o => o.setName("channel").setDescription("Channel").setRequired(true)),

  new SlashCommandBuilder()
    .setName("censor")
    .setDescription("Setup censored word")
    .addStringOption(o => o.setName("word").setDescription("Word").setRequired(true)),

  new SlashCommandBuilder()
    .setName("ghost")
    .setDescription("Ghost ping (Premium)")
    .addIntegerOption(o => 
      o.setName("amount")
        .setDescription("Amount")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(20)
    )
    .addRoleOption(o => o.setName("role").setDescription("Role")),

  // ===== OWNER =====
  new SlashCommandBuilder()
    .setName("auth")
    .setDescription("Authorize user (Owner)")
    .addUserOption(o => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption(o => o.setName("time").setDescription("Time (e.g. 1h, 1d)")),

  new SlashCommandBuilder()
    .setName("premium")
    .setDescription("Grant premium (Owner)")
    .addUserOption(o => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption(o => o.setName("time").setDescription("Time").setRequired(true)),

  new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remove access (Owner)")
    .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)),

  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Set status (Owner)")
    .addStringOption(o =>
      o.setName("type")
        .setDescription("Status Type")
        .setRequired(true)
        .addChoices(
          { name: "Online", value: "online" },
          { name: "Idle", value: "idle" },
          { name: "DND", value: "dnd" },
          { name: "Playing", value: "playing" },
          { name: "Watching", value: "watching" },
          { name: "Listening", value: "listening" }
        )
    )
    .addStringOption(o => o.setName("text").setDescription("Text").setRequired(true)),

  new SlashCommandBuilder()
    .setName("hierarchy")
    .setDescription("Show permission hierarchy (Owner)"),

  new SlashCommandBuilder()
    .setName("owner-list")
    .setDescription("List authorized owners (Owner)"),

  new SlashCommandBuilder()
    .setName("premium-list")
    .setDescription("List premium users (Owner)"),

  new SlashCommandBuilder()
    .setName("dm")
    .setDescription("DM a user (Owner)")
    .addUserOption(o => o.setName("user").setDescription("User").setRequired(true))
    .addStringOption(o => o.setName("message").setDescription("Message").setRequired(true)),

  new SlashCommandBuilder()
    .setName("dm-all")
    .setDescription("DM all members (Owner)")
    .addStringOption(o => o.setName("message").setDescription("Message").setRequired(true)),

].map(command => command.toJSON());

// =============================
// REGISTER COMMANDS
// =============================

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
  try {
    console.log("Clearing old commands...");
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: [] }
    );

    console.log("Registering commands...");
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );

    console.log("✅ Registered all slash commands successfully.");
  } catch (error) {
    console.error(error);
  }
})();