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
  ButtonInteraction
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

  private async handleGhostPing(interaction: ChatInputCommandInteraction) {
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
