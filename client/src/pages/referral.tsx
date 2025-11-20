import { useQuery } from "@tanstack/react-query";
import { initFarcasterSDK, type FarcasterContext } from "@/lib/farcaster";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Copy, Share2, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import type { Referral, UserStats } from "@shared/schema";

export default function ReferralPage() {
  const [farcasterContext, setFarcasterContext] = useState<FarcasterContext | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    async function loadContext() {
      const context = await initFarcasterSDK();
      setFarcasterContext(context);
    }
    loadContext();
  }, []);
  const [copiedCode, setCopiedCode] = useState(false);

  const user = farcasterContext?.user;

  // Fetch user's referral code
  const { data: referralData } = useQuery<{ referralCode: string; isNew: boolean }>({
    queryKey: ['/api/referral-code', user?.fid, user?.username || ''],
    queryFn: async () => {
      const username = user?.username || user?.displayName || '';
      const response = await fetch(`/api/referral-code/${user?.fid}?username=${encodeURIComponent(username)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch referral code');
      }
      return response.json();
    },
    enabled: !!user?.fid,
  });

  // Fetch user's referrals
  const { data: referrals = [] } = useQuery<Referral[]>({
    queryKey: ['/api/referrals', user?.fid],
    enabled: !!user?.fid,
  });

  // Fetch user stats for points display
  const { data: stats } = useQuery<UserStats>({
    queryKey: [`/api/user-stats/${user?.fid}`],
    enabled: !!user?.fid,
  });

  const handleCopyCode = async () => {
    if (referralData?.referralCode) {
      await navigator.clipboard.writeText(referralData.referralCode);
      setCopiedCode(true);
      toast({
        title: "Copied!",
        description: "Referral code copied to clipboard",
      });
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleShareReferral = () => {
    const appUrl = `https://farbsensi.replit.app/?ref=${referralData?.referralCode}`;
    const text = `Join me on Daily Check-in!\n\nTrack your daily habits on the blockchain.\n\n${appUrl}`;
    const url = `https://warpcast.com/~/compose?text=${encodeURIComponent(text)}&embeds[]=${encodeURIComponent(appUrl)}`;
    window.open(url, '_blank');
    
    toast({
      title: "Opening composer...",
      description: "Share your referral link with friends!",
    });
  };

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
          <h1 className="text-2xl font-semibold mb-2" data-testid="text-referral-title">
            Referral Program
          </h1>
          <p className="text-sm text-secondary-foreground">
            Earn points by inviting friends!
          </p>
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-secondary-foreground">Your Points</p>
              <p className="text-3xl font-bold" data-testid="text-points-balance">
                {stats?.points ?? 0}
              </p>
            </div>
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <p className="text-sm text-secondary-foreground mb-2">
              Earn 10 points for each friend who joins using your code
            </p>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">Your Referral Code</p>
            <div className="flex items-center gap-2">
              <code 
                className="flex-1 px-4 py-3 rounded-lg bg-muted font-mono text-lg"
                data-testid="text-referral-code"
              >
                {referralData?.referralCode || 'Loading...'}
              </code>
              <Button
                size="icon"
                variant="outline"
                onClick={handleCopyCode}
                data-testid="button-copy-code"
                disabled={!referralData?.referralCode}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <Button
            className="w-full"
            onClick={handleShareReferral}
            disabled={!referralData?.referralCode}
            data-testid="button-share-referral"
          >
            <Share2 className="mr-2 h-4 w-4" />
            Share on Farcaster
          </Button>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your Referrals</h2>
            <span className="text-sm text-secondary-foreground" data-testid="text-referral-count">
              {referrals.length} total
            </span>
          </div>

          {referrals.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-secondary-foreground">
                No referrals yet. Share your code to get started!
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {referrals.map((referral) => (
                <div
                  key={referral.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted"
                  data-testid={`referral-item-${referral.referredFid}`}
                >
                  <div>
                    <p className="font-medium">User #{referral.referredFid}</p>
                    <p className="text-xs text-secondary-foreground">
                      {new Date(referral.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-primary">+10 pts</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="text-center text-sm text-tertiary-foreground">
          <p>Share your code with friends on Farcaster to earn rewards!</p>
        </div>
      </div>
    </div>
  );
}
