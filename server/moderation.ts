import { 
  Client, 
  GatewayIntentBits, 
  REST, 
  Routes, 
  SlashCommandBuilder, 
  ChatInputCommandInteraction, 
  EmbedBuilder, 
  PermissionFlagsBits 
} from "discord.js";

// In-memory warning storage
const warnings = new Map<string, { userId: string, reason: string, timestamp: number }[]>();

export class ModerationBot {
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
      console.log(`[ModerationBot] Logged in as ${this.client.user?.tag}`);
      await this.registerCommands();
    });

    this.client.on("interactionCreate", async (interaction) => {
      if (!interaction.isChatInputCommand()) return;

      const { commandName } = interaction;

      try {
        if (commandName === "warn") await this.handleWarn(interaction);
        else if (commandName === "kick") await this.handleKick(interaction);
        else if (commandName === "ban") await this.handleBan(interaction);
        else if (commandName === "slowmode") await this.handleSlowmode(interaction);
      } catch (error) {
        console.error(`[ModerationBot] Error handling ${commandName}:`, error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: "⚠️ An error occurred while executing this command.", ephemeral: true });
        }
      }
    });
  }

  private async registerCommands() {
    const commands = [
      new SlashCommandBuilder()
        .setName("warn")
        .setDescription("Warn a member")
        .addUserOption(opt => opt.setName("user").setDescription("The user to warn").setRequired(true))
        .addStringOption(opt => opt.setName("reason").setDescription("Reason for warning").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("kick")
        .setDescription("Kick a member")
        .addUserOption(opt => opt.setName("user").setDescription("The user to kick").setRequired(true))
        .addStringOption(opt => opt.setName("reason").setDescription("Reason for kick").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("ban")
        .setDescription("Ban a member")
        .addUserOption(opt => opt.setName("user").setDescription("The user to ban").setRequired(true))
        .addStringOption(opt => opt.setName("reason").setDescription("Reason for ban").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .toJSON(),
      new SlashCommandBuilder()
        .setName("slowmode")
        .setDescription("Set channel slowmode")
        .addIntegerOption(opt => opt.setName("seconds").setDescription("Slowmode in seconds (0 to disable)").setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .toJSON(),
    ];

    const rest = new REST({ version: "10" }).setToken(this.token);
    try {
      await rest.put(Routes.applicationCommands(this.client.user!.id), { body: commands });
      console.log("[ModerationBot] Slash commands registered.");
    } catch (error) {
      console.error("[ModerationBot] Error registering commands:", error);
    }
  }

  private createBaseEmbed(title: string, description: string, color: number = 0x2b2d31) {
    return new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setFooter({ text: "─── PRO CORE ───" })
      .setTimestamp();
  }

  private async fakeAnimation(interaction: ChatInputCommandInteraction, title: string) {
    await interaction.reply({ 
      embeds: [this.createBaseEmbed("🔄 Processing...", "Applying changes to the server...")] 
    });
    await new Promise(resolve => setTimeout(resolve, 1500));
  }

  private async handleWarn(interaction: ChatInputCommandInteraction) {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    const guildId = interaction.guildId!;

    if (!warnings.has(guildId)) warnings.set(guildId, []);
    const guildWarns = warnings.get(guildId)!;
    guildWarns.push({ userId: user.id, reason, timestamp: Date.now() });

    // Expiry system (in-memory)
    setTimeout(() => {
      const current = warnings.get(guildId) || [];
      warnings.set(guildId, current.filter(w => w.timestamp + 86400000 > Date.now()));
    }, 86400000); // 24h expiry for this demo

    await this.fakeAnimation(interaction, "Warn");
    const embed = this.createBaseEmbed("⚠️ Member Warned", `**User:** ${user}\n**Reason:** ${reason}\n**Moderator:** ${interaction.user}`);
    await interaction.editReply({ embeds: [embed] });
  }

  private async handleKick(interaction: ChatInputCommandInteraction) {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    const member = await interaction.guild?.members.fetch(user.id);

    if (!member?.kickable) {
      return interaction.reply({ content: "❌ I cannot kick this user.", ephemeral: true });
    }

    await this.fakeAnimation(interaction, "Kick");
    await member.kick(reason);
    const embed = this.createBaseEmbed("👢 Member Kicked", `**User:** ${user.tag}\n**Reason:** ${reason}\n**Moderator:** ${interaction.user}`);
    await interaction.editReply({ embeds: [embed] });
  }

  private async handleBan(interaction: ChatInputCommandInteraction) {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    const member = await interaction.guild?.members.fetch(user.id);

    if (member && !member.bannable) {
      return interaction.reply({ content: "❌ I cannot ban this user.", ephemeral: true });
    }

    await this.fakeAnimation(interaction, "Ban");
    await interaction.guild?.members.ban(user, { reason });
    const embed = this.createBaseEmbed("🔨 Member Banned", `**User:** ${user.tag}\n**Reason:** ${reason}\n**Moderator:** ${interaction.user}`);
    await interaction.editReply({ embeds: [embed] });
  }

  private async handleSlowmode(interaction: ChatInputCommandInteraction) {
    const seconds = interaction.options.getInteger("seconds", true);
    const channel = interaction.channel;

    if (!channel?.isTextBased() || !("setRateLimitPerUser" in channel)) {
      return interaction.reply({ content: "❌ Slowmode can only be set in text channels.", ephemeral: true });
    }

    await this.fakeAnimation(interaction, "Slowmode");
    await channel.setRateLimitPerUser(seconds);
    const embed = this.createBaseEmbed("⏲️ Slowmode Updated", `Slowmode has been set to **${seconds}** seconds.\n**Moderator:** ${interaction.user}`);
    await interaction.editReply({ embeds: [embed] });
  }

  public async start() {
    await this.client.login(this.token);
  }
}
