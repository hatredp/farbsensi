import { Card } from "@/components/ui/card";

interface StatsPanelProps {
  totalCheckIns: number;
  currentStreak: number;
  bestStreak: number;
}

export default function StatsPanel({
  totalCheckIns,
  currentStreak,
  bestStreak,
}: StatsPanelProps) {
  return (
    <div className="grid grid-cols-3 gap-4 mt-6">
      <Card className="p-4 text-center">
        <p className="text-2xl font-semibold" data-testid="stat-total">
          {totalCheckIns}
        </p>
        <p className="text-xs text-muted-foreground mt-1">Total</p>
      </Card>
      <Card className="p-4 text-center">
        <p className="text-2xl font-semibold" data-testid="stat-current">
          {currentStreak}
        </p>
        <p className="text-xs text-muted-foreground mt-1">Current</p>
      </Card>
      <Card className="p-4 text-center">
        <p className="text-2xl font-semibold" data-testid="stat-best">
          {bestStreak}
        </p>
        <p className="text-xs text-muted-foreground mt-1">Best</p>
      </Card>
    </div>
  );
}
