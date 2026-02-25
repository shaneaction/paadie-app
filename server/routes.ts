import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { isAuthenticated, setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { addDays, addHours, isAfter } from "date-fns";
import { randomBytes } from "crypto";
import { supabaseAdmin } from "./supabaseAdmin";
import rateLimit from "express-rate-limit";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Set up authentication first
  await setupAuth(app);
  registerAuthRoutes(app);

  // ===== WAITLIST (Public - no auth required) =====
  const waitlistLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many requests. Try again in a bit." },
  });

  app.post(api.waitlist.join.path, waitlistLimiter, async (req, res) => {
    try {
      console.log("WAITLIST HIT:", req.body);
      console.log("SUPABASE_URL:", process.env.SUPABASE_URL);
      console.log("HAS SERVICE KEY:", !!process.env.SUPABASE_SERVICE_ROLE_KEY);

      const email = String(req.body?.email || "").trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "Invalid email" });
      }

      console.log("Attempting Supabase upsert into public.waitlist...");

      const { data, error } = await supabaseAdmin
        .from("waitlist")
        .upsert({ email }, { onConflict: "email" })
        .select();

      if (error) {
        const msg = (error.message || "").toLowerCase();
        if (msg.includes("duplicate") || msg.includes("unique")) {
          return res.status(409).json({ message: "Email already on the waitlist" });
        }
        return res.status(500).json({ error: error.message });
      }

      return res.json({ ok: true, message: "You're on the waitlist ✅", data });
    } catch (error) {
      console.error("Waitlist join error:", error);
      res.status(500).json({ error: "Failed to join waitlist" });
    }
  });

  app.get("/api/admin/waitlist", async (req, res) => {
    const secret = process.env.ADMIN_SECRET;
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";

    if (!secret || token !== secret) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { data, error } = await supabaseAdmin
      .from("waitlist")
      .select("id,email,status,created_at")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) return res.status(500).json({ message: error.message });

    return res.json({ data });
  });

  app.get(api.waitlist.position.path, async (req, res) => {
    try {
      const email = decodeURIComponent(req.params.email);
      const entry = await storage.getWaitlistEntry(email);
      if (!entry) {
        return res.status(404).json({ message: "Email not found on waitlist" });
      }

      res.json({
        position: entry.position,
        referralCode: entry.referralCode,
        createdAt: entry.createdAt ? entry.createdAt.toISOString() : null,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to check waitlist position" });
    }
  });

  // Initialize reliability score for new users
  app.post("/api/user/init", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      let reliability = await storage.getUserReliability(userId);
      if (!reliability) {
        reliability = await storage.initializeUserReliability(userId);
      }
      res.json(reliability);
    } catch (error) {
      res.status(500).json({ message: "Failed to initialize user data" });
    }
  });

  // Get user dashboard data
  app.get(api.user.dashboard.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      let reliability = await storage.getUserReliability(userId);
      if (!reliability) {
         // Auto-init if they somehow hit dashboard without it
         reliability = await storage.initializeUserReliability(userId);
      }

      const activePools = await storage.getUserActivePools(userId);
      const upcomingPayments = await storage.getUserUpcomingPayments(userId);

      const maxJoins = reliability.tier === "Starter" ? 2 : (reliability.tier === "Soaring" ? 4 : 2);
      const canCreate = reliability.tier !== "Starter";
      const offsetApplied = reliability.tier !== "Super";

      res.json({
        reliability,
        activePools,
        upcomingPayments,
        tierInfo: {
          maxJoins,
          canCreate,
          offsetApplied
        }
      });
    } catch (error) {
      console.error("Dashboard error:", error);
      res.status(500).json({ message: "Failed to load dashboard data" });
    }
  });

  // List pools (default pools or based on status)
  app.get(api.pools.list.path, isAuthenticated, async (req: any, res) => {
    try {
      const query = api.pools.list.input?.parse(req.query) || {};
      
      let poolsList = [];
      if (query.isDefault === 'true') {
        poolsList = await storage.getDefaultPools();
      } else if (query.status) {
        poolsList = await storage.getPoolsByStatus(query.status);
      } else {
         // Default to returning pending default pools for the browse page
         poolsList = await storage.getDefaultPools();
      }

      // Add member counts to the response
      const poolsWithCounts = await Promise.all(
        poolsList.map(async (pool) => {
          const count = await storage.getMemberCount(pool.id);
          // Check if current user is in this pool
          const activePools = await storage.getUserActivePools(req.user.claims.sub);
          const isJoined = activePools.some(p => p.poolId === pool.id);
          
          return {
            ...pool,
            membersCount: count,
            isJoined
          };
        })
      );

      res.json(poolsWithCounts);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      res.status(500).json({ message: "Failed to fetch pools" });
    }
  });

  // Get specific pool details
  app.get(api.pools.get.path, isAuthenticated, async (req: any, res) => {
    try {
      const poolId = parseInt(req.params.id);
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPool(poolId);
      if (!pool) return res.status(404).json({ message: "Pool not found" });

      const members = await storage.getPoolMembers(poolId);
      
      res.json({
        ...pool,
        members
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pool details" });
    }
  });

  // Create a custom pool (requires Soaring or Super tier)
  app.post(api.pools.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const reliability = await storage.getUserReliability(userId);
      
      if (!reliability || reliability.tier === "Starter") {
        return res.status(403).json({ message: "You must reach Soaring tier to create custom pools." });
      }

      // TODO: Add strict checking for how many they've created this week vs their limit

      const input = api.pools.create.input.parse(req.body);
      
      const newPool = await storage.createPool({
        ...input,
        creatorId: userId,
        isDefault: false,
        status: "pending",
        currentMembers: 1, // They join automatically
      });

      // Add creator as first member
      await storage.joinPool({
        poolId: newPool.id,
        userId: userId,
        payoutPosition: 1,
        basePosition: 1,
      });

      res.status(201).json(newPool);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      res.status(500).json({ message: "Failed to create pool" });
    }
  });

  // Join a pool
  app.post(api.pools.join.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const poolId = parseInt(req.params.id);
      
      if (isNaN(poolId)) return res.status(400).json({ message: "Invalid pool ID" });

      const pool = await storage.getPool(poolId);
      if (!pool) return res.status(404).json({ message: "Pool not found" });

      if (pool.status !== "pending") {
        return res.status(400).json({ message: "This pool is no longer accepting new members." });
      }
      
      if (pool.joinDeadline && isAfter(new Date(), pool.joinDeadline)) {
         return res.status(400).json({ message: "The join deadline for this pool has passed." });
      }

      const currentCount = await storage.getMemberCount(poolId);
      if (currentCount >= pool.maxMembers) {
        return res.status(400).json({ message: "This pool is already full." });
      }

      // Check if user is already in pool
      const activePools = await storage.getUserActivePools(userId);
      if (activePools.some(p => p.poolId === poolId)) {
         return res.status(400).json({ message: "You are already a member of this pool." });
      }

      // Check tier limits
      const reliability = await storage.getUserReliability(userId) || await storage.initializeUserReliability(userId);
      const maxJoins = reliability.tier === "Super" ? 2 : (reliability.tier === "Soaring" ? 4 : 2);
      
      // Basic check for MVP: just active pools count
      if (activePools.length >= maxJoins) {
        return res.status(403).json({ message: `Your current tier (${reliability.tier}) limits you to ${maxJoins} active pools.` });
      }

      // Determine Base Position
      const basePosition = currentCount + 1;
      let finalPosition = basePosition;

      // Apply Offset Rule for Anti-Stacking (Simplified for MVP based on active pool count)
      if (reliability.tier !== "Super") {
         const joinedThisWeekCount = activePools.length; // Approximation for MVP
         if (joinedThisWeekCount === 1) finalPosition += 2;
         else if (joinedThisWeekCount >= 2) finalPosition += 4;
      }
      
      // Ensure we don't push them past the max members
      if (finalPosition > pool.maxMembers) finalPosition = pool.maxMembers;

      const member = await storage.joinPool({
        poolId,
        userId,
        basePosition,
        payoutPosition: finalPosition,
      });

      // If pool is now full, trigger activation (simplified)
      if (currentCount + 1 >= pool.maxMembers) {
         await storage.updatePoolStatus(poolId, "active");
         
         // Generate payments logic would go here
         // ...
         
         // Auto-create more default pools if needed (Logic implementation would go here)
         // ...
      }

      res.status(200).json(member);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Failed to join pool" });
    }
  });

  return httpServer;
}

// Simple seeder to ensure we have default pools available
export async function seedDefaultPools() {
  const defaults = await storage.getDefaultPools();
  
  // We want at least 3 5-member and 2 7-member pools
  const fiveMemberCount = defaults.filter(p => p.maxMembers === 5).length;
  const sevenMemberCount = defaults.filter(p => p.maxMembers === 7).length;

  for (let i = fiveMemberCount; i < 3; i++) {
    await storage.createPool({
      name: `Starter Savings Pool (5) #${Math.floor(Math.random() * 1000)}`,
      maxMembers: 5,
      contributionAmount: 5000, // $50
      isDefault: true,
      payoutDayOfWeek: 5, // Friday
      payoutTime: "18:00",
      joinDeadline: addDays(new Date(), 7),
    });
  }

  for (let i = sevenMemberCount; i < 2; i++) {
    await storage.createPool({
      name: `Growth Savings Pool (7) #${Math.floor(Math.random() * 1000)}`,
      maxMembers: 7,
      contributionAmount: 10000, // $100
      isDefault: true,
      payoutDayOfWeek: 5, // Friday
      payoutTime: "18:00",
      joinDeadline: addDays(new Date(), 7),
    });
  }
}
