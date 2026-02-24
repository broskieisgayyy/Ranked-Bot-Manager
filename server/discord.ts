import { 
  Client, 
  GatewayIntentBits, 
  REST, 
  Routes, 
  SlashCommandBuilder, 
  ChatInputCommandInteraction, 
  EmbedBuilder, 
  PermissionFlagsBits,
  TextChannel
} from "discord.js";

interface Order {
  id: string;
  text: string;
  customer: string;
  status: 'pending' | 'completed';
  timestamp: number;
}

// In-memory order storage
let orders: Order[] = [];

export class DiscordBot {
  private client: Client;
  private token: string;

  constructor(token: string) {
    this.token = token;
    this.client = new Client({
      intents: [GatewayIntentBits.Guilds],
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    this.client.on("ready", async () => {
      console.log(`[PremiumBot] Logged in as ${this.client.user?.tag}`);
      await this.registerCommands();
    });

    this.client.on("interactionCreate", async (interaction) => {
      if (!interaction.isChatInputCommand()) return;

      const { commandName } = interaction;

      try {
        if (commandName === "order") await this.handleOrder(interaction);
        else if (commandName === "order-complete") await this.handleOrderComplete(interaction);
        else if (commandName === "pending-logs") await this.handlePendingLogs(interaction);
        else if (commandName === "completed-logs") await this.handleCompletedLogs(interaction);
      } catch (error) {
        console.error(`[PremiumBot] Error handling ${commandName}:`, error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: "⚠️ An error occurred while processing the order system.", ephemeral: true });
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
    ];

    const rest = new REST({ version: "10" }).setToken(this.token);
    try {
      await rest.put(Routes.applicationCommands(this.client.user!.id), { body: commands });
      console.log("[PremiumBot] Order commands registered.");
    } catch (error) {
      console.error("[PremiumBot] Error registering commands:", error);
    }
  }

  private createBaseEmbed(title: string, description: string, color: number = 0x5865F2) {
    return new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setFooter({ text: "─── PRO CORE ───" })
      .setTimestamp();
  }

  private async fakeAnimation(interaction: ChatInputCommandInteraction) {
    await interaction.reply({ 
      embeds: [this.createBaseEmbed("🔄 Processing...", "Updating order registry...", 0x2b2d31)],
      ephemeral: true
    });
    await new Promise(resolve => setTimeout(resolve, 1200));
  }

  private async handleOrder(interaction: ChatInputCommandInteraction) {
    const text = interaction.options.getString("text", true);
    const id = interaction.options.getString("id", true);
    const customer = interaction.options.getString("customer", true);

    if (orders.find(o => o.id === id)) {
      return interaction.reply({ content: `❌ Order ID **${id}** already exists!`, ephemeral: true });
    }

    orders.push({ id, text, customer, status: 'pending', timestamp: Date.now() });

    await this.fakeAnimation(interaction);
    const embed = this.createBaseEmbed("📦 New Order Created", `**ID:** \`${id}\`\n**Customer:** ${customer}\n**Details:** ${text}\n**Status:** 🟡 Pending`);
    await interaction.editReply({ embeds: [embed] });
  }

  private async handleOrderComplete(interaction: ChatInputCommandInteraction) {
    const id = interaction.options.getString("id", true);
    const order = orders.find(o => o.id === id);

    if (!order) {
      return interaction.reply({ content: `❌ Order \`${id}\` not found.`, ephemeral: true });
    }

    if (order.status === 'completed') {
      return interaction.reply({ content: `ℹ️ Order \`${id}\` is already completed.`, ephemeral: true });
    }

    order.status = 'completed';

    await this.fakeAnimation(interaction);
    const embed = this.createBaseEmbed("✅ Order Completed", `**ID:** \`${id}\`\n**Customer:** ${order.customer}\n**Status:** 🟢 Completed`);
    await interaction.editReply({ embeds: [embed] });
  }

  private async handlePendingLogs(interaction: ChatInputCommandInteraction) {
    const channel = interaction.options.getChannel("channel", true) as TextChannel;
    const pending = orders.filter(o => o.status === 'pending');

    if (pending.length === 0) {
      return interaction.reply({ content: "📭 No pending orders to log.", ephemeral: true });
    }

    await this.fakeAnimation(interaction);
    
    const embed = this.createBaseEmbed("📋 Pending Orders Log", `Found **${pending.length}** pending orders.`);
    pending.forEach(o => {
      embed.addFields({ name: `Order ${o.id}`, value: `**Customer:** ${o.customer}\n**Details:** ${o.text}` });
    });

    await channel.send({ embeds: [embed] });
    await interaction.editReply({ content: `✅ Logs sent to ${channel}!` });
  }

  private async handleCompletedLogs(interaction: ChatInputCommandInteraction) {
    const channel = interaction.options.getChannel("channel", true) as TextChannel;
    const completed = orders.filter(o => o.status === 'completed');

    if (completed.length === 0) {
      return interaction.reply({ content: "📭 No completed orders to log.", ephemeral: true });
    }

    await this.fakeAnimation(interaction);
    
    const embed = this.createBaseEmbed("🏁 Completed Orders Log", `Found **${completed.length}** completed orders.`, 0x3BA55C);
    completed.forEach(o => {
      embed.addFields({ name: `Order ${o.id}`, value: `**Customer:** ${o.customer}\n**Details:** ${o.text}` });
    });

    await channel.send({ embeds: [embed] });
    await interaction.editReply({ content: `✅ Logs sent to ${channel}!` });
  }

  public async start() {
    await this.client.login(this.token);
  }

  public async notifyOrderStatusUpdate(orderId: string, status: string, customer: string) {
    console.log(`[PremiumBot] Status update: ${orderId} -> ${status}`);
  }
}
