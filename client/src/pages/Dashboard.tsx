import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import confetti from "canvas-confetti";
import { ShoppingCart, CheckCircle, Clock, Plus, ArrowRight, Loader2, Package } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useOrders, useCreateOrder, useUpdateOrderStatus } from "@/hooks/use-orders";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<"pending" | "completed">("pending");
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const { data: orders, isLoading } = useOrders();
  
  const pendingOrders = orders?.filter(o => o.status === "pending") || [];
  const completedOrders = orders?.filter(o => o.status === "completed") || [];

  const displayOrders = activeTab === "pending" ? pendingOrders : completedOrders;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-display font-bold mb-2 flex items-center gap-3">
              Order Dashboard <span className="text-primary">🔥</span>
            </h1>
            <p className="text-muted-foreground">Manage bot orders directly from the web interface.</p>
          </div>
          
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-5 py-2.5 rounded-lg font-medium bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_20px_-5px_rgba(139,92,246,0.5)] transition-all duration-300 flex items-center gap-2 hover:-translate-y-0.5 active:translate-y-0"
          >
            <Plus size={18} /> New Order
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="glass-panel rounded-2xl p-6 flex items-center gap-4 border border-white/5">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <ShoppingCart size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Total Orders</p>
              <h3 className="text-3xl font-bold">{orders?.length || 0}</h3>
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-6 flex items-center gap-4 border border-white/5">
            <div className="w-12 h-12 rounded-xl bg-orange-500/20 text-orange-400 flex items-center justify-center">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Pending</p>
              <h3 className="text-3xl font-bold">{pendingOrders.length}</h3>
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-6 flex items-center gap-4 border border-white/5 relative overflow-hidden">
            {/* Subtle glow for completed */}
            <div className="absolute inset-0 bg-green-500/5 pointer-events-none" />
            <div className="w-12 h-12 rounded-xl bg-green-500/20 text-green-400 flex items-center justify-center relative z-10">
              <CheckCircle size={24} />
            </div>
            <div className="relative z-10">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Completed</p>
              <h3 className="text-3xl font-bold">{completedOrders.length}</h3>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="bg-card/50 backdrop-blur-sm border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
          {/* Tabs */}
          <div className="flex border-b border-white/10">
            <button
              onClick={() => setActiveTab("pending")}
              className={`flex-1 py-4 text-center font-medium transition-colors border-b-2 ${
                activeTab === "pending" 
                  ? "border-primary text-white bg-primary/5" 
                  : "border-transparent text-muted-foreground hover:text-white hover:bg-white/5"
              }`}
            >
              Pending Orders ⏳
            </button>
            <button
              onClick={() => setActiveTab("completed")}
              className={`flex-1 py-4 text-center font-medium transition-colors border-b-2 ${
                activeTab === "completed" 
                  ? "border-green-500 text-white bg-green-500/5" 
                  : "border-transparent text-muted-foreground hover:text-white hover:bg-white/5"
              }`}
            >
              Completed Orders ✅
            </button>
          </div>

          {/* List */}
          <div className="p-6">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <Loader2 className="w-10 h-10 animate-spin mb-4 text-primary" />
                <p>Loading orders from database...</p>
              </div>
            ) : displayOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <Package className="w-16 h-16 mb-4 opacity-20" />
                <p className="text-lg font-medium text-white/50">No {activeTab} orders found.</p>
                <p className="text-sm mt-2 text-center max-w-sm">
                  {activeTab === "pending" ? "You're all caught up! ✨" : "Complete some pending orders to see them here."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                <AnimatePresence mode="popLayout">
                  {displayOrders.map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <CreateOrderModal onClose={() => setIsModalOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function OrderCard({ order }: { order: any }) {
  const completeMutation = useUpdateOrderStatus();
  const isPending = order.status === "pending";

  const handleComplete = () => {
    completeMutation.mutate(
      { id: order.id, status: "completed" },
      {
        onSuccess: () => {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#8b5cf6', '#38bdf8', '#22c55e']
          });
        }
      }
    );
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={`p-5 rounded-xl border ${
        isPending ? 'bg-white/5 border-white/10 hover:border-white/20' : 'bg-green-500/5 border-green-500/20'
      } flex flex-col sm:flex-row gap-4 justify-between sm:items-center transition-colors`}
    >
      <div className="flex-1">
        <div className="flex items-center gap-3 mb-2">
          <span className="font-mono text-sm px-2 py-1 rounded bg-black/50 text-gray-400 border border-white/10">
            #{order.orderId}
          </span>
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
            isPending ? 'bg-orange-500/20 text-orange-400' : 'bg-green-500/20 text-green-400'
          }`}>
            {order.status}
          </span>
          <span className="text-xs text-muted-foreground ml-auto sm:ml-0">
            {order.createdAt ? format(new Date(order.createdAt), "MMM d, yyyy 'at' h:mm a") : "Unknown date"}
          </span>
        </div>
        
        <h4 className="text-lg font-medium text-white mb-1">
          Customer: <span className="text-primary-foreground">{order.customer}</span>
        </h4>
        <p className="text-gray-400 text-sm line-clamp-2">{order.text}</p>
      </div>

      {isPending && (
        <div className="sm:ml-4 flex-shrink-0">
          <button
            onClick={handleComplete}
            disabled={completeMutation.isPending}
            className="w-full sm:w-auto px-4 py-2 rounded-lg font-medium bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500 hover:text-white transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {completeMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>Mark Complete <ArrowRight className="w-4 h-4" /></>
            )}
          </button>
        </div>
      )}
    </motion.div>
  );
}

function CreateOrderModal({ onClose }: { onClose: () => void }) {
  const [formData, setFormData] = useState({ orderId: "", customer: "", text: "" });
  const [error, setError] = useState("");
  const createMutation = useCreateOrder();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (!formData.orderId || !formData.customer || !formData.text) {
      setError("All fields are required.");
      return;
    }

    createMutation.mutate(formData, {
      onSuccess: () => onClose(),
      onError: (err: any) => setError(err.message)
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-md bg-card border border-white/10 rounded-2xl shadow-[0_0_50px_-12px_rgba(0,0,0,1)] overflow-hidden"
      >
        <div className="h-1 bg-gradient-to-r from-primary to-blue-500 w-full" />
        
        <div className="p-6">
          <h2 className="text-2xl font-bold mb-1">Create Order 📝</h2>
          <p className="text-muted-foreground text-sm mb-6">Manually input a new order into the system.</p>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                {error}
              </div>
            )}
            
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-300">Order ID</label>
              <input
                type="text"
                placeholder="e.g. ORD-1234"
                value={formData.orderId}
                onChange={e => setFormData({...formData, orderId: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-white/10 text-white placeholder:text-gray-600 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-300">Customer Name/ID</label>
              <input
                type="text"
                placeholder="e.g. @username"
                value={formData.customer}
                onChange={e => setFormData({...formData, customer: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-white/10 text-white placeholder:text-gray-600 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-300">Order Details</label>
              <textarea
                placeholder="What did they order?"
                rows={3}
                value={formData.text}
                onChange={e => setFormData({...formData, text: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-white/10 text-white placeholder:text-gray-600 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
              />
            </div>
            
            <div className="pt-4 flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-white/5 text-white hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="flex-1 px-4 py-2.5 rounded-xl font-medium bg-primary text-white hover:bg-primary/90 shadow-[0_0_20px_-5px_rgba(139,92,246,0.4)] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {createMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Create Order"}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
