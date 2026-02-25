import { db } from "./db";
import { 
  pools, poolMembers, payments, userReliability, waitlist,
  type Pool, type InsertPool, type PoolMember, type InsertPoolMember,
  type UserReliability, type Payment, type InsertPayment,
  type WaitlistEntry, type InsertWaitlistEntry
} from "@shared/schema";
import { users, type User, type UpsertUser } from "@shared/models/auth";
import { eq, and, desc, asc, or, count, sum, inArray } from "drizzle-orm";

export interface IStorage {
  // Users (from Auth blueprint, extended if needed)
  getUser(id: string): Promise<User | undefined>;
  
  // Reliability
  getUserReliability(userId: string): Promise<UserReliability | undefined>;
  initializeUserReliability(userId: string): Promise<UserReliability>;
  updateUserScore(userId: string, scoreChange: number, completedPoolsChange?: number): Promise<UserReliability>;

  // Pools
  getPool(id: number): Promise<Pool | undefined>;
  getPoolsByStatus(status: string): Promise<Pool[]>;
  getDefaultPools(): Promise<Pool[]>;
  createPool(pool: InsertPool): Promise<Pool>;
  updatePoolStatus(id: number, status: string): Promise<Pool>;

  // Pool Members
  getPoolMembers(poolId: number): Promise<(PoolMember & { user: User })[]>;
  getUserActivePools(userId: string): Promise<(PoolMember & { pool: Pool })[]>;
  joinPool(member: InsertPoolMember): Promise<PoolMember>;
  getMemberCount(poolId: number): Promise<number>;

  // Payments
  getUserUpcomingPayments(userId: string): Promise<Payment[]>;
  createPayment(payment: InsertPayment): Promise<Payment>;

  // Waitlist
  addToWaitlist(entry: InsertWaitlistEntry): Promise<WaitlistEntry>;
  getWaitlistEntry(email: string): Promise<WaitlistEntry | undefined>;
  getWaitlistPosition(email: string): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  // --- Users ---
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  // --- Reliability ---
  async getUserReliability(userId: string): Promise<UserReliability | undefined> {
    const [rel] = await db.select().from(userReliability).where(eq(userReliability.userId, userId));
    return rel;
  }

  async initializeUserReliability(userId: string): Promise<UserReliability> {
    const [rel] = await db.insert(userReliability).values({
      userId,
      score: 100,
      tier: "Starter",
      completedPoolsCount: 0,
      isFrozen: false,
      activeDefaults: 0
    }).returning();
    return rel;
  }

  async updateUserScore(userId: string, scoreChange: number, completedPoolsChange = 0): Promise<UserReliability> {
    const current = await this.getUserReliability(userId);
    if (!current) throw new Error("Reliability record not found");

    const newScore = current.score + scoreChange;
    let newTier = current.tier;

    if (newScore >= 120) newTier = "Super";
    else if (newScore >= 110) newTier = "Soaring";
    else newTier = "Starter";

    const [updated] = await db.update(userReliability)
      .set({
        score: newScore,
        tier: newTier,
        completedPoolsCount: current.completedPoolsCount + completedPoolsChange,
        lastUpdated: new Date()
      })
      .where(eq(userReliability.userId, userId))
      .returning();
      
    return updated;
  }

  // --- Pools ---
  async getPool(id: number): Promise<Pool | undefined> {
    const [pool] = await db.select().from(pools).where(eq(pools.id, id));
    return pool;
  }

  async getPoolsByStatus(status: string): Promise<Pool[]> {
    return await db.select().from(pools).where(eq(pools.status, status)).orderBy(desc(pools.createdAt));
  }

  async getDefaultPools(): Promise<Pool[]> {
    return await db.select().from(pools)
      .where(and(eq(pools.isDefault, true), eq(pools.status, "pending")))
      .orderBy(asc(pools.createdAt));
  }

  async createPool(pool: InsertPool): Promise<Pool> {
    const [newPool] = await db.insert(pools).values(pool).returning();
    return newPool;
  }

  async updatePoolStatus(id: number, status: string): Promise<Pool> {
    const [updated] = await db.update(pools).set({ status }).where(eq(pools.id, id)).returning();
    return updated;
  }

  // --- Pool Members ---
  async getPoolMembers(poolId: number): Promise<(PoolMember & { user: User })[]> {
    const results = await db.select({
      member: poolMembers,
      user: users
    })
    .from(poolMembers)
    .innerJoin(users, eq(poolMembers.userId, users.id))
    .where(eq(poolMembers.poolId, poolId))
    .orderBy(asc(poolMembers.payoutPosition));

    return results.map(r => ({ ...r.member, user: r.user }));
  }

  async getUserActivePools(userId: string): Promise<(PoolMember & { pool: Pool })[]> {
    const results = await db.select({
      member: poolMembers,
      pool: pools
    })
    .from(poolMembers)
    .innerJoin(pools, eq(poolMembers.poolId, pools.id))
    .where(and(
      eq(poolMembers.userId, userId),
      inArray(pools.status, ["pending", "active"])
    ));

    return results.map(r => ({ ...r.member, pool: r.pool }));
  }

  async joinPool(member: InsertPoolMember): Promise<PoolMember> {
    return await db.transaction(async (tx) => {
      // 1. Create the member record
      const [newMember] = await tx.insert(poolMembers).values(member).returning();
      
      // 2. Increment the pool's currentMembers count
      const [pool] = await tx.select().from(pools).where(eq(pools.id, member.poolId));
      if (pool) {
        await tx.update(pools)
          .set({ currentMembers: pool.currentMembers + 1 })
          .where(eq(pools.id, member.poolId));
      }
      
      return newMember;
    });
  }

  async getMemberCount(poolId: number): Promise<number> {
    const [result] = await db.select({ count: count() }).from(poolMembers).where(eq(poolMembers.poolId, poolId));
    return Number(result.count);
  }

  // --- Payments ---
  async getUserUpcomingPayments(userId: string): Promise<Payment[]> {
    return await db.select().from(payments)
      .where(and(
        eq(payments.userId, userId),
        eq(payments.status, "pending"),
        eq(payments.type, "contribution")
      ))
      .orderBy(asc(payments.dueDate));
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const [newPayment] = await db.insert(payments).values(payment).returning();
    return newPayment;
  }

  // --- Waitlist ---
  async addToWaitlist(entry: InsertWaitlistEntry): Promise<WaitlistEntry> {
    const [newEntry] = await db.insert(waitlist).values(entry).returning();
    return newEntry;
  }

  async getWaitlistEntry(email: string): Promise<WaitlistEntry | undefined> {
    const [entry] = await db.select().from(waitlist).where(eq(waitlist.email, email));
    return entry;
  }

  async getWaitlistPosition(email: string): Promise<number> {
    const entry = await this.getWaitlistEntry(email);
    if (!entry) return -1;
    const [result] = await db
      .select({ count: count() })
      .from(waitlist)
      .where(eq(waitlist.id, entry.id));
    return entry.position;
  }
}

export const storage = new DatabaseStorage();
