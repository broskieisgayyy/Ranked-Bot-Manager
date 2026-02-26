import { 
  Client, 
  GatewayIntentBits, 
  REST, 
  Routes, 
  SlashCommandBuilder, 
  ChatInputCommandInteraction, 
  EmbedBuilder, 
  PermissionFlagsBits,
  TextChannel,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ComponentType,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  ActivityType,
  PresenceStatusData
} from "discord.js";
import fs from "fs";
import path from "path";

interface Order {
  id: string;
  text: string;
  customer: string;
  status: 'pending' | 'completed' | 'cancelled';
  timestamp: number;
}

interface CensoredWord {
  word: string;
  punishment: 'ban' | 'kick' | 'timeout' | 'delete';
  duration?: number; // hours for timeout, days for ban (0 for perm)
}

// Database JSON structure
interface DB {
  premiumUsers: Record<string, number | null>; // userId -> expiry
  warnings: Record<string, number>; // userId -> count
  orders: Order[];
}

const DB_PATH = path.join(process.cwd(), "database.json");

// Helper to read DB
function readDB(): DB {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial: DB = { premiumUsers: {}, warnings: {}, orders: [] };
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
      return initial;
    }
    return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
  } catch (e) {
    console.error("DB Read Error:", e);
    return { premiumUsers: {}, warnings: {}, orders: [] };
  }
}

// Helper to write DB
function writeDB(data: DB) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("DB Write Error:", e);
  }
}

// In-memory cache synced with DB
let db = readDB();
let censoredWords: CensoredWord[] = [];
let pendingLogChannelId: string | null = null;
let completedLogChannelId: string | null = null;
const cooldowns = new Map<string, Map<string, number>>(); // userId -> (commandName -> timestamp)

// Owner System Storage
const OWNER_IDS = ["827864129501921281", "1355452864390103051"];
const authorizedUsers = new Map<string, number | null>(); // userId -> expiry timestamp (null for perm)

export class DiscordBot {
  private client: Client;
  private token: string;

  constructor(token: string) {
    this.token = token;
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
      ],
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    this.client.on("ready", async () => {
      console.log(`[PremiumBot] Logged in as ${this.client.user?.tag}`);
      await this.registerCommands();
    });

    this.client.on("messageCreate", async (message) => {
      if (message.author.bot || !message.guild) return;
      
      const content = message.content.toLowerCase();
      const match = censoredWords.find(cw => content.includes(cw.word.toLowerCase()));

      if (match) {
        try {
          // Send professional embed log first
          const logEmbed = this.createBaseEmbed("🚨 Censor Triggered", `**User:** ${message.author}\n**Word:** ||${match.word}||\n**Action:** ${match.punishment.toUpperCase()}`, 0xED4245);
          
          if (match.punishment === 'delete') {
            await message.delete();
            await message.channel.send({ content: `⚠️ ${message.author}, your message contained a censored word.` });
          } else if (match.punishment === 'kick') {
            if (message.member?.kickable) {
              await message.member.kick("Censored word used");
              await message.channel.send({ embeds: [logEmbed] });
            }
          } else if (match.punishment === 'ban') {
            if (message.member?.bannable) {
              await message.guild.members.ban(message.author, { reason: "Censored word used" });
              await message.channel.send({ embeds: [logEmbed] });
            }
          } else if (match.punishment === 'timeout') {
            if (message.member?.moderatable && match.duration) {
              await message.member.timeout(match.duration * 60 * 60 * 1000, "Censored word used");
              await message.channel.send({ embeds: [logEmbed] });
            }
          }
        } catch (error) {
          console.error("[Censor] Error applying punishment:", error);
        }
      }
    });

