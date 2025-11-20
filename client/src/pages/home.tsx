import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import CalendarHeader from "@/components/CalendarHeader";
import CalendarGrid from "@/components/CalendarGrid";
import UserHeader from "@/components/UserHeader";
import StatsPanel from "@/components/StatsPanel";
import { initFarcasterSDK, notifyReady, shareToFeed, type FarcasterContext } from "@/lib/farcaster";
import { Skeleton } from "@/components/ui/skeleton";
import type { CheckIn, UserStats } from "@shared/schema";
import {
  checkIfFidRegistered,
  registerFidWithWallet,
  recordCheckInTransaction,
  waitForTransactionConfirmation,
  getWalletAddress,
} from "@/lib/wallet";
import { formatLocalDate, parseLocalDate, getCurrentCheckInDate } from "@/lib/dateUtils";

export default function Home() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [loadingDate, setLoadingDate] = useState<string | undefined>();
  const [pendingDates, setPendingDates] = useState<Set<string>>(new Set());
  const [farcasterContext, setFarcasterContext] = useState<FarcasterContext | null>(null);
  const [justCheckedIn, setJustCheckedIn] = useState(false);
  const [lastCheckInDate, setLastCheckInDate] = useState<string>("");
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [hasProcessedReferral, setHasProcessedReferral] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const loadFarcaster = async () => {
      const context = await initFarcasterSDK();
      setFarcasterContext(context);
    };

    loadFarcaster();
    
    const storedRefCode = sessionStorage.getItem('referralCode');
    const processedFlag = sessionStorage.getItem('referralProcessed');
    
    if (storedRefCode) {
      setReferralCode(storedRefCode);
    }
    if (processedFlag === 'true') {
      setHasProcessedReferral(true);
    }
    
    const urlParams = new URLSearchParams(window.location.search);
    const refCode = urlParams.get('ref');
    
    if (refCode) {
      if (refCode !== storedRefCode) {
        setReferralCode(refCode);
        sessionStorage.setItem('referralCode', refCode);
        sessionStorage.removeItem('referralProcessed');
        setHasProcessedReferral(false);
        
        toast({
          title: "Referral code detected!",
          description: `You'll earn bonus points for your referrer when you check in.`,
        });
      }
      
      urlParams.delete('ref');
      const newSearch = urlParams.toString();
      const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : '') + window.location.hash;
      window.history.replaceState({}, '', newUrl);
    }
  }, []);

  useEffect(() => {
    if (farcasterContext) {
      notifyReady();
    }
  }, [farcasterContext]);

  useEffect(() => {
    const currentCheckInDate = formatLocalDate(getCurrentCheckInDate());
    const storedLastDate = localStorage.getItem('lastCheckInDate');
    
    if (storedLastDate && storedLastDate !== currentCheckInDate) {
      toast({
        title: "Check-in sudah reset!",
        description: "Check-in harian telah direset pada jam 7 pagi WIB. Silakan check-in sekarang!",
        duration: 10000,
      });
    }
    
    localStorage.setItem('lastCheckInDate', currentCheckInDate);
    
    const interval = setInterval(() => {
      const newCheckInDate = formatLocalDate(getCurrentCheckInDate());
      const lastDate = localStorage.getItem('lastCheckInDate');
      
      if (lastDate !== newCheckInDate) {
        localStorage.setItem('lastCheckInDate', newCheckInDate);
        
        toast({
          title: "Check-in sudah reset!",
          description: "Check-in harian telah direset pada jam 7 pagi WIB. Silakan check-in sekarang!",
          duration: 10000,
        });
      }
    }, 60000);
    
    return () => clearInterval(interval);
  }, [toast]);

  const fid = farcasterContext?.user?.fid || 0;

  const { data: checkIns = [], isLoading: isLoadingCheckIns } = useQuery<CheckIn[]>({
    queryKey: ["/api/check-ins", fid],
    enabled: fid > 0,
  });

  const { data: userStats } = useQuery<UserStats>({
    queryKey: [`/api/user-stats/${fid}`],
    enabled: fid > 0,
  });

  const checkInMutation = useMutation({
    mutationFn: async (data: { fid: number; username: string; checkInDate: string; txHash: string }) => {
      const response = await apiRequest("POST", `/api/check-ins`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/check-ins", fid] });
      queryClient.invalidateQueries({ queryKey: [`/api/user-stats/${fid}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/leaderboard"] });
    },
  });

  const handlePreviousMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
    );
  };

  const handleNextMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
    );
  };

  const handleCheckIn = async (date: Date) => {
    const dateKey = formatLocalDate(date);
    
    if (!farcasterContext?.user || farcasterContext.user.fid === 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please log in with Farcaster",
      });
      return;
    }
    
    setPendingDates(prev => new Set(prev).add(dateKey));
    setIsLoading(true);
    setLoadingDate(dateKey);

    try {
      const userFid = farcasterContext.user.fid;
      
      const walletAddress = await getWalletAddress();
      if (!walletAddress) {
        throw new Error("Wallet not connected. Please open this app in the Farcaster mobile client.");
      }

      const isRegistered = await checkIfFidRegistered(userFid);
      
      if (!isRegistered) {
        toast({
          title: "Registering wallet...",
          description: "This only needs to be done once for your FID.",
        });

        try {
          const registerHash = await registerFidWithWallet(userFid);
          const registerSuccess = await waitForTransactionConfirmation(registerHash);

          if (!registerSuccess) {
            throw new Error("Failed to register wallet. Please try again.");
          }

          toast({
            title: "Wallet registered!",
            description: "You can now check in.",
          });
        } catch (regError: any) {
          if (regError?.message?.includes("FID already registered")) {
            throw new Error("This FID is already registered to a different wallet. Please use the wallet that was originally registered.");
          }
          throw regError;
        }
      }

      toast({
        title: "Sending transaction...",
        description: "Please approve the transaction in your wallet.",
      });

      const txHash = await recordCheckInTransaction(userFid, dateKey);

      toast({
        title: "Waiting for confirmation...",
        description: "Transaction is being processed on the blockchain.",
      });

      const success = await waitForTransactionConfirmation(txHash);

      if (!success) {
        throw new Error("Transaction failed to confirm on blockchain");
      }

      await checkInMutation.mutateAsync({
        fid: userFid,
        username: farcasterContext.user.username || farcasterContext.user.displayName || "Anonymous",
        checkInDate: dateKey,
        txHash,
      });

      if (referralCode && !hasProcessedReferral) {
        try {
          const response = await apiRequest("POST", "/api/referrals", {
            referralCode,
            referredFid: userFid,
            referredUsername: farcasterContext.user.username || farcasterContext.user.displayName || "Anonymous",
          });
          
          if (response.ok) {
            setHasProcessedReferral(true);
            sessionStorage.setItem('referralProcessed', 'true');
            sessionStorage.removeItem('referralCode');
            toast({
              title: "Referral applied!",
              description: "Your referrer will receive 10 bonus points.",
            });
          } else {
            const errorData = await response.json();
            if (errorData.error) {
              if (errorData.error.includes("already been referred")) {
                setHasProcessedReferral(true);
                sessionStorage.setItem('referralProcessed', 'true');
                sessionStorage.removeItem('referralCode');
                toast({
                  title: "Already referred",
                  description: "You've already used a referral code before.",
                });
              } else {
                toast({
                  variant: "destructive",
                  title: "Referral failed",
                  description: errorData.error || "Unable to apply referral code.",
                });
              }
            }
          }
        } catch (refError: any) {
          console.error("Failed to process referral:", refError);
          toast({
            variant: "destructive",
            title: "Referral error",
            description: "Unable to connect to referral service. Please try again later.",
          });
        }
      }

      setJustCheckedIn(true);
      setLastCheckInDate(dateKey);

      toast({
        title: "Success!",
        description: `Check-in for ${date.toLocaleDateString("en-US", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })} has been saved to the blockchain.`,
      });
    } catch (error: any) {
      console.error("Check-in failed:", error);
      
      let errorMessage = "An error occurred while saving check-in.";
      
      if (error?.message?.includes("User rejected") || error?.message?.includes("User denied")) {
        errorMessage = "Transaction cancelled by user.";
      } else if (error?.message?.includes("Already checked in")) {
        errorMessage = "You have already checked in for this date.";
      } else if (error?.message?.includes("Not authorized for this FID")) {
        errorMessage = "This FID is registered to a different wallet. Please use the correct wallet.";
      } else if (error?.message?.includes("FID already registered")) {
        errorMessage = "This FID is already registered to a different wallet.";
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast({
        variant: "destructive",
        title: "Failed",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
      setLoadingDate(undefined);
      setPendingDates(prev => {
        const next = new Set(prev);
        next.delete(dateKey);
        return next;
      });
    }
  };

  const handleShareToFeed = async () => {
    // Calculate stats including the fresh check-in
    const baseStats = calculateStats();
    
    // Optimistically include the new check-in for accurate streak calculation
    const optimisticCheckIns = lastCheckInDate 
      ? [...checkIns, { checkInDate: lastCheckInDate } as CheckIn]
      : checkIns;
    
    // Recalculate with fresh data
    let currentStreak = baseStats.currentStreak;
    if (lastCheckInDate && optimisticCheckIns.length > 0) {
      const sortedDates = optimisticCheckIns
        .map((ci) => ci.checkInDate)
        .sort();
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      let tempStreak = 0;
      for (let i = sortedDates.length - 1; i >= 0; i--) {
        const date = parseLocalDate(sortedDates[i]);
        date.setHours(0, 0, 0, 0);
        const daysDiff = Math.floor(
          (today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (i === sortedDates.length - 1) {
          if (daysDiff <= 1) {
            currentStreak = 1;
            tempStreak = 1;
          }
        } else {
          const prevDate = parseLocalDate(sortedDates[i + 1]);
          prevDate.setHours(0, 0, 0, 0);
          const diff = Math.floor(
            (prevDate.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
          );

          if (diff === 1) {
            tempStreak++;
            if (daysDiff <= 1) {
              currentStreak = tempStreak;
            }
          } else {
            break;
          }
        }
      }
    }
    
    const streakText = currentStreak > 1 
      ? `${currentStreak} day streak` 
      : "my first day";
    
    const shareText = `Just checked in! ${streakText} on Daily Check-in`;
    const embedUrl = "https://farbsensi.replit.app";
    
    const success = await shareToFeed(shareText, embedUrl);
    
    if (success) {
      toast({
        title: "Opening composer...",
        description: "Share your progress with your followers!",
      });
      setJustCheckedIn(false);
    } else {
      toast({
        variant: "destructive",
        title: "Failed to open composer",
        description: "Please try again.",
      });
    }
  };

  const calculateStats = () => {
    if (!checkIns || checkIns.length === 0) {
      return { total: 0, currentStreak: 0, bestStreak: 0 };
    }

    const sortedDates = checkIns
      .map((ci) => ci.checkInDate)
      .sort();
    
    let currentStreak = 0;
    let bestStreak = 0;
    let tempStreak = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = sortedDates.length - 1; i >= 0; i--) {
      const date = parseLocalDate(sortedDates[i]);
      date.setHours(0, 0, 0, 0);
      const daysDiff = Math.floor(
        (today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (i === sortedDates.length - 1) {
        if (daysDiff <= 1) {
          currentStreak = 1;
          tempStreak = 1;
        }
      } else {
        const prevDate = parseLocalDate(sortedDates[i + 1]);
        prevDate.setHours(0, 0, 0, 0);
        const diff = Math.floor(
          (prevDate.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (diff === 1) {
          tempStreak++;
          if (daysDiff <= 1) {
            currentStreak = tempStreak;
          }
        } else {
          tempStreak = 1;
        }
      }

      bestStreak = Math.max(bestStreak, tempStreak);
    }

    return {
      total: checkIns.length,
      currentStreak,
      bestStreak,
    };
  };

  const stats = calculateStats();
  const checkedInDates = new Set(checkIns.map((ci) => ci.checkInDate));

  if (!farcasterContext || isLoadingCheckIns) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-md mx-auto py-6 space-y-6">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto p-4 py-6">
        <UserHeader
          username={farcasterContext.user?.displayName || farcasterContext.user?.username || "Anonymous"}
          fid={farcasterContext.user?.fid || 0}
          avatarUrl={farcasterContext.user?.pfpUrl}
          currentStreak={stats.currentStreak}
          totalCheckIns={stats.total}
          points={userStats?.points || 0}
        />

        <CalendarHeader
          currentMonth={currentMonth}
          onPreviousMonth={handlePreviousMonth}
          onNextMonth={handleNextMonth}
        />

        <CalendarGrid
          currentMonth={currentMonth}
          checkedInDates={checkedInDates}
          pendingDates={pendingDates}
          onCheckIn={handleCheckIn}
          isLoading={isLoading}
          loadingDate={loadingDate}
        />

        <StatsPanel
          totalCheckIns={stats.total}
          currentStreak={stats.currentStreak}
          bestStreak={stats.bestStreak}
        />

        {justCheckedIn && (
          <div className="mt-6 p-4 rounded-lg bg-card border border-border">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    viewBox="0 0 24 24" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="2" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    className="w-5 h-5 text-primary"
                  >
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-sm" data-testid="text-share-title">
                    Check-in successful!
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Share your progress with your followers
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleShareToFeed}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-primary text-primary-foreground font-medium text-sm hover-elevate active-elevate-2 transition-colors"
                  data-testid="button-share-feed"
                >
                  <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    viewBox="0 0 24 24" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="2" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    className="w-4 h-4"
                  >
                    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
                    <polyline points="16 6 12 2 8 6"/>
                    <line x1="12" y1="2" x2="12" y2="15"/>
                  </svg>
                  Share to Feed
                </button>
                <button
                  onClick={() => setJustCheckedIn(false)}
                  className="px-4 py-2.5 rounded-md text-sm font-medium text-muted-foreground hover-elevate active-elevate-2 transition-colors"
                  data-testid="button-dismiss-share"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
