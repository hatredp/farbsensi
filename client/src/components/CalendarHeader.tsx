import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CalendarHeaderProps {
  currentMonth: Date;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
}

export default function CalendarHeader({
  currentMonth,
  onPreviousMonth,
  onNextMonth,
}: CalendarHeaderProps) {
  const monthYear = currentMonth.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex items-center justify-between mb-6" data-testid="calendar-header">
      <Button
        size="icon"
        variant="ghost"
        onClick={onPreviousMonth}
        data-testid="button-previous-month"
        aria-label="Bulan sebelumnya"
      >
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <h2 className="text-2xl font-semibold capitalize" data-testid="text-month-year">
        {monthYear}
      </h2>
      <Button
        size="icon"
        variant="ghost"
        onClick={onNextMonth}
        data-testid="button-next-month"
        aria-label="Bulan berikutnya"
      >
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
