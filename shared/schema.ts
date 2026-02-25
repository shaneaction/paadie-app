import { pgTable, text, serial, integer, boolean, timestamp, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";

// === TABLE DEFINITIONS ===

// Pools
export const pools = pgTable("pools", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  maxMembers: integer("max_members").notNull(), // 5 or 7 for default
  currentMembers: integer("current_members").notNull().default(0),
  contributionAmount: integer("contribution_amount").notNull(), // weekly amount in cents to avoid float math
  status: text("status").notNull().default("pending"), // pending, active, completed, cancelled
  isDefault: boolean("is_default").notNull().default(true),
  payoutDayOfWeek: integer("payout_day_of_week").notNull(), // 0-6 (Sunday-Saturday)
  payoutTime: text("payout_time").notNull(), // HH:MM format e.g. "18:00" for 6PM
  joinDeadline: timestamp("join_deadline"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  creatorId: varchar("creator_id").references(() => users.id), // null for auto-generated default pools
  createdAt: timestamp("created_at").defaultNow(),
});

// Pool Members (junction table for Users and Pools)
export const poolMembers = pgTable("pool_members", {
  id: serial("id").primaryKey(),
  poolId: integer("pool_id").notNull().references(() => pools.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  payoutPosition: integer("payout_position").notNull(), // their determined spot (1, 2, 3...)
  basePosition: integer("base_position").notNull(), // original spot before offset logic
  joinDate: timestamp("join_date").defaultNow(),
  status: text("status").notNull().default("active"), // active, defaulted
});

// Reliability Tracking
export const userReliability = pgTable("user_reliability", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id).unique(),
  score: integer("score").notNull().default(100),
  tier: text("tier").notNull().default("Starter"), // Starter, Soaring, Super
  completedPoolsCount: integer("completed_pools_count").notNull().default(0),
  isFrozen: boolean("is_frozen").notNull().default(false),
  activeDefaults: integer("active_defaults").notNull().default(0),
  lastUpdated: timestamp("last_updated").defaultNow(),
});

// Contributions/Payments (Mocked for MVP)
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  poolId: integer("pool_id").notNull().references(() => pools.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  amount: integer("amount").notNull(), // in cents
  type: text("type").notNull(), // "contribution", "payout"
  status: text("status").notNull().default("pending"), // pending, cleared, failed, grace, late
  dueDate: timestamp("due_date").notNull(),
  processedDate: timestamp("processed_date"),
  cycleNumber: integer("cycle_number").notNull(), // which week/cycle this is for
  createdAt: timestamp("created_at").defaultNow(),
});


// Waitlist
export const waitlist = pgTable("waitlist", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  referralCode: text("referral_code"),
  referredBy: text("referred_by"),
  position: serial("position"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWaitlistSchema = createInsertSchema(waitlist).omit({ id: true, createdAt: true, position: true });

export type WaitlistEntry = typeof waitlist.$inferSelect;
export type InsertWaitlistEntry = z.infer<typeof insertWaitlistSchema>;

// === RELATIONS ===
export const poolsRelations = relations(pools, ({ many, one }) => ({
  members: many(poolMembers),
  payments: many(payments),
  creator: one(users, {
    fields: [pools.creatorId],
    references: [users.id],
  }),
}));

export const poolMembersRelations = relations(poolMembers, ({ one }) => ({
  pool: one(pools, {
    fields: [poolMembers.poolId],
    references: [pools.id],
  }),
  user: one(users, {
    fields: [poolMembers.userId],
    references: [users.id],
  }),
}));

export const userReliabilityRelations = relations(userReliability, ({ one }) => ({
  user: one(users, {
    fields: [userReliability.userId],
    references: [users.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  pool: one(pools, {
    fields: [payments.poolId],
    references: [pools.id],
  }),
  user: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many, one }) => ({
  poolMemberships: many(poolMembers),
  payments: many(payments),
  reliability: one(userReliability, {
    fields: [users.id],
    references: [userReliability.userId]
  })
}));


// === BASE SCHEMAS ===
export const insertPoolSchema = createInsertSchema(pools).omit({ 
  id: true, 
  createdAt: true,
  currentMembers: true 
});

export const insertPoolMemberSchema = createInsertSchema(poolMembers).omit({
  id: true,
  joinDate: true,
  status: true
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
  processedDate: true
});

// === EXPLICIT API CONTRACT TYPES ===

// Base types
export type Pool = typeof pools.$inferSelect;
export type InsertPool = z.infer<typeof insertPoolSchema>;

export type PoolMember = typeof poolMembers.$inferSelect;
export type InsertPoolMember = z.infer<typeof insertPoolMemberSchema>;

export type UserReliability = typeof userReliability.$inferSelect;

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;

// Request types
export type CreatePoolRequest = InsertPool;
export type JoinPoolRequest = { poolId: number };

// Response types
export type PoolResponse = Pool & { 
  membersCount?: number;
  isJoined?: boolean;
};

export type PoolDetailsResponse = Pool & {
  members: (PoolMember & { user: { id: string; firstName: string | null; lastName: string | null; email: string | null; profileImageUrl: string | null } })[];
};

export type UserDashboardResponse = {
  reliability: UserReliability;
  activePools: (PoolMember & { pool: Pool })[];
  upcomingPayments: Payment[];
  tierInfo: {
    maxJoins: number;
    canCreate: boolean;
    offsetApplied: boolean;
  }
};