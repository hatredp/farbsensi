import { useQuery } from "@tanstack/react-query";
import { initFarcasterSDK, type FarcasterContext } from "@/lib/farcaster";
import { Card } from "@/components/ui/card";
import { Trophy, TrendingUp, Medal, Award, Star as StarIcon } from "lucide-react";
import { useState, useEffect } from "react";
import type { UserStats } from "@shared/schema";

export default function LeaderboardPage() {
  const [farcasterContext, setFarcasterContext] = useState<FarcasterContext | null>(null);

  useEffect(() => {
    async function loadContext() {
      const context = await initFarcasterSDK();
      setFarcasterContext(context);
    }
    loadContext();
  }, []);

  const user = farcasterContext?.user;

  // Fetch leaderboard
  const { data: leaderboard = [], isLoading } = useQuery<UserStats[]>({
    queryKey: ['/api/leaderboard'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Find user's position
  const userPosition = user?.fid 
    ? leaderboard.findIndex((stats) => stats.fid === user.fid) + 1 
    : 0;

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <p className="text-secondary-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 mx-auto max-w-md">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold mb-2" data-testid="text-leaderboard-title">
            Leaderboard
          </h1>
          <p className="text-sm text-secondary-foreground">
            Top users by current streak
          </p>
        </div>

        {userPosition > 0 && (
          <Card className="p-4 bg-primary/5 border-primary/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Trophy className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-secondary-foreground">Your Rank</p>
                  <p className="text-2xl font-bold" data-testid="text-user-rank">
                    #{userPosition}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-secondary-foreground">Current Streak</p>
                <p className="text-2xl font-bold text-primary">
                  {leaderboard[userPosition - 1]?.currentStreak || 0}
                </p>
              </div>
            </div>
          </Card>
        )}

        <Card className="p-6">
          {isLoading ? (
            <div className="py-8 text-center">
              <p className="text-sm text-secondary-foreground">Loading rankings...</p>
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-secondary-foreground">
                No rankings yet. Start checking in to appear here!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {leaderboard.map((stats, index) => {
                const isCurrentUser = stats.fid === user?.fid;
                const rank = index + 1;
                
                return (
                  <div
                    key={stats.fid}
                    className={`flex items-center gap-4 p-3 rounded-lg ${
                      isCurrentUser 
                        ? 'bg-primary/10 border border-primary/20' 
                        : 'bg-muted'
                    }`}
                    data-testid={`leaderboard-row-${stats.fid}`}
                  >
                    <div className="w-8 flex items-center justify-center">
                      {rank === 1 && (
                        <Trophy className="h-5 w-5 text-yellow-500" />
                      )}
                      {rank === 2 && (
                        <Medal className="h-5 w-5 text-gray-400" />
                      )}
                      {rank === 3 && (
                        <Award className="h-5 w-5 text-amber-600" />
                      )}
                      {rank > 3 && (
                        <span className="text-secondary-foreground font-medium">
                          {rank}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`font-medium truncate ${
                        isCurrentUser ? 'text-primary' : ''
                      }`}>
                        {stats.displayName}
                      </p>
                      <p className="text-xs text-secondary-foreground truncate">
                        @{stats.username}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <TrendingUp className="h-4 w-4 text-primary" />
                        <span className="font-bold text-lg">{stats.currentStreak}</span>
                      </div>
                      <p className="text-xs text-secondary-foreground">
                        {stats.totalCheckIns} total
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="text-center text-sm text-tertiary-foreground space-y-1">
          <p>Rankings update in real-time</p>
          <p>Keep your streak going to climb higher!</p>
        </div>
      </div>
    </div>
  );
}
