import { Client, GatewayIntentBits, Message, TextChannel, REST, Routes, SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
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
      }
    });
  }

  private async registerCommands() {
    const commands = [
      new SlashCommandBuilder()
        .setName("order")
        .setDescription("Create a new order")
        .addStringOption(option =>
          option.setName("details")
            .setDescription("The details of your order")
            .setRequired(true)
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
    const orderText = interaction.options.getString("details", true);

    try {
      const orderId = `ORD-${Math.floor(Math.random() * 10000)}`;
      const newOrder = await storage.createOrder({
        orderId,
        customer: `${interaction.user.username}`,
        text: orderText,
        status: "pending",
      });

      await interaction.reply({
        content: `Order created successfully! ID: **${newOrder.orderId}**`,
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
