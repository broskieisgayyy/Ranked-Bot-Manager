import { Client, GatewayIntentBits, Message, TextChannel } from "discord.js";
import { storage } from "./storage";

export class DiscordBot {
  private client: Client;
  private token: string;

  constructor(token: string) {
    this.token = token;
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
      ],
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    this.client.on("ready", () => {
      console.log(`[DiscordBot] Logged in as ${this.client.user?.tag}`);
    });

    this.client.on("messageCreate", async (message: Message) => {
      if (message.author.bot) return;

      if (message.content.startsWith("!order ")) {
        const orderText = message.content.slice("!order ".length).trim();
        if (!orderText) {
          await message.reply("Please provide order details. Example: `!order 1 month premium`.");
          return;
        }

        try {
          const orderId = `ORD-${Math.floor(Math.random() * 10000)}`;
          const newOrder = await storage.createOrder({
            orderId,
            customer: `${message.author.username}#${message.author.discriminator}`,
            text: orderText,
            status: "pending",
          });

          await message.reply(`Order created successfully! ID: **${newOrder.orderId}**`);
        } catch (error) {
          console.error("[DiscordBot] Error creating order:", error);
          await message.reply("There was an error creating your order. Please try again later.");
        }
      }
    });
  }

  public async start() {
    try {
      await this.client.login(this.token);
    } catch (error) {
      console.error("[DiscordBot] Failed to login:", error);
    }
  }

  public async notifyOrderStatusUpdate(orderId: string, status: string, customer: string) {
    // This is a placeholder for sending a DM or a channel message when status changes
    // In a real app, you'd find the user by their ID/tag and send a DM
    console.log(`[DiscordBot] Status for order ${orderId} updated to ${status} for ${customer}`);
  }
}
