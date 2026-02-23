import { motion } from "framer-motion";
import { Shield } from "lucide-react";

export function Footer() {
  return (
    <footer className="w-full border-t border-white/5 bg-background/50 backdrop-blur-md py-12 mt-20 relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-24 bg-primary/20 blur-[100px] pointer-events-none" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-center gap-6 relative z-10">
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <h2 className="font-display font-extrabold text-4xl md:text-5xl lg:text-6xl tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white to-white/60 mb-2">
            PRO CORE
          </h2>
          <div className="flex items-center justify-center gap-2 text-2xl md:text-3xl">
            <span className="animate-pulse">🌈</span>
            <span className="font-medium text-muted-foreground text-sm tracking-widest uppercase">ELEVATE YOUR SERVER</span>
            <span className="animate-pulse">🌈</span>
          </div>
        </motion.div>

        <div className="w-24 h-1 rounded-full bg-gradient-to-r from-transparent via-primary/50 to-transparent my-4" />

        <div className="text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
          <p className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs">
            <Shield className="w-3 h-3 text-primary" />
            Bot Token securely managed via Secrets
          </p>
          <p className="flex items-center gap-1">
            Built with <span className="text-red-500">❤️</span> for Discord Communities
          </p>
          <p>© {new Date().getFullYear()} Pro Core Bot. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
