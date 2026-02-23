import { motion } from "framer-motion";
import { Shield, Zap, Star, Terminal, CheckCircle2, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
};

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      
      <main className="flex-grow">
        {/* Hero Section */}
        <section className="relative pt-32 pb-20 md:pt-40 md:pb-28 overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 blur-[120px] rounded-full pointer-events-none opacity-50" />
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, type: "spring" }}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-sm text-muted-foreground mb-8"
            >
              <span className="flex h-2 w-2 rounded-full bg-primary animate-ping" />
              Prefix is <code className="text-primary font-mono bg-primary/10 px-1.5 py-0.5 rounded">.</code> (customizable via .setprefix)
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.5 }}
              className="text-5xl md:text-7xl lg:text-8xl font-display font-extrabold tracking-tight mb-6"
            >
              The Ultimate <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-400 to-blue-400 text-glow animate-gradient-x">Discord Bot</span> 🚀✨
            </motion.h1>
            
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="mt-4 max-w-2xl mx-auto text-xl text-muted-foreground mb-10 leading-relaxed"
            >
              Manage orders 📦, moderate your community 🛡️, and assign powerful ranks 👑 with Pro Core. Clean, professional, and built for scale. 💎🔥
            </motion.p>
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="flex flex-col sm:flex-row justify-center gap-4"
            >
              <Link 
                href="/dashboard"
                className="group px-8 py-4 rounded-xl font-semibold bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_40px_-10px_rgba(139,92,246,0.6)] hover:shadow-[0_0_60px_-10px_rgba(139,92,246,0.8)] transition-all duration-300 flex items-center justify-center gap-2 hover:-translate-y-1"
              >
                Open Dashboard <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <a 
                href="https://discord.gg/aGNzVZ38Dk" 
                target="_blank" 
                rel="noreferrer"
                className="px-8 py-4 rounded-xl font-semibold bg-white/5 border border-white/10 hover:bg-white/10 transition-all duration-300 flex items-center justify-center gap-2 hover:-translate-y-1"
              >
                Join Support Server 💬
              </a>
            </motion.div>
          </div>
        </section>

        {/* Ranks Section */}
        <section className="py-20 bg-black/40 border-y border-white/5">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">User Ranks 🏆</h2>
              <p className="text-muted-foreground">Unlock powerful features based on your tier.</p>
            </div>
            
            <motion.div 
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              className="grid grid-cols-1 md:grid-cols-3 gap-8"
            >
              {/* Basic */}
              <motion.div variants={itemVariants} className="bg-card rounded-2xl p-8 border border-white/5 hover:border-white/20 transition-colors relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Star size={100} /></div>
                <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center mb-6">
                  <Star className="text-gray-400 w-7 h-7" />
                </div>
                <h3 className="text-2xl font-bold mb-2">Basic 🥉</h3>
                <p className="text-muted-foreground mb-6">Normal free user tier with access to essential moderation and utility commands. 🛠️</p>
                <ul className="space-y-3">
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-green-500" /> Moderation (Kick/Ban/Warn) ⚖️</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-green-500" /> Channel Management 📂</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-green-500" /> Utility Commands ⚙️</li>
                </ul>
              </motion.div>

              {/* Premium */}
              <motion.div variants={itemVariants} className="bg-card rounded-2xl p-8 border border-primary/50 shadow-[0_0_30px_-15px_rgba(139,92,246,0.3)] relative overflow-hidden group neon-border">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity text-primary"><Zap size={100} /></div>
                <div className="w-14 h-14 rounded-xl bg-primary/20 flex items-center justify-center mb-6">
                  <Zap className="text-primary w-7 h-7" />
                </div>
                <h3 className="text-2xl font-bold mb-2">Premium 💎</h3>
                <p className="text-muted-foreground mb-6">Paid user tier granting access to advanced order creation and logging systems. 🚀</p>
                <ul className="space-y-3">
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-primary" /> Everything in Basic ✅</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-primary" /> Create & Complete Orders 📦</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-primary" /> Automated Logging Channels 📋</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-primary" /> Custom Announcements 📢</li>
                </ul>
              </motion.div>

              {/* Owner */}
              <motion.div variants={itemVariants} className="bg-gradient-to-b from-gray-900 to-black rounded-2xl p-8 border border-yellow-500/30 shadow-[0_0_30px_-15px_rgba(234,179,8,0.2)] relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity text-yellow-500"><Shield size={100} /></div>
                <div className="w-14 h-14 rounded-xl bg-yellow-500/20 flex items-center justify-center mb-6">
                  <Shield className="text-yellow-500 w-7 h-7" />
                </div>
                <h3 className="text-2xl font-bold mb-2">Owner 👑</h3>
                <p className="text-muted-foreground mb-6">Highest tier reserved for bot administrators and authorized personnel. 🛡️</p>
                <ul className="space-y-3 mb-6">
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-yellow-500" /> Absolute Control ⚡</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-yellow-500" /> Grant Premium Access 🔑</li>
                  <li className="flex items-center gap-2 text-sm"><CheckCircle2 className="w-4 h-4 text-yellow-500" /> Revoke Permissions 🚫</li>
                </ul>
                <div className="pt-4 border-t border-white/10">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Authorized Owners</p>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-mono text-yellow-400/80">aayam123</span>
                    <span className="text-sm font-mono text-yellow-400/80">dangerpro.exe</span>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Commands Section */}
        <section className="py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-display font-bold mb-4">Command Center ⌨️</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">Explore the extensive list of commands available to manage your server efficiently.</p>
            </div>

            <div className="space-y-12">
              {/* Basic Commands Group */}
              <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 rounded bg-gray-800 flex items-center justify-center border border-gray-700">
                    <Terminal size={16} className="text-gray-400" />
                  </div>
                  <h3 className="text-2xl font-bold">Basic Commands <span className="text-lg font-normal text-muted-foreground">(Free)</span></h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <CmdCard cmd="/warn" args="{user} {reason} [expiry-date]" desc="Warns a user and DMs them the reason. Can be temporary." />
                  <CmdCard cmd="/kick" args="{user} {reason}" desc="Kicks a user from the server and DMs them the reason." />
                  <CmdCard cmd="/ban" args="{user} {reason} [time; days]" desc="Bans a user, optionally for a specific duration." />
                  <CmdCard cmd="/slowmode" args="{time}" desc="Sets the channel slowmode (seconds, minutes, hours)." />
                  <CmdCard cmd="/invites" args="{user}" desc="Shows the invite count of a specific user." />
                  <CmdCard cmd="/help" args="" desc="Displays the interactive help menu." />
                </div>
              </motion.div>

              {/* Premium Commands Group */}
              <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 rounded bg-primary/20 flex items-center justify-center border border-primary/30">
                    <Zap size={16} className="text-primary" />
                  </div>
                  <h3 className="text-2xl font-bold">Premium Commands <span className="text-lg font-normal text-primary/80">(Paid)</span></h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <CmdCard cmd="/order" args="{text} {id} {customer}" desc="Creates a new order in the system." highlight />
                  <CmdCard cmd="/order-complete" args="{id}" desc="Marks a pending order as completed." highlight />
                  <CmdCard cmd="/pending-logs" args="{channel}" desc="Sets the channel for pending order notifications." highlight />
                  <CmdCard cmd="/completed-logs" args="{channel}" desc="Sets the channel for completed order notifications." highlight />
                  <CmdCard cmd="/announce" args="" desc="Opens a panel to create rich embed announcements." highlight />
                  <CmdCard cmd="/censor" args="{word}" desc="Set punishments (Ban, Kick, Timeout, Delete) for censored words." highlight />
                  <CmdCard cmd="/ghost" args="{amount} [role]" desc="Ghost pings a role (ping and delete) a specific amount of times." highlight />
                </div>
              </motion.div>

              {/* Owner Commands Group */}
              <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 rounded bg-yellow-500/20 flex items-center justify-center border border-yellow-500/30">
                    <Shield size={16} className="text-yellow-500" />
                  </div>
                  <h3 className="text-2xl font-bold">Owner Commands <span className="text-lg font-normal text-yellow-500/80">(Admins Only)</span></h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <CmdCard cmd="/premium" args="{user} {time}" desc="Grants premium command access to a user for a duration." />
                  <CmdCard cmd="/remove" args="{user}" desc="Revokes a user's premium command access." />
                  <CmdCard cmd="/auth" args="{user} [time]" desc="Grants a user owner access to the bot." />
                  <CmdCard cmd="/dm" args="{user} {text} {amount}" desc="DMs a user a specific text a given number of times." />
                  <CmdCard cmd="/dm-all" args="{text} {amount}" desc="DMs all members in the server a specific text multiple times." />
                </div>
              </motion.div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function CmdCard({ cmd, args, desc, highlight = false }: { cmd: string, args: string, desc: string, highlight?: boolean }) {
  return (
    <div className={`p-5 rounded-xl border ${highlight ? 'bg-primary/5 border-primary/20 hover:border-primary/50' : 'bg-white/5 border-white/10 hover:border-white/20'} transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${highlight ? 'hover:shadow-primary/10' : 'hover:shadow-black/50'}`}>
      <div className="flex flex-wrap items-baseline gap-2 mb-2">
        <span className={`font-mono font-bold ${highlight ? 'text-primary' : 'text-white'}`}>{cmd}</span>
        {args && <span className="font-mono text-xs text-muted-foreground">{args}</span>}
      </div>
      <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
    </div>
  );
}