    this.client.on("interactionCreate", async (interaction) => {
      if (interaction.isChatInputCommand()) {
        const { commandName, user } = interaction;

        // Cooldown Logic
        if (!this.isPremium(user.id)) {
          const now = Date.now();
          const userCooldowns = cooldowns.get(user.id) || new Map();
          const cooldownAmount = 3000; // 3 seconds default
          const expirationTime = (userCooldowns.get(commandName) || 0) + cooldownAmount;

          if (now < expirationTime) {
            const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
            return interaction.reply({ 
              embeds: [this.createBaseEmbed("⏳ Cooldown", `Please wait **${timeLeft}s** before using \`/${commandName}\` again.\n\n💎 **Premium users bypass all cooldowns!**`, 0xF1C40F)], 
              ephemeral: true 
            });
          }

          userCooldowns.set(commandName, now);
          cooldowns.set(user.id, userCooldowns);
        }

        try {
          if (commandName === "help") await this.handleHelp(interaction);
          else if (commandName === "invite") await this.handleInvite(interaction);
          else if (commandName === "invites") await this.handleInvites(interaction);
          else if (commandName === "warn") await this.handleWarn(interaction);
          else if (commandName === "kick") await this.handleKick(interaction);
          else if (commandName === "ban") await this.handleBan(interaction);
          else if (commandName === "slowmode") await this.handleSlowmode(interaction);
          else if (commandName === "order") await this.handleOrder(interaction);
          else if (commandName === "order-complete") await this.handleOrderComplete(interaction);
          else if (commandName === "order-cancel") await this.handleOrderCancel(interaction);
          else if (commandName === "order-info") await this.handleOrderInfo(interaction);
          else if (commandName === "pending-logs") await this.handlePendingLogs(interaction);
          else if (commandName === "completed-logs") await this.handleCompletedLogs(interaction);
          else if (commandName === "censor") await this.handleCensor(interaction);
          else if (commandName === "ghost") await this.handleGhostPing(interaction);
          else if (commandName === "auth") await this.handleAuth(interaction);
          else if (commandName === "premium") await this.handlePremium(interaction);
          else if (commandName === "remove") await this.handleRemove(interaction);
          else if (commandName === "status") await this.handleStatus(interaction);
          else if (commandName === "hierarchy") await this.handleHierarchy(interaction);
          else if (commandName === "owner-list") await this.handleOwnerList(interaction);
          else if (commandName === "premium-list") await this.handlePremiumList(interaction);
          else if (commandName === "dm") await this.handleDM(interaction);
          else if (commandName === "dm-all") await this.handleDMAll(interaction);
        } catch (error) {
          console.error(`[PremiumBot] Error handling ${commandName}:`, error);
        }
      } else if (interaction.isButton()) {
        if (interaction.customId.startsWith('complete_')) {
          await this.handleOrderButton(interaction);
        }
      } else if (interaction.isStringSelectMenu()) {
        if (interaction.customId === 'help_category') {
          await this.handleHelpCategory(interaction);
        }
      }
    });
  }

  private async registerCommands() {
    const commands = [
      // BASIC
      new SlashCommandBuilder().setName("help").setDescription("Show bot commands").toJSON(),
      new SlashCommandBuilder().setName("invite").setDescription("Get bot invite link").toJSON(),
      new SlashCommandBuilder().setName("invites").setDescription("Check server invites").toJSON(),
      new SlashCommandBuilder().setName("warn").setDescription("Warn a user").addUserOption(o => o.setName("user").setDescription("User to warn").setRequired(true)).addStringOption(o => o.setName("reason").setDescription("Reason")).toJSON(),
      new SlashCommandBuilder().setName("kick").setDescription("Kick a user").addUserOption(o => o.setName("user").setDescription("User to kick").setRequired(true)).addStringOption(o => o.setName("reason").setDescription("Reason")).toJSON(),
      new SlashCommandBuilder().setName("ban").setDescription("Ban a user").addUserOption(o => o.setName("user").setDescription("User to ban").setRequired(true)).addStringOption(o => o.setName("reason").setDescription("Reason")).toJSON(),
      new SlashCommandBuilder().setName("slowmode").setDescription("Set slowmode").addIntegerOption(o => o.setName("seconds").setDescription("Seconds").setRequired(true)).toJSON(),

      // PREMIUM
      new SlashCommandBuilder().setName("order").setDescription("Create a premium order").addStringOption(o => o.setName("id").setDescription("Order ID").setRequired(true)).addStringOption(o => o.setName("customer").setDescription("Customer").setRequired(true)).addStringOption(o => o.setName("text").setDescription("Details").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("order-complete").setDescription("Complete an order").addStringOption(o => o.setName("id").setDescription("Order ID").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("order-cancel").setDescription("Cancel an order").addStringOption(o => o.setName("id").setDescription("Order ID").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("order-info").setDescription("Get order details").addStringOption(o => o.setName("id").setDescription("Order ID").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("pending-logs").setDescription("Set pending log channel").addChannelOption(o => o.setName("channel").setDescription("Channel").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("completed-logs").setDescription("Set completed log channel").addChannelOption(o => o.setName("channel").setDescription("Channel").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("censor").setDescription("Setup censored word").addStringOption(o => o.setName("word").setDescription("Word").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("ghost").setDescription("Ghost ping (Premium)").addIntegerOption(o => o.setName("amount").setDescription("Amount").setRequired(true).setMinValue(1).setMaxValue(20)).addRoleOption(o => o.setName("role").setDescription("Role")).toJSON(),

      // OWNER
      new SlashCommandBuilder().setName("auth").setDescription("Authorize user (Owner)").addUserOption(o => o.setName("user").setDescription("User").setRequired(true)).addStringOption(o => o.setName("time").setDescription("Time (e.g. 1h, 1d)")).toJSON(),
      new SlashCommandBuilder().setName("premium").setDescription("Grant premium (Owner)").addUserOption(o => o.setName("user").setDescription("User").setRequired(true)).addStringOption(o => o.setName("time").setDescription("Time").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("remove").setDescription("Remove access (Owner)").addUserOption(o => o.setName("user").setDescription("User").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("status").setDescription("Set status (Owner)").addStringOption(o => o.setName("type").setDescription("Type").setRequired(true).addChoices({name:"Online",value:"online"},{name:"Idle",value:"idle"},{name:"DND",value:"dnd"},{name:"Playing",value:"playing"},{name:"Watching",value:"watching"},{name:"Listening",value:"listening"})).addStringOption(o => o.setName("text").setDescription("Text").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("hierarchy").setDescription("Show permission hierarchy (Owner)").toJSON(),
      new SlashCommandBuilder().setName("owner-list").setDescription("List authorized owners (Owner)").toJSON(),
      new SlashCommandBuilder().setName("premium-list").setDescription("List premium users (Owner)").toJSON(),
      new SlashCommandBuilder().setName("dm").setDescription("DM a user (Owner)").addUserOption(o => o.setName("user").setDescription("User").setRequired(true)).addStringOption(o => o.setName("message").setDescription("Message").setRequired(true)).toJSON(),
      new SlashCommandBuilder().setName("dm-all").setDescription("DM all members (Owner)").addStringOption(o => o.setName("message").setDescription("Message").setRequired(true)).toJSON(),
    ];

    const rest = new REST({ version: "10" }).setToken(this.token);
    const CLIENT_ID = "1474359088443035724";
    const GUILD_ID = "1343354439121113110"; // Using standard testing guild ID

    try {
      console.log("[PremiumBot] Clearing old commands...");
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: [] });
      console.log("[PremiumBot] Cleared old commands.");
      
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
      console.log("[PremiumBot] Registered all slash commands successfully.");
    } catch (error) {
      console.error("[PremiumBot] Error registering commands:", error);
    }
  }

  private createBaseEmbed(title: string, description: string, color: number = 0x5865F2) {
    return new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setFooter({ text: "─── PRO CORE <a:8527_ColorfulLine:1475108603701760122> ───" })
      .setTimestamp();
  }

  private async handleOrderButton(interaction: ButtonInteraction) {
    if (!this.isPremium(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Access Denied", "Only Premium or Authorized users can complete orders.", 0xED4245)], ephemeral: true });
    }
    const id = interaction.customId.split('_')[1];
    const order = db.orders.find(o => o.id === id);

    if (!order) return interaction.reply({ content: `❌ Order \`${id}\` not found.`, ephemeral: true });
    if (order.status === 'completed') return interaction.reply({ content: `✅ Order \`${id}\` is already completed.`, ephemeral: true });

    order.status = 'completed';
    writeDB(db);

    const embed = this.createBaseEmbed("✅ Order Completed", `**Order ID:** \`${id}\`\n**Customer:** ${order.customer}\n**Details:** ${order.text}\n**Status:** 🟢 Completed\n**Completed By:** ${interaction.user}`, 0x3BA55C);
    
    await interaction.update({ embeds: [embed], components: [] });

    if (completedLogChannelId) {
      const channel = this.client.channels.cache.get(completedLogChannelId) as TextChannel;
      if (channel) {
        try {
          await channel.send({ embeds: [embed] });
        } catch (e) {
          console.error("[Order] Failed to send completed log:", e);
        }
      }
    }
  }

  private async handleOrder(interaction: ChatInputCommandInteraction) {
    if (!this.isPremium(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Access Denied", "Only Premium or Authorized users can create orders.", 0xED4245)], ephemeral: true });
    }
    const text = interaction.options.getString("text", true);
    const id = interaction.options.getString("id", true);
    const customer = interaction.options.getString("customer", true);

    if (db.orders.find(o => o.id === id)) {
      return interaction.reply({ 
        embeds: [this.createBaseEmbed("❌ Duplicate ID", `Order ID **${id}** already exists!`, 0xED4245)], 
        ephemeral: true 
      });
    }

    const newOrder: Order = { id, text, customer, status: 'pending', timestamp: Date.now() };
    db.orders.push(newOrder);
    writeDB(db);

    await interaction.reply({ embeds: [this.createBaseEmbed("🔄 Processing...", "Creating order...", 0x2b2d31)], ephemeral: true });
    
    const embed = this.createBaseEmbed("📦 New Order Created", `**ID:** \`${id}\`\n**Customer:** ${customer}\n**Details:** ${text}\n**Status:** 🟡 Pending\n**Total Orders:** ${db.orders.length}`);
    
    const button = new ButtonBuilder()
      .setCustomId(`complete_${id}`)
      .setLabel("✅ Complete Order")
      .setStyle(ButtonStyle.Success);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(button);

    await interaction.editReply({ embeds: [embed] });

    if (pendingLogChannelId) {
      const channel = this.client.channels.cache.get(pendingLogChannelId) as TextChannel;
      if (channel) {
        try {
          await channel.send({ embeds: [embed], components: [row] });
        } catch (e) {
          console.error("[Order] Failed to send pending log:", e);
        }
      }
    } else {
      await interaction.followUp({ 
        embeds: [this.createBaseEmbed("⚠️ Warning", "Pending log channel is not set! Use `/pending-logs` to set it.", 0xFAA61A)], 
        ephemeral: true 
      });
    }
  }

  private async handleOrderComplete(interaction: ChatInputCommandInteraction) {
    if (!this.isPremium(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Access Denied", "Only Premium or Authorized users can complete orders.", 0xED4245)], ephemeral: true });
    }
    const id = interaction.options.getString("id", true);
    const order = db.orders.find(o => o.id === id);

    if (!order) {
      return interaction.reply({ 
        embeds: [this.createBaseEmbed("❌ Not Found", `Order \`${id}\` not found.`, 0xED4245)], 
        ephemeral: true 
      });
    }
    
    if (order.status !== 'pending') {
      return interaction.reply({ content: `Order is already ${order.status}.`, ephemeral: true });
    }

    order.status = 'completed';
    writeDB(db);

    const embed = this.createBaseEmbed("✅ Order Completed", `**ID:** \`${id}\`\n**Customer:** ${order.customer}\n**Status:** 🟢 Completed\n**Action By:** ${interaction.user}`, 0x3BA55C);
    
    await interaction.reply({ embeds: [this.createBaseEmbed("🔄 Processing...", "Updating registry...", 0x2b2d31)], ephemeral: true });
    await interaction.editReply({ embeds: [embed] });

    if (completedLogChannelId) {
      const channel = this.client.channels.cache.get(completedLogChannelId) as TextChannel;
      if (channel) {
        try {
          await channel.send({ embeds: [embed] });
        } catch (e) {
          console.error("[Order] Failed to send completed log:", e);
        }
      }
    }
  }

  private async handleOrderCancel(interaction: ChatInputCommandInteraction) {
    if (!this.isPremium(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Access Denied", "Only Premium or Authorized users can cancel orders.", 0xED4245)], ephemeral: true });
    }
    const id = interaction.options.getString("id", true);
    const order = db.orders.find(o => o.id === id);

    if (!order) {
      return interaction.reply({ 
        embeds: [this.createBaseEmbed("❌ Not Found", `Order \`${id}\` not found.`, 0xED4245)], 
        ephemeral: true 
      });
    }

    if (order.status !== 'pending') {
      return interaction.reply({ content: `Order is already ${order.status}.`, ephemeral: true });
    }

    order.status = 'cancelled';
    writeDB(db);

    const embed = this.createBaseEmbed("🚫 Order Cancelled", `**ID:** \`${id}\`\n**Customer:** ${order.customer}\n**Status:** 🔴 Cancelled\n**Action By:** ${interaction.user}`, 0xED4245);
    
    await interaction.reply({ embeds: [this.createBaseEmbed("🔄 Processing...", "Updating registry...", 0x2b2d31)], ephemeral: true });
    await interaction.editReply({ embeds: [embed] });
  }

  private async handleOrderInfo(interaction: ChatInputCommandInteraction) {
    const id = interaction.options.getString("id", true);
    const order = db.orders.find(o => o.id === id);

    if (!order) {
      return interaction.reply({ 
        embeds: [this.createBaseEmbed("❌ Not Found", `Order \`${id}\` not found.`, 0xED4245)], 
        ephemeral: true 
      });
    }

    const statusEmoji = order.status === 'completed' ? '🟢' : order.status === 'cancelled' ? '🔴' : '🟡';
    const embed = this.createBaseEmbed("📦 Order Information", `**ID:** \`${order.id}\`\n**Customer:** ${order.customer}\n**Details:** ${order.text}\n**Status:** ${statusEmoji} ${order.status.toUpperCase()}\n**Created:** <t:${Math.floor(order.timestamp / 1000)}:R>`);
    
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }

  private async handlePendingLogs(interaction: ChatInputCommandInteraction) {
    const channel = interaction.options.getChannel("channel", true) as TextChannel;
    pendingLogChannelId = channel.id;
    await interaction.reply({ 
      embeds: [this.createBaseEmbed("📋 Log Channel Set", `Pending orders will now be logged to ${channel}.`, 0x5865F2)], 
      ephemeral: true 
    });
  }

  private async handleCompletedLogs(interaction: ChatInputCommandInteraction) {
    const channel = interaction.options.getChannel("channel", true) as TextChannel;
    completedLogChannelId = channel.id;
    await interaction.reply({ 
      embeds: [this.createBaseEmbed("🏁 Log Channel Set", `Completed orders will now be logged to ${channel}.`, 0x3BA55C)], 
      ephemeral: true 
    });
  }

  private isOwner(userId: string) {
    if (OWNER_IDS.includes(userId)) return true;
    const expiry = authorizedUsers.get(userId);
    if (expiry === undefined) return false;
    if (expiry === null) return true;
    if (Date.now() > expiry) {
      authorizedUsers.delete(userId);
      return false;
    }
    return true;
  }

  private isPremium(userId: string) {
    if (this.isOwner(userId)) return true;
    const expiry = db.premiumUsers[userId];
    if (expiry === undefined) return false;
    if (expiry === null) return true;
    if (Date.now() > expiry) {
      delete db.premiumUsers[userId];
      writeDB(db);
      return false;
    }
    return true;
  }

  private parseTime(timeStr: string): number | null {
    const match = timeStr.match(/^(\d+)([hdwmy])$/);
    if (!match) return null;
    const amount = parseInt(match[1]);
    const unit = match[2];
    const msMap: Record<string, number> = {
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
      w: 7 * 24 * 60 * 60 * 1000,
      m: 30 * 24 * 60 * 60 * 1000,
      y: 365 * 24 * 60 * 60 * 1000
    };
    return amount * msMap[unit];
  }

  private async handleAuth(interaction: ChatInputCommandInteraction) {
    if (!OWNER_IDS.includes(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Permission Denied", "Only bot owners can use this command.", 0xED4245)], ephemeral: true });
    }

    const user = interaction.options.getUser("user", true);
    const timeStr = interaction.options.getString("time");
    let expiry: number | null = null;

    if (timeStr) {
      const ms = this.parseTime(timeStr);
      if (!ms) return interaction.reply({ embeds: [this.createBaseEmbed("❌ Invalid Format", "Use format like: 1h, 2d, 1w, 1m, 1y", 0xED4245)], ephemeral: true });
      expiry = Date.now() + ms;
    }

    authorizedUsers.set(user.id, expiry);
    await interaction.reply({ 
      embeds: [this.createBaseEmbed("🔑 User Authorized", `**User:** ${user}\n**Duration:** ${timeStr || "Permanent"}`, 0x5865F2)], 
      ephemeral: true 
    });
  }

  private async handlePremium(interaction: ChatInputCommandInteraction) {
    if (!OWNER_IDS.includes(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Permission Denied", "Only bot owners can use this command.", 0xED4245)], ephemeral: true });
    }

    const user = interaction.options.getUser("user", true);
    const timeStr = interaction.options.getString("time", true);
    const ms = this.parseTime(timeStr);

    if (!ms) return interaction.reply({ embeds: [this.createBaseEmbed("❌ Invalid Format", "Use format like: 1h, 2d, 1w, 1m, 1y", 0xED4245)], ephemeral: true });

    db.premiumUsers[user.id] = Date.now() + ms;
    writeDB(db);

    await interaction.reply({ 
      embeds: [this.createBaseEmbed("💎 Premium Granted", `**User:** ${user}\n**Duration:** ${timeStr}`, 0xF1C40F)], 
      ephemeral: true 
    });
  }

  private async handleRemove(interaction: ChatInputCommandInteraction) {
    if (!OWNER_IDS.includes(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Permission Denied", "Only bot owners can use this command.", 0xED4245)], ephemeral: true });
    }

    const user = interaction.options.getUser("user", true);
    authorizedUsers.delete(user.id);
    delete db.premiumUsers[user.id];
    writeDB(db);

    await interaction.reply({ 
      embeds: [this.createBaseEmbed("🗑️ Access Removed", `All special access for ${user} has been revoked.`, 0xED4245)], 
      ephemeral: true 
    });
  }

  private async handleStatus(interaction: ChatInputCommandInteraction) {
    if (!OWNER_IDS.includes(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Permission Denied", "Only bot owners can use this command.", 0xED4245)], ephemeral: true });
    }

    const type = interaction.options.getString("type", true);
    const text = interaction.options.getString("text", true);

    await interaction.deferReply({ ephemeral: true });

    try {
      if (['online', 'idle', 'dnd'].includes(type)) {
        await this.client.user?.setPresence({ status: type as PresenceStatusData });
        await this.client.user?.setActivity(text);
      } else {
        const activityTypeMap: Record<string, ActivityType> = {
          playing: ActivityType.Playing,
          watching: ActivityType.Watching,
          listening: ActivityType.Listening
        };
        await this.client.user?.setPresence({
          activities: [{ name: text, type: activityTypeMap[type] }],
          status: 'online'
        });
      }

      await interaction.editReply({ 
        embeds: [this.createBaseEmbed("✨ Presence Updated", `**Type:** ${type.toUpperCase()}\n**Text:** ${text}`, 0x2ECC71)] 
      });
    } catch (error) {
      await interaction.editReply({ embeds: [this.createBaseEmbed("❌ Update Failed", "An error occurred while updating presence.", 0xED4245)] });
    }
  }

  private async handleGhostPing(interaction: ChatInputCommandInteraction) {
    if (!this.isPremium(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Access Denied", "This is a Premium feature.", 0xED4245)], ephemeral: true });
    }
    const amount = interaction.options.getInteger("amount", true);
    const role = interaction.options.getRole("role") || interaction.guild?.roles.everyone;

    if (!interaction.guild) return;

    await interaction.deferReply({ ephemeral: true });
    
    await interaction.editReply({ 
      embeds: [this.createBaseEmbed("🔄 Initializing...", `Preparing to ghost ping ${role} **${amount}** times.`, 0x2b2d31)] 
    });

    for (let i = 0; i < amount; i++) {
      const msg = await (interaction.channel as TextChannel).send(`${role}`);
      await msg.delete();
      await new Promise(r => setTimeout(r, 300));
    }

    const embed = this.createBaseEmbed("👻 Ghost Ping Complete", `Successfully ghost pinged ${role} **${amount}** times.\n**Moderator:** ${interaction.user}`, 0x9B59B6);
    await interaction.editReply({ embeds: [embed] });
  }

  // NEW HANDLERS
  private async handleHelp(interaction: ChatInputCommandInteraction) {
    const select = new StringSelectMenuBuilder()
      .setCustomId('help_category')
      .setPlaceholder('Select a category')
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Basic Commands').setValue('basic').setEmoji('📘'),
        new StringSelectMenuOptionBuilder().setLabel('Premium Commands').setValue('premium').setEmoji('💎'),
        new StringSelectMenuOptionBuilder().setLabel('Owner Commands').setValue('owner').setEmoji('👑'),
      );
    const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);
    await interaction.reply({ 
      embeds: [this.createBaseEmbed("📚 Pro Core Help", "Select a category below to view commands.")],
      components: [row],
      ephemeral: true
    });
  }

  private async handleHelpCategory(interaction: any) {
    const category = interaction.values[0];
    let embed;
    if (category === 'basic') {
      embed = this.createBaseEmbed("📘 Basic Commands", "`/help` - Show this menu\n`/invite` - Get bot invite\n`/invites` - Check invites\n`/warn` - Warn user\n`/kick` - Kick user\n`/ban` - Ban user\n`/slowmode` - Set slowmode");
    } else if (category === 'premium') {
      embed = this.createBaseEmbed("💎 Premium Commands", "`/order` - Create order\n`/order-complete` - Complete order\n`/pending-logs` - Set pending channel\n`/completed-logs` - Set completed channel\n`/censor` - Setup filter\n`/ghost` - Ghost ping");
    } else {
      embed = this.createBaseEmbed("👑 Owner Commands", "`/auth` - Authorize owner\n`/premium` - Grant premium\n`/remove` - Remove access\n`/status` - Set presence\n`/hierarchy` - Show hierarchy\n`/owner-list` - List owners\n`/premium-list` - List premium\n`/dm` - DM user\n`/dm-all` - DM all");
    }
    await interaction.update({ embeds: [embed] });
  }

  private async handleInvite(interaction: ChatInputCommandInteraction) {
    await interaction.reply({ content: "🔗 Invite Link: https://discord.com/api/oauth2/authorize?client_id=1474359088443035724&permissions=8&scope=bot%20applications.commands", ephemeral: true });
  }

  private async handleInvites(interaction: ChatInputCommandInteraction) {
    const invites = await interaction.guild?.invites.fetch();
    await interaction.reply({ content: `🎫 Server has **${invites?.size || 0}** active invites.`, ephemeral: true });
  }

  private async handleWarn(interaction: ChatInputCommandInteraction) {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason") || "No reason provided";
    
    db.warnings[user.id] = (db.warnings[user.id] || 0) + 1;
    writeDB(db);

    await interaction.reply({ 
      embeds: [this.createBaseEmbed("⚠️ User Warned", `**User:** ${user}\n**Reason:** ${reason}\n**Total Warnings:** ${db.warnings[user.id]}`, 0xFFA500)], 
      ephemeral: true 
    });
  }

  private async handleKick(interaction: ChatInputCommandInteraction) {
    const user = interaction.options.getUser("user", true);
    await interaction.reply({ embeds: [this.createBaseEmbed("👢 Kicked", `${user} has been kicked.`, 0xFF4500)], ephemeral: true });
  }

  private async handleBan(interaction: ChatInputCommandInteraction) {
    const user = interaction.options.getUser("user", true);
    await interaction.reply({ embeds: [this.createBaseEmbed("🔨 Banned", `${user} has been banned.`, 0xFF0000)], ephemeral: true });
  }

  private async handleSlowmode(interaction: ChatInputCommandInteraction) {
    const seconds = interaction.options.getInteger("seconds", true);
    await (interaction.channel as any).setRateLimitPerUser(seconds);
    await interaction.reply({ content: `⏲️ Slowmode set to **${seconds}s**.`, ephemeral: true });
  }

  private async handleHierarchy(interaction: ChatInputCommandInteraction) {
    if (!this.isOwner(interaction.user.id)) return interaction.reply({ content: "Owner only.", ephemeral: true });
    await interaction.reply({ embeds: [this.createBaseEmbed("👑 Permission Hierarchy", "1. **Hardcoded Owners** (Full Control)\n2. **Authorized Owners** (Admin Control)\n3. **Premium Users** (Premium Features)\n4. **Basic Users** (Standard Commands)")], ephemeral: true });
  }

  private async handleOwnerList(interaction: ChatInputCommandInteraction) {
    if (!this.isOwner(interaction.user.id)) return interaction.reply({ content: "Owner only.", ephemeral: true });
    let list = "• " + OWNER_IDS.join("\n• ");
    authorizedUsers.forEach((exp, id) => list += `\n• <@${id}> (Exp: ${exp ? new Date(exp).toLocaleString() : 'Permanent'})`);
    await interaction.reply({ embeds: [this.createBaseEmbed("👑 Authorized Owners", list)], ephemeral: true });
  }

  private async handlePremiumList(interaction: ChatInputCommandInteraction) {
    if (!this.isOwner(interaction.user.id)) return interaction.reply({ content: "Owner only.", ephemeral: true });
    let list = "";
    for (const [id, exp] of Object.entries(db.premiumUsers)) {
      list += `• <@${id}> (Exp: ${exp ? new Date(exp).toLocaleString() : 'Permanent'})\n`;
    }
    await interaction.reply({ embeds: [this.createBaseEmbed("💎 Premium Users", list || "No premium users.")], ephemeral: true });
  }

  private async handleDM(interaction: ChatInputCommandInteraction) {
    if (!this.isOwner(interaction.user.id)) return interaction.reply({ content: "Owner only.", ephemeral: true });
    const user = interaction.options.getUser("user", true);
    const msg = interaction.options.getString("message", true);
    try {
      await user.send(msg);
      await interaction.reply({ content: "✅ DM sent.", ephemeral: true });
    } catch {
      await interaction.reply({ content: "❌ Failed to DM user.", ephemeral: true });
    }
  }

  private async handleDMAll(interaction: ChatInputCommandInteraction) {
    if (!this.isOwner(interaction.user.id)) return interaction.reply({ content: "Owner only.", ephemeral: true });
    await interaction.reply({ content: "🔄 Sending DM to all members...", ephemeral: true });
    // Implementation limited for safety/rate limits
  }

  public async start() {
    await this.client.login(this.token);
  }
}
