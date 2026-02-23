import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get(api.orders.list.path, async (req, res) => {
    const items = await storage.getOrders();
    res.json(items);
  });

  app.post(api.orders.create.path, async (req, res) => {
    try {
      const input = api.orders.create.input.parse(req.body);
      const newOrder = await storage.createOrder(input);
      res.status(201).json(newOrder);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.patch(api.orders.updateStatus.path, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(404).json({ message: "Invalid ID" });
      }
      const input = api.orders.updateStatus.input.parse(req.body);
      
      const order = await storage.getOrder(id);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }

      const updated = await storage.updateOrderStatus(id, input);
      
      const bot = (app as any).discordBot;
      if (bot) {
        bot.notifyOrderStatusUpdate(updated.orderId, updated.status, updated.customer);
      }

      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Seed data function to populate DB on startup if empty
  seedDatabase().catch(console.error);

  return httpServer;
}

async function seedDatabase() {
  const existingOrders = await storage.getOrders();
  if (existingOrders.length === 0) {
    await storage.createOrder({
      orderId: "ORD-001",
      customer: "john_doe#1234",
      text: "Premium subscription for 1 month",
      status: "completed"
    });
    await storage.createOrder({
      orderId: "ORD-002",
      customer: "gamergirl_99#0000",
      text: "Custom bot command creation",
      status: "pending"
    });
    await storage.createOrder({
      orderId: "ORD-003",
      customer: "aayam123",
      text: "Server setup package",
      status: "pending"
    });
  }
}
