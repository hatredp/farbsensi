import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCheckInSchema, insertReferralSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Farcaster manifest redirect
  app.get("/.well-known/farcaster.json", (req, res) => {
    res.redirect(307, "https://api.farcaster.xyz/miniapps/hosted-manifest/019a9708-907f-c634-17a6-d08ef3cb50ba");
  });

  // Get all check-ins for a user by FID
  app.get("/api/check-ins/:fid", async (req, res) => {
    try {
      const fid = parseInt(req.params.fid);
      
      if (isNaN(fid)) {
        return res.status(400).json({ error: "Invalid FID" });
      }

      const checkIns = await storage.getCheckInsByFid(fid);
      res.json(checkIns);
    } catch (error) {
      console.error("Error fetching check-ins:", error);
      res.status(500).json({ error: "Failed to fetch check-ins" });
    }
  });

  // Create a new check-in
  app.post("/api/check-ins", async (req, res) => {
    try {
      const parsed = insertCheckInSchema.parse(req.body);
      
      // Validate txHash is provided
      if (!parsed.txHash) {
        return res.status(400).json({
          error: "Transaction hash is required"
        });
      }

      // Check if this txHash has already been used globally
      const txHashUsed = await storage.isTransactionHashUsed(parsed.txHash);
      
      if (txHashUsed) {
        return res.status(400).json({
          error: "Transaction hash already used for another check-in"
        });
      }

      // Check if already checked in for this date
      const existing = await storage.getCheckInByFidAndDate(
        parsed.fid,
        parsed.checkInDate
      );

      if (existing) {
        return res.status(409).json({ 
          error: "Already checked in for this date",
          checkIn: existing 
        });
      }

      // Verify the transaction on blockchain
      const { verifyCheckInTransaction } = await import("./blockchain");
      const verification = await verifyCheckInTransaction(
        parsed.txHash,
        parsed.fid,
        parsed.checkInDate
      );

      if (!verification.isValid) {
        return res.status(400).json({
          error: "Invalid transaction",
          details: verification.error
        });
      }

      // Save to storage with verified transaction hash
      const checkIn = await storage.createCheckIn({
        ...parsed,
        txHash: parsed.txHash,
      });

      // Update user stats after check-in
      try {
        const allCheckIns = await storage.getCheckInsByFid(parsed.fid);
        
        // Calculate current streak (most recent consecutive days starting from today)
        const sortedCheckIns = allCheckIns
          .map(c => new Date(c.checkInDate))
          .sort((a, b) => b.getTime() - a.getTime()); // Newest first
        
        let currentStreak = 0;
        let longestStreak = 0;
        
        if (sortedCheckIns.length === 0) {
          // No check-ins yet
          currentStreak = 0;
          longestStreak = 0;
        } else {
          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          
          // Calculate current streak: only count if it extends to today or yesterday
          let streakCount = 0;
          let expectedDate = new Date(today);
          
          // Allow streak to extend from yesterday if today's check-in hasn't happened yet
          const mostRecent = sortedCheckIns[0];
          const mostRecentDate = new Date(mostRecent.getFullYear(), mostRecent.getMonth(), mostRecent.getDate());
          const daysSinceLastCheckIn = Math.floor((today.getTime() - mostRecentDate.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysSinceLastCheckIn <= 1) {
            // Streak is active - most recent check-in was today or yesterday
            for (const checkInDate of sortedCheckIns) {
              const checkDate = new Date(checkInDate.getFullYear(), checkInDate.getMonth(), checkInDate.getDate());
              const checkDateStr = checkDate.toISOString().split('T')[0];
              const expectedDateStr = expectedDate.toISOString().split('T')[0];
              
              if (checkDateStr === expectedDateStr) {
                streakCount++;
                // Move expected date back one day
                expectedDate = new Date(expectedDate);
                expectedDate.setDate(expectedDate.getDate() - 1);
              } else {
                // Gap found - stop counting current streak
                break;
              }
            }
            currentStreak = streakCount;
          } else {
            // Streak is broken - last check-in was more than 1 day ago
            currentStreak = 0;
          }
          
          // Calculate longest streak by finding the maximum consecutive run
          let tempStreak = 0;
          for (let i = 0; i < sortedCheckIns.length; i++) {
            if (i === 0) {
              tempStreak = 1;
            } else {
              const prevDate = sortedCheckIns[i - 1];
              const currDate = sortedCheckIns[i];
              const daysDiff = Math.floor((prevDate.getTime() - currDate.getTime()) / (1000 * 60 * 60 * 24));
              
              if (daysDiff === 1) {
                tempStreak++;
              } else {
                longestStreak = Math.max(longestStreak, tempStreak);
                tempStreak = 1;
              }
            }
          }
          longestStreak = Math.max(longestStreak, tempStreak);
        }

        // Create or update user stats
        let stats = await storage.getUserStats(parsed.fid);
        
        if (!stats) {
          // First check-in - create user stats
          const referralCode = await storage.generateUniqueReferralCode(parsed.fid, parsed.username);
          stats = await storage.createOrUpdateUserStats({
            fid: parsed.fid,
            username: parsed.username,
            displayName: parsed.username, // Will be updated later from Farcaster profile
            referralCode,
            points: 0,
            totalCheckIns: 1,
            currentStreak,
            longestStreak,
          });

          // Check if user was referred and award referrer bonus
          const referral = await storage.getReferralByReferredFid(parsed.fid);
          if (referral) {
            await storage.incrementUserPoints(referral.referrerFid, 10); // Award 10 points to referrer
          }
        } else {
          // Update existing stats
          // If this is the first check-in (totalCheckIns = 0), update username and increment totalCheckIns
          if (stats.totalCheckIns === 0) {
            // This is a placeholder created by the referral code endpoint - update it with user data
            await storage.createOrUpdateUserStats({
              fid: stats.fid,
              username: parsed.username,
              displayName: parsed.username,
              referralCode: stats.referralCode, // Keep existing referral code
              points: stats.points, // Keep existing points
              totalCheckIns: 1,
              currentStreak,
              longestStreak,
            });
            
            // Check if user was referred and award referrer bonus
            const referral = await storage.getReferralByReferredFid(parsed.fid);
            if (referral) {
              await storage.incrementUserPoints(referral.referrerFid, 10); // Award 10 points to referrer
            }
          } else {
            // Regular check-in - just update streaks
            await storage.updateUserStreaks(parsed.fid, currentStreak, longestStreak);
          }
        }
      } catch (error) {
        console.error("Error updating user stats:", error);
        // Don't fail the check-in if stats update fails
      }

      res.status(201).json(checkIn);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: "Invalid request data",
          details: error.errors 
        });
      }

      console.error("Error creating check-in:", error);
      res.status(500).json({ error: "Failed to create check-in" });
    }
  });

  // Get user stats
  app.get("/api/user-stats/:fid", async (req, res) => {
    try {
      const fid = parseInt(req.params.fid);
      
      if (isNaN(fid)) {
        return res.status(400).json({ error: "Invalid FID" });
      }

      const stats = await storage.getUserStats(fid);
      
      if (!stats) {
        return res.status(404).json({ error: "User stats not found" });
      }

      res.json(stats);
    } catch (error) {
      console.error("Error fetching user stats:", error);
      res.status(500).json({ error: "Failed to fetch user stats" });
    }
  });

  // Get or create user referral code
  app.get("/api/referral-code/:fid", async (req, res) => {
    try {
      const fid = parseInt(req.params.fid);
      const username = (req.query.username as string) || '';
      
      if (isNaN(fid)) {
        return res.status(400).json({ error: "Invalid FID" });
      }

      let stats = await storage.getUserStats(fid);
      
      if (!stats) {
        // User doesn't exist yet - create placeholder stats to reserve the referral code
        const referralCode = await storage.generateUniqueReferralCode(fid, username);
        
        // Create user stats with the code
        stats = await storage.createOrUpdateUserStats({
          fid,
          username: username || '',
          displayName: username || '',
          referralCode,
          points: 0,
          totalCheckIns: 0,
          currentStreak: 0,
          longestStreak: 0,
        });
        
        return res.json({ referralCode: stats.referralCode, isNew: true });
      }

      res.json({ referralCode: stats.referralCode, isNew: false });
    } catch (error) {
      console.error("Error fetching referral code:", error);
      res.status(500).json({ error: "Failed to fetch referral code" });
    }
  });

  // Get user's referrals
  app.get("/api/referrals/:fid", async (req, res) => {
    try {
      const fid = parseInt(req.params.fid);
      
      if (isNaN(fid)) {
        return res.status(400).json({ error: "Invalid FID" });
      }

      const referralsList = await storage.getReferralsByReferrerFid(fid);
      res.json(referralsList);
    } catch (error) {
      console.error("Error fetching referrals:", error);
      res.status(500).json({ error: "Failed to fetch referrals" });
    }
  });

  // Record a referral (when someone uses a referral code)
  app.post("/api/referrals", async (req, res) => {
    try {
      const { referredFid, referralCode } = req.body;
      
      if (!referredFid || typeof referredFid !== 'number') {
        return res.status(400).json({ error: "Valid referred FID is required" });
      }

      if (!referralCode || typeof referralCode !== 'string') {
        return res.status(400).json({ error: "Referral code is required" });
      }

      // Check if user was already referred
      const existingReferral = await storage.getReferralByReferredFid(referredFid);
      if (existingReferral) {
        return res.status(409).json({ 
          error: "User was already referred",
          referral: existingReferral 
        });
      }

      // Find the referrer by code
      const existingReferralByCode = await storage.getReferralByCode(referralCode);
      
      // If code doesn't exist in referrals table yet, extract FID from code format
      let referrerFid: number;
      
      if (existingReferralByCode) {
        referrerFid = existingReferralByCode.referrerFid;
      } else {
        // Extract FID from code format: REF{fid}{random}
        const match = referralCode.match(/^REF(\d+)/);
        if (!match) {
          return res.status(400).json({ error: "Invalid referral code format" });
        }
        referrerFid = parseInt(match[1]);
      }

      if (referrerFid === referredFid) {
        return res.status(400).json({ error: "Cannot refer yourself" });
      }

      // Create referral record
      const referral = await storage.createReferral({
        referrerFid,
        referredFid,
        referralCode,
      });

      res.status(201).json(referral);
    } catch (error) {
      console.error("Error creating referral:", error);
      res.status(500).json({ error: "Failed to create referral" });
    }
  });

  // Get leaderboard
  app.get("/api/leaderboard", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      
      if (limit < 1 || limit > 1000) {
        return res.status(400).json({ error: "Limit must be between 1 and 1000" });
      }

      const leaderboard = await storage.getLeaderboard(limit);
      res.json(leaderboard);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
  });

  // Recovery endpoint: Sync check-ins from blockchain to database
  app.post("/api/check-ins/recover", async (req, res) => {
    try {
      const { fid, fromBlock } = req.body;

      if (!fid || typeof fid !== 'number') {
        return res.status(400).json({ error: "Valid FID is required" });
      }

      if (fromBlock !== undefined && (typeof fromBlock !== 'number' || fromBlock < 0)) {
        return res.status(400).json({ error: "fromBlock must be a non-negative number" });
      }

      console.log(`[Recovery] Starting recovery for FID ${fid} from block ${fromBlock || 'default'}`);

      const { scanCheckInsFromBlockchain } = await import("./blockchain");
      
      // Scan blockchain for all check-ins for this FID
      const blockchainCheckIns = await scanCheckInsFromBlockchain(
        fid,
        fromBlock !== undefined ? BigInt(fromBlock) : undefined
      );

      console.log(`[Recovery] Found ${blockchainCheckIns.length} check-ins on blockchain for FID ${fid}`);

      const recovered: any[] = [];
      const skipped: any[] = [];
      const failed: any[] = [];

      for (const bcCheckIn of blockchainCheckIns) {
        try {
          // Check if this check-in already exists in database
          const existing = await storage.getCheckInByFidAndDate(
            bcCheckIn.fid,
            bcCheckIn.dateString
          );

          if (existing) {
            console.log(`[Recovery] Skipping ${bcCheckIn.dateString} - already in database`);
            skipped.push({
              date: bcCheckIn.dateString,
              reason: "Already exists in database"
            });
            continue;
          }

          // Check if txHash was already used
          const txHashUsed = await storage.isTransactionHashUsed(bcCheckIn.txHash);
          
          if (txHashUsed) {
            console.log(`[Recovery] Skipping ${bcCheckIn.dateString} - txHash already used`);
            skipped.push({
              date: bcCheckIn.dateString,
              reason: "Transaction hash already used"
            });
            continue;
          }

          // Get username from first check-in or use placeholder
          const username = recovered.length > 0 
            ? recovered[0].username 
            : `User_${fid}`;

          // Save to database
          const savedCheckIn = await storage.createCheckIn({
            fid: bcCheckIn.fid,
            username,
            checkInDate: bcCheckIn.dateString,
            txHash: bcCheckIn.txHash,
          });

          console.log(`[Recovery] ✅ Recovered check-in for ${bcCheckIn.dateString}`);
          recovered.push(savedCheckIn);
        } catch (error: any) {
          console.error(`[Recovery] Failed to recover ${bcCheckIn.dateString}:`, error);
          failed.push({
            date: bcCheckIn.dateString,
            error: error.message
          });
        }
      }

      const summary = {
        fid,
        total: blockchainCheckIns.length,
        recovered: recovered.length,
        skipped: skipped.length,
        failed: failed.length,
        details: {
          recovered: recovered.map(c => c.checkInDate),
          skipped,
          failed
        }
      };

      console.log(`[Recovery] Completed for FID ${fid}: ${recovered.length} recovered, ${skipped.length} skipped, ${failed.length} failed`);

      res.status(200).json(summary);
    } catch (error: any) {
      console.error("[Recovery] Error:", error);
      res.status(500).json({ 
        error: "Recovery failed",
        details: error.message 
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
