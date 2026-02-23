import { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { storage } from "./storage";

export class DiscordBot {
  private client: Client;
  private token: string;

  constructor(token: string) {
    this.token = token;
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
      ],
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    this.client.on("ready", async () => {
      console.log(`[DiscordBot] Logged in as ${this.client.user?.tag}`);
      await this.registerCommands();
    });

    this.client.on("interactionCreate", async (interaction) => {
      if (!interaction.isChatInputCommand()) return;

      if (interaction.commandName === "order") {
        await this.handleOrderCommand(interaction);
      } else if (interaction.commandName === "list") {
        await this.handleListCommand(interaction);
      } else if (interaction.commandName === "update") {
        await this.handleUpdateCommand(interaction);
      }
    });
  }

  private async registerCommands() {
    const commands = [
      new SlashCommandBuilder()
        .setName("order")
        .setDescription("Create a new order")
        .addStringOption(option =>
          option.setName("text")
            .setDescription("The order details")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("id")
            .setDescription("The ID of the order")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("customer")
            .setDescription("The customer name")
            .setRequired(true)
        )
        .toJSON(),
      new SlashCommandBuilder()
        .setName("list")
        .setDescription("List all orders")
        .toJSON(),
      new SlashCommandBuilder()
        .setName("update")
        .setDescription("Update an order status")
        .addIntegerOption(option =>
          option.setName("db_id")
            .setDescription("The database ID of the order")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("status")
            .setDescription("The new status")
            .setRequired(true)
            .addChoices(
              { name: "Pending", value: "pending" },
              { name: "Completed", value: "completed" }
            )
        )
        .toJSON(),
    ];

    const rest = new REST({ version: "10" }).setToken(this.token);

    try {
      console.log("[DiscordBot] Started refreshing application (/) commands.");
      await rest.put(
        Routes.applicationCommands(this.client.user!.id),
        { body: commands },
      );
      console.log("[DiscordBot] Successfully reloaded application (/) commands.");
    } catch (error) {
      console.error("[DiscordBot] Error registering commands:", error);
    }
  }

  private async handleOrderCommand(interaction: ChatInputCommandInteraction) {
    const text = interaction.options.getString("text", true);
    const orderId = interaction.options.getString("id", true);
    const customer = interaction.options.getString("customer", true);

    try {
      const newOrder = await storage.createOrder({
        orderId,
        customer,
        text,
        status: "pending",
      });

      await interaction.reply({
        content: `Order created successfully! Database ID: **${newOrder.id}**, Order ID: **${newOrder.orderId}**`,
        ephemeral: true
      });
    } catch (error) {
      console.error("[DiscordBot] Error creating order:", error);
      await interaction.reply({
        content: "There was an error creating your order. Please try again later.",
        ephemeral: true
      });
    }
  }

  private async handleListCommand(interaction: ChatInputCommandInteraction) {
    try {
      const orders = await storage.getOrders();
      if (orders.length === 0) {
        return interaction.reply({ content: "No orders found.", ephemeral: true });
      }

      const list = orders.map(o => `[${o.id}] **${o.orderId}** - ${o.customer}: ${o.status}`).join("\n");
      await interaction.reply({ content: `**Current Orders:**\n${list}`, ephemeral: true });
    } catch (error) {
      console.error("[DiscordBot] Error listing orders:", error);
      await interaction.reply({ content: "Error fetching orders.", ephemeral: true });
    }
  }

  private async handleUpdateCommand(interaction: ChatInputCommandInteraction) {
    const dbId = interaction.options.getInteger("db_id", true);
    const status = interaction.options.getString("status", true);

    try {
      const updated = await storage.updateOrderStatus(dbId, { status });
      await interaction.reply({
        content: `Order **${updated.orderId}** status updated to **${status}**`,
        ephemeral: true
      });
    } catch (error) {
      console.error("[DiscordBot] Error updating order:", error);
      await interaction.reply({
        content: "Error updating order. Make sure the ID is correct.",
        ephemeral: true
      });
    }
  }

  public async start() {
    try {
      await this.client.login(this.token);
    } catch (error) {
      console.error("[DiscordBot] Failed to login:", error);
    }
  }

  public async notifyOrderStatusUpdate(orderId: string, status: string, customer: string) {
    console.log(`[DiscordBot] Status for order ${orderId} updated to ${status} for ${customer}`);
  }
}
