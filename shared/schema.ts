import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const checkIns = pgTable("check_ins", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fid: integer("fid").notNull(),
  username: text("username").notNull(),
  checkInDate: text("check_in_date").notNull(),
  txHash: text("tx_hash"),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
}, (table) => ({
  fidIdx: index("check_ins_fid_idx").on(table.fid),
}));

export const referrals = pgTable("referrals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  referrerFid: integer("referrer_fid").notNull(),
  referredFid: integer("referred_fid").notNull(),
  referralCode: text("referral_code").notNull(),
  createdAt: timestamp("created_at").notNull().default(sql`now()`),
}, (table) => ({
  referrerIdx: index("referrals_referrer_fid_idx").on(table.referrerFid),
  referredIdx: index("referrals_referred_fid_idx").on(table.referredFid),
  codeIdx: index("referrals_code_idx").on(table.referralCode),
}));

export const userStats = pgTable("user_stats", {
  fid: integer("fid").primaryKey(),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  points: integer("points").notNull().default(0),
  totalCheckIns: integer("total_check_ins").notNull().default(0),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  referralCode: text("referral_code").notNull().unique(),
  updatedAt: timestamp("updated_at").notNull().default(sql`now()`),
}, (table) => ({
  pointsIdx: index("user_stats_points_idx").on(table.points),
  streakIdx: index("user_stats_current_streak_idx").on(table.currentStreak),
  totalCheckInsIdx: index("user_stats_total_check_ins_idx").on(table.totalCheckIns),
}));

export const insertCheckInSchema = createInsertSchema(checkIns).omit({
  id: true,
  createdAt: true,
});

export const insertReferralSchema = createInsertSchema(referrals).omit({
  id: true,
  createdAt: true,
});

export const insertUserStatsSchema = createInsertSchema(userStats).omit({
  updatedAt: true,
});

export type InsertCheckIn = z.infer<typeof insertCheckInSchema>;
export type CheckIn = typeof checkIns.$inferSelect;
export type InsertReferral = z.infer<typeof insertReferralSchema>;
export type Referral = typeof referrals.$inferSelect;
export type InsertUserStats = z.infer<typeof insertUserStatsSchema>;
export type UserStats = typeof userStats.$inferSelect;
