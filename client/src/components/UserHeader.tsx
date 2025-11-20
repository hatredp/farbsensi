import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Flame, Star } from "lucide-react";

interface UserHeaderProps {
  username: string;
  fid: number;
  avatarUrl?: string;
  currentStreak: number;
  totalCheckIns: number;
  points?: number;
}

export default function UserHeader({
  username,
  fid,
  avatarUrl,
  currentStreak,
  totalCheckIns,
  points = 0,
}: UserHeaderProps) {
  const initials = username
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Card className="p-4 mb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="h-10 w-10" data-testid="avatar-user">
            <AvatarImage src={avatarUrl} alt={username} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold" data-testid="text-username">
              {username}
            </p>
            <p className="text-sm text-muted-foreground" data-testid="text-fid">
              FID: {fid}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="flex items-center gap-1 justify-end">
              <Flame className="h-4 w-4 text-primary" />
              <p className="text-lg font-semibold" data-testid="text-streak">
                {currentStreak}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">Streak</p>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1 justify-end">
              <Star className="h-4 w-4 text-primary" />
              <p className="text-lg font-semibold" data-testid="text-points">
                {points}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">Points</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold" data-testid="text-total">
              {totalCheckIns}
            </p>
            <p className="text-xs text-muted-foreground">Total</p>
          </div>
        </div>
      </div>
    </Card>
  );
}
