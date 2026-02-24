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
  ComponentType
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
      .setFooter({ text: "─── PRO CORE ───" })
      .setTimestamp();
  }

  private async handleCensor(interaction: ChatInputCommandInteraction) {
    const word = interaction.options.getString("word", true);

    const select = new StringSelectMenuBuilder()
      .setCustomId('censor_punishment')
      .setPlaceholder('Select a punishment')
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Ban').setValue('ban').setEmoji('🔨'),
        new StringSelectMenuOptionBuilder().setLabel('Kick').setValue('kick').setEmoji('👢'),
        new StringSelectMenuOptionBuilder().setLabel('Timeout (1h)').setValue('timeout_1').setEmoji('⏲️'),
        new StringSelectMenuOptionBuilder().setLabel('Delete Message').setValue('delete').setEmoji('🗑️'),
      );

    const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);

    const response = await interaction.reply({
      embeds: [this.createBaseEmbed("🛡️ Censor Setup", `Select the punishment for the word: **${word}**`)],
      components: [row],
      ephemeral: true
    });

    const collector = response.createMessageComponentCollector({ componentType: ComponentType.StringSelect, time: 30000 });

    collector.on('collect', async i => {
      const selection = i.values[0];
      let punishment: CensoredWord['punishment'] = 'delete';
      let duration = 0;

      if (selection === 'ban') punishment = 'ban';
      else if (selection === 'kick') punishment = 'kick';
      else if (selection === 'delete') punishment = 'delete';
      else if (selection === 'timeout_1') {
        punishment = 'timeout';
        duration = 1;
      }

      censoredWords.push({ word, punishment, duration });

      await i.update({ embeds: [this.createBaseEmbed("🔄 Processing...", "Storing configuration...")], components: [] });
      await new Promise(r => setTimeout(r, 1000));
      await i.editReply({ 
        embeds: [this.createBaseEmbed("✅ Censor Set", `Word: **${word}**\nPunishment: **${punishment.toUpperCase()}**`)] 
      });
    });
  }

  private async handleOrder(interaction: ChatInputCommandInteraction) {
    const text = interaction.options.getString("text", true);
    const id = interaction.options.getString("id", true);
    const customer = interaction.options.getString("customer", true);

    if (orders.find(o => o.id === id)) {
      return interaction.reply({ content: `❌ Order ID **${id}** already exists!`, ephemeral: true });
    }

    orders.push({ id, text, customer, status: 'pending', timestamp: Date.now() });

    await interaction.reply({ embeds: [this.createBaseEmbed("🔄 Processing...", "Updating order registry...", 0x2b2d31)], ephemeral: true });
    await new Promise(r => setTimeout(r, 1200));
    const embed = this.createBaseEmbed("📦 New Order Created", `**ID:** \`${id}\`\n**Customer:** ${customer}\n**Details:** ${text}\n**Status:** 🟡 Pending`);
    await interaction.editReply({ embeds: [embed] });
  }

  private async handleOrderComplete(interaction: ChatInputCommandInteraction) {
    const id = interaction.options.getString("id", true);
    const order = orders.find(o => o.id === id);

    if (!order) return interaction.reply({ content: `❌ Order \`${id}\` not found.`, ephemeral: true });
    order.status = 'completed';

    await interaction.reply({ embeds: [this.createBaseEmbed("🔄 Processing...", "Updating registry...", 0x2b2d31)], ephemeral: true });
    await new Promise(r => setTimeout(r, 1000));
    await interaction.editReply({ embeds: [this.createBaseEmbed("✅ Order Completed", `**ID:** \`${id}\`\n**Customer:** ${order.customer}\n**Status:** 🟢 Completed`)] });
  }

  private async handlePendingLogs(interaction: ChatInputCommandInteraction) {
    const channel = interaction.options.getChannel("channel", true) as TextChannel;
    const pending = orders.filter(o => o.status === 'pending');
    if (pending.length === 0) return interaction.reply({ content: "📭 No pending orders.", ephemeral: true });

    await interaction.reply({ content: "🔄 Processing...", ephemeral: true });
    const embed = this.createBaseEmbed("📋 Pending Orders Log", `Found **${pending.length}** pending orders.`);
    pending.forEach(o => embed.addFields({ name: `Order ${o.id}`, value: `**Customer:** ${o.customer}\n**Details:** ${o.text}` }));
    await channel.send({ embeds: [embed] });
    await interaction.editReply({ content: `✅ Logs sent to ${channel}!` });
  }

  private async handleCompletedLogs(interaction: ChatInputCommandInteraction) {
    const channel = interaction.options.getChannel("channel", true) as TextChannel;
    const completed = orders.filter(o => o.status === 'completed');
    if (completed.length === 0) return interaction.reply({ content: "📭 No completed orders.", ephemeral: true });

    await interaction.reply({ content: "🔄 Processing...", ephemeral: true });
    const embed = this.createBaseEmbed("🏁 Completed Orders Log", `Found **${completed.length}** completed orders.`, 0x3BA55C);
    completed.forEach(o => embed.addFields({ name: `Order ${o.id}`, value: `**Customer:** ${o.customer}\n**Details:** ${o.text}` }));
    await channel.send({ embeds: [embed] });
    await interaction.editReply({ content: `✅ Logs sent to ${channel}!` });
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

  public async notifyOrderStatusUpdate(orderId: string, status: string, customer: string) {
    console.log(`[PremiumBot] Status update: ${orderId} -> ${status}`);
  }
}
