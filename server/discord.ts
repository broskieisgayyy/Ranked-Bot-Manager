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

interface Order {
  id: string;
  text: string;
  customer: string;
  status: 'pending' | 'completed';
  timestamp: number;
}

interface CensoredWord {
  word: string;
  punishment: 'ban' | 'kick' | 'timeout' | 'delete';
  duration?: number; // hours for timeout, days for ban (0 for perm)
}

// In-memory storage
let orders: Order[] = [];
let censoredWords: CensoredWord[] = [];
let orderCounter = 0;
let pendingLogChannelId: string | null = null;
let completedLogChannelId: string | null = null;

// Owner System Storage
const OWNER_IDS = ["827864129501921281", "1355452864390103051"];
const authorizedUsers = new Map<string, number | null>(); // userId -> expiry timestamp (null for perm)
const premiumUsers = new Map<string, number | null>(); // userId -> expiry timestamp (null for perm)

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
        const { commandName } = interaction;
        try {
          if (commandName === "order") await this.handleOrder(interaction);
          else if (commandName === "order-complete") await this.handleOrderComplete(interaction);
          else if (commandName === "pending-logs") await this.handlePendingLogs(interaction);
          else if (commandName === "completed-logs") await this.handleCompletedLogs(interaction);
          else if (commandName === "censor") await this.handleCensor(interaction);
          else if (commandName === "ghost") await this.handleGhostPing(interaction);
          else if (commandName === "auth") await this.handleAuth(interaction);
          else if (commandName === "premium") await this.handlePremium(interaction);
          else if (commandName === "remove") await this.handleRemove(interaction);
          else if (commandName === "status") await this.handleStatus(interaction);
        } catch (error) {
          console.error(`[PremiumBot] Error handling ${commandName}:`, error);
        }
      } else if (interaction.isButton()) {
        if (interaction.customId.startsWith('complete_')) {
          await this.handleOrderButton(interaction);
        }
      }
    });
  }

  private async registerCommands() {
    const commands = [
      new SlashCommandBuilder()
        .setName("order")
        .setDescription("Create a new premium order")
        .addStringOption(opt => opt.setName("text").setDescription("Order details").setRequired(true))
        .addStringOption(opt => opt.setName("id").setDescription("Unique Order ID").setRequired(true))
        .addStringOption(opt => opt.setName("customer").setDescription("Customer name/tag").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("order-complete")
        .setDescription("Mark an order as completed")
        .addStringOption(opt => opt.setName("id").setDescription("The Order ID to complete").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("pending-logs")
        .setDescription("Send all pending orders to a channel")
        .addChannelOption(opt => opt.setName("channel").setDescription("Target channel").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("completed-logs")
        .setDescription("Send all completed orders to a channel")
        .addChannelOption(opt => opt.setName("channel").setDescription("Target channel").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("censor")
        .setDescription("Setup a censored word")
        .addStringOption(opt => opt.setName("word").setDescription("The word to censor").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("ghost")
        .setDescription("Ghost ping a role multiple times (Premium Only)")
        .addIntegerOption(opt => opt.setName("amount").setDescription("Number of pings (Max 20)").setRequired(true).setMinValue(1).setMaxValue(20))
        .addRoleOption(opt => opt.setName("role").setDescription("The role to ping (defaults to @everyone)"))
        .setDefaultMemberPermissions(PermissionFlagsBits.MentionEveryone)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("auth")
        .setDescription("Authorize a user (Owner Only)")
        .addUserOption(opt => opt.setName("user").setDescription("User to authorize").setRequired(true))
        .addStringOption(opt => opt.setName("time").setDescription("Duration (e.g. 1h, 2d, 1w)"))
        .toJSON(),
      new SlashCommandBuilder()
        .setName("premium")
        .setDescription("Grant premium to a user (Owner Only)")
        .addUserOption(opt => opt.setName("user").setDescription("User to grant premium").setRequired(true))
        .addStringOption(opt => opt.setName("time").setDescription("Duration (e.g. 1h, 2d, 1w)").setRequired(true))
        .toJSON(),
      new SlashCommandBuilder()
        .setName("remove")
        .setDescription("Remove a user's access (Owner Only)")
        .addUserOption(opt => opt.setName("user").setDescription("User to remove").setRequired(true))
        .toJSON(),
      new SlashCommandBuilder()
        .setName("status")
        .setDescription("Change bot presence (Owner Only)")
        .addStringOption(opt => opt.setName("type").setDescription("Status type").setRequired(true)
          .addChoices(
            { name: "Online", value: "online" },
            { name: "Idle", value: "idle" },
            { name: "DND", value: "dnd" },
            { name: "Playing", value: "playing" },
            { name: "Watching", value: "watching" },
            { name: "Listening", value: "listening" }
          ))
        .addStringOption(opt => opt.setName("text").setDescription("Status text").setRequired(true))
        .toJSON(),
    ];

    const rest = new REST({ version: "10" }).setToken(this.token);
    try {
      await rest.put(Routes.applicationCommands(this.client.user!.id), { body: commands });
      console.log("[PremiumBot] Commands registered.");
    } catch (error) {
      console.error("[PremiumBot] Error registering commands:", error);
    }
  }

  private createBaseEmbed(title: string, description: string, color: number = 0x5865F2) {
    return new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setFooter({ text: "─── PRO CORE 🌈🌈🌈 ───" })
      .setTimestamp();
  }

  private async handleOrderButton(interaction: ButtonInteraction) {
    if (!this.isPremium(interaction.user.id)) {
      return interaction.reply({ embeds: [this.createBaseEmbed("❌ Access Denied", "Only Premium or Authorized users can complete orders.", 0xED4245)], ephemeral: true });
    }
    const id = interaction.customId.split('_')[1];
    const order = orders.find(o => o.id === id);

    if (!order) return interaction.reply({ content: `❌ Order \`${id}\` not found.`, ephemeral: true });
    if (order.status === 'completed') return interaction.reply({ content: `✅ Order \`${id}\` is already completed.`, ephemeral: true });

    order.status = 'completed';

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

    if (orders.find(o => o.id === id)) {
      return interaction.reply({ 
        embeds: [this.createBaseEmbed("❌ Duplicate ID", `Order ID **${id}** already exists!`, 0xED4245)], 
        ephemeral: true 
      });
    }

    orders.push({ id, text, customer, status: 'pending', timestamp: Date.now() });
    orderCounter++;

    await interaction.reply({ embeds: [this.createBaseEmbed("🔄 Processing...", "Creating order...", 0x2b2d31)], ephemeral: true });
    
    const embed = this.createBaseEmbed("📦 New Order Created", `**ID:** \`${id}\`\n**Customer:** ${customer}\n**Details:** ${text}\n**Status:** 🟡 Pending\n**Total Orders:** ${orderCounter}`);
    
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
    const order = orders.find(o => o.id === id);

    if (!order) {
      return interaction.reply({ 
        embeds: [this.createBaseEmbed("❌ Not Found", `Order \`${id}\` not found.`, 0xED4245)], 
        ephemeral: true 
      });
    }
    
    if (order.status === 'completed') {
      return interaction.reply({ content: "Order is already completed.", ephemeral: true });
    }

    order.status = 'completed';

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
    const expiry = premiumUsers.get(userId);
    if (expiry === undefined) return false;
    if (expiry === null) return true;
    if (Date.now() > expiry) {
      premiumUsers.delete(userId);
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

    premiumUsers.set(user.id, Date.now() + ms);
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
    premiumUsers.delete(user.id);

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

  public async start() {
    await this.client.login(this.token);
  }
}
