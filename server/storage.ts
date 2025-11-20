import { 
  type CheckIn, 
  type InsertCheckIn, 
  type Referral,
  type InsertReferral,
  type UserStats,
  type InsertUserStats,
  checkIns,
  referrals,
  userStats,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { drizzle } from "drizzle-orm/neon-serverless";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { eq, and, desc, sql } from "drizzle-orm";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

export interface IStorage {
  createCheckIn(checkIn: InsertCheckIn): Promise<CheckIn>;
  getCheckInsByFid(fid: number): Promise<CheckIn[]>;
  getCheckInByFidAndDate(fid: number, date: string): Promise<CheckIn | undefined>;
  isTransactionHashUsed(txHash: string): Promise<boolean>;
  
  // User stats operations
  createOrUpdateUserStats(stats: InsertUserStats): Promise<UserStats>;
  getUserStats(fid: number): Promise<UserStats | undefined>;
  getUserStatsByReferralCode(code: string): Promise<UserStats | undefined>;
  incrementUserPoints(fid: number, points: number): Promise<void>;
  updateUserStreaks(fid: number, currentStreak: number, longestStreak: number): Promise<void>;
  
  // Referral operations
  generateUniqueReferralCode(fid: number, username: string): Promise<string>;
  createReferral(referral: InsertReferral): Promise<Referral>;
  getReferralsByReferrerFid(fid: number): Promise<Referral[]>;
  getReferralByReferredFid(fid: number): Promise<Referral | undefined>;
  getReferralByCode(code: string): Promise<Referral | undefined>;
  
  // Leaderboard operations
  getLeaderboard(limit: number): Promise<UserStats[]>;
}

export class MemStorage implements IStorage {
  private checkIns: Map<string, CheckIn>;
  private usedTxHashes: Set<string>;
  private userStatsMap: Map<number, UserStats>;
  private referralsMap: Map<string, Referral>;

  constructor() {
    this.checkIns = new Map();
    this.usedTxHashes = new Set();
    this.userStatsMap = new Map();
    this.referralsMap = new Map();
  }

  async createCheckIn(insertCheckIn: InsertCheckIn): Promise<CheckIn> {
    if (insertCheckIn.txHash && this.usedTxHashes.has(insertCheckIn.txHash)) {
      throw new Error("Transaction hash already used");
    }

    const id = randomUUID();
    const checkIn: CheckIn = {
      ...insertCheckIn,
      id,
      txHash: insertCheckIn.txHash || null,
      createdAt: new Date(),
    };

    this.checkIns.set(id, checkIn);

    if (insertCheckIn.txHash) {
      this.usedTxHashes.add(insertCheckIn.txHash);
    }

    return checkIn;
  }

  async getCheckInsByFid(fid: number): Promise<CheckIn[]> {
    return Array.from(this.checkIns.values()).filter(
      (checkIn) => checkIn.fid === fid
    );
  }

  async getCheckInByFidAndDate(
    fid: number,
    date: string
  ): Promise<CheckIn | undefined> {
    return Array.from(this.checkIns.values()).find(
      (checkIn) => checkIn.fid === fid && checkIn.checkInDate === date
    );
  }

  async isTransactionHashUsed(txHash: string): Promise<boolean> {
    return this.usedTxHashes.has(txHash);
  }

  async generateUniqueReferralCode(fid: number, username: string = ''): Promise<string> {
    const cleanUsername = username ? username.toLowerCase().replace(/[^a-z0-9_.]/g, '') : '';
    
    let code: string;
    let attempts = 0;
    const maxAttempts = 10;
    
    do {
      const random = Math.random().toString(36).substring(2, 10);
      
      if (cleanUsername && cleanUsername.length >= 2) {
        code = `${cleanUsername}-${random}`;
      } else {
        code = random;
      }
      
      const existing = await this.getUserStatsByReferralCode(code);
      if (!existing) {
        return code;
      }
      
      attempts++;
    } while (attempts < maxAttempts);
    
    throw new Error("Failed to generate unique referral code");
  }

  async createOrUpdateUserStats(stats: InsertUserStats): Promise<UserStats> {
    const existing = this.userStatsMap.get(stats.fid);
    const userStat: UserStats = {
      fid: stats.fid,
      username: stats.username,
      displayName: stats.displayName,
      referralCode: stats.referralCode,
      points: stats.points ?? 0,
      totalCheckIns: stats.totalCheckIns ?? 0,
      currentStreak: stats.currentStreak ?? 0,
      longestStreak: stats.longestStreak ?? 0,
      updatedAt: new Date(),
    };
    this.userStatsMap.set(stats.fid, userStat);
    return userStat;
  }

  async getUserStats(fid: number): Promise<UserStats | undefined> {
    return this.userStatsMap.get(fid);
  }

  async getUserStatsByReferralCode(code: string): Promise<UserStats | undefined> {
    for (const stats of this.userStatsMap.values()) {
      if (stats.referralCode === code) {
        return stats;
      }
    }
    return undefined;
  }

  async incrementUserPoints(fid: number, points: number): Promise<void> {
    const stats = this.userStatsMap.get(fid);
    if (stats) {
      stats.points += points;
      stats.updatedAt = new Date();
    }
  }

  async updateUserStreaks(fid: number, currentStreak: number, longestStreak: number): Promise<void> {
    const stats = this.userStatsMap.get(fid);
    if (stats) {
      stats.currentStreak = currentStreak;
      stats.longestStreak = Math.max(stats.longestStreak, longestStreak);
      stats.totalCheckIns += 1;
      stats.updatedAt = new Date();
    }
  }

  async createReferral(insertReferral: InsertReferral): Promise<Referral> {
    const id = randomUUID();
    const referral: Referral = {
      ...insertReferral,
      id,
      createdAt: new Date(),
    };
    this.referralsMap.set(id, referral);
    return referral;
  }

  async getReferralsByReferrerFid(fid: number): Promise<Referral[]> {
    return Array.from(this.referralsMap.values()).filter(
      (referral) => referral.referrerFid === fid
    );
  }

  async getReferralByReferredFid(fid: number): Promise<Referral | undefined> {
    return Array.from(this.referralsMap.values()).find(
      (referral) => referral.referredFid === fid
    );
  }

  async getReferralByCode(code: string): Promise<Referral | undefined> {
    return Array.from(this.referralsMap.values()).find(
      (referral) => referral.referralCode === code
    );
  }

  async getLeaderboard(limit: number): Promise<UserStats[]> {
    return Array.from(this.userStatsMap.values())
      .sort((a, b) => b.currentStreak - a.currentStreak)
      .slice(0, limit);
  }
}

export class PostgresStorage implements IStorage {
  private db: ReturnType<typeof drizzle>;

  constructor(connectionString: string) {
    const pool = new Pool({ 
      connectionString,
    });
    this.db = drizzle(pool);
  }

  async createCheckIn(insertCheckIn: InsertCheckIn): Promise<CheckIn> {
    if (insertCheckIn.txHash) {
      const isUsed = await this.isTransactionHashUsed(insertCheckIn.txHash);
      if (isUsed) {
        throw new Error("Transaction hash already used");
      }
    }

    const [checkIn] = await this.db
      .insert(checkIns)
      .values(insertCheckIn)
      .returning();

    return checkIn;
  }

  async getCheckInsByFid(fid: number): Promise<CheckIn[]> {
    return await this.db
      .select()
      .from(checkIns)
      .where(eq(checkIns.fid, fid));
  }

  async getCheckInByFidAndDate(
    fid: number,
    date: string
  ): Promise<CheckIn | undefined> {
    const results = await this.db
      .select()
      .from(checkIns)
      .where(and(eq(checkIns.fid, fid), eq(checkIns.checkInDate, date)))
      .limit(1);

    return results[0];
  }

  async isTransactionHashUsed(txHash: string): Promise<boolean> {
    const results = await this.db
      .select()
      .from(checkIns)
      .where(eq(checkIns.txHash, txHash))
      .limit(1);

    return results.length > 0;
  }

  async generateUniqueReferralCode(fid: number, username: string = ''): Promise<string> {
    const cleanUsername = username ? username.toLowerCase().replace(/[^a-z0-9_.]/g, '') : '';
    
    let code: string;
    let attempts = 0;
    const maxAttempts = 10;
    
    do {
      const random = Math.random().toString(36).substring(2, 10);
      
      if (cleanUsername && cleanUsername.length >= 2) {
        code = `${cleanUsername}-${random}`;
      } else {
        code = random;
      }
      
      const existing = await this.getUserStatsByReferralCode(code);
      if (!existing) {
        return code;
      }
      
      attempts++;
    } while (attempts < maxAttempts);
    
    throw new Error("Failed to generate unique referral code");
  }

  async createOrUpdateUserStats(stats: InsertUserStats): Promise<UserStats> {
    const existing = await this.getUserStats(stats.fid);
    
    if (existing) {
      const [updated] = await this.db
        .update(userStats)
        .set({ ...stats, updatedAt: sql`now()` })
        .where(eq(userStats.fid, stats.fid))
        .returning();
      return updated;
    } else {
      const [created] = await this.db
        .insert(userStats)
        .values(stats)
        .returning();
      return created;
    }
  }

  async getUserStats(fid: number): Promise<UserStats | undefined> {
    const results = await this.db
      .select()
      .from(userStats)
      .where(eq(userStats.fid, fid))
      .limit(1);

    return results[0];
  }

  async getUserStatsByReferralCode(code: string): Promise<UserStats | undefined> {
    const results = await this.db
      .select()
      .from(userStats)
      .where(eq(userStats.referralCode, code))
      .limit(1);

    return results[0];
  }

  async incrementUserPoints(fid: number, points: number): Promise<void> {
    await this.db
      .update(userStats)
      .set({ 
        points: sql`${userStats.points} + ${points}`,
        updatedAt: sql`now()`,
      })
      .where(eq(userStats.fid, fid));
  }

  async updateUserStreaks(fid: number, currentStreak: number, longestStreak: number): Promise<void> {
    await this.db
      .update(userStats)
      .set({ 
        currentStreak,
        longestStreak: sql`GREATEST(${userStats.longestStreak}, ${longestStreak})`,
        totalCheckIns: sql`${userStats.totalCheckIns} + 1`,
        updatedAt: sql`now()`,
      })
      .where(eq(userStats.fid, fid));
  }

  async createReferral(insertReferral: InsertReferral): Promise<Referral> {
    const [referral] = await this.db
      .insert(referrals)
      .values(insertReferral)
      .returning();

    return referral;
  }

  async getReferralsByReferrerFid(fid: number): Promise<Referral[]> {
    return await this.db
      .select()
      .from(referrals)
      .where(eq(referrals.referrerFid, fid));
  }

  async getReferralByReferredFid(fid: number): Promise<Referral | undefined> {
    const results = await this.db
      .select()
      .from(referrals)
      .where(eq(referrals.referredFid, fid))
      .limit(1);

    return results[0];
  }

  async getReferralByCode(code: string): Promise<Referral | undefined> {
    const results = await this.db
      .select()
      .from(referrals)
      .where(eq(referrals.referralCode, code))
      .limit(1);

    return results[0];
  }

  async getLeaderboard(limit: number): Promise<UserStats[]> {
    return await this.db
      .select()
      .from(userStats)
      .orderBy(desc(userStats.currentStreak), desc(userStats.totalCheckIns))
      .limit(limit);
  }
}

export const storage = process.env.DATABASE_URL
  ? new PostgresStorage(process.env.DATABASE_URL)
  : new MemStorage();
