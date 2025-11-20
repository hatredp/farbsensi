import { Button } from "@/components/ui/button";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatLocalDate, getCurrentCheckInDate } from "@/lib/dateUtils";

interface CalendarGridProps {
  currentMonth: Date;
  checkedInDates: Set<string>;
  pendingDates: Set<string>;
  onCheckIn: (date: Date) => void;
  isLoading?: boolean;
  loadingDate?: string;
}

export default function CalendarGrid({
  currentMonth,
  checkedInDates,
  pendingDates,
  onCheckIn,
  isLoading = false,
  loadingDate,
}: CalendarGridProps) {
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek };
  };

  const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentMonth);
  const today = getCurrentCheckInDate();

  const dayLabels = ["M", "T", "W", "T", "F", "S", "S"];

  const isToday = (date: Date) => {
    const check = new Date(date);
    check.setHours(0, 0, 0, 0);
    return check.getTime() === today.getTime();
  };

  const isPast = (date: Date) => {
    const check = new Date(date);
    check.setHours(0, 0, 0, 0);
    return check < today;
  };

  const isFuture = (date: Date) => {
    const check = new Date(date);
    check.setHours(0, 0, 0, 0);
    return check > today;
  };

  const getDateKey = (date: Date) => {
    return formatLocalDate(date);
  };

  const handleDateClick = (day: number) => {
    const date = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      day
    );
    const dateKey = getDateKey(date);
    const isCheckedIn = checkedInDates.has(dateKey);
    const isPending = pendingDates.has(dateKey);
    
    if ((!isPast(date) || isToday(date)) && !isCheckedIn && !isPending) {
      onCheckIn(date);
    }
  };

  const renderDayCell = (day: number | null, index: number) => {
    if (day === null) {
      return <div key={`empty-${index}`} className="min-h-[48px]" />;
    }

    const date = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      day
    );
    const dateKey = getDateKey(date);
    const isCheckedIn = checkedInDates.has(dateKey);
    const isPending = pendingDates.has(dateKey);
    const isTodayDate = isToday(date);
    const isPastDate = isPast(date) && !isTodayDate;
    const isFutureDate = isFuture(date);
    const isLoadingThis = isLoading && loadingDate === dateKey;

    return (
      <Button
        key={day}
        variant={isCheckedIn ? "default" : "outline"}
        className={cn(
          "min-h-[48px] aspect-square rounded-md relative flex items-center justify-center",
          isTodayDate && !isCheckedIn && "border-2 border-primary",
          isPastDate && !isCheckedIn && "opacity-40 cursor-not-allowed",
          isFutureDate && "cursor-not-allowed",
          isCheckedIn && "bg-primary text-primary-foreground cursor-default",
          isPending && "cursor-not-allowed"
        )}
        onClick={() => handleDateClick(day)}
        disabled={isPastDate || isFutureDate || isLoadingThis || isCheckedIn || isPending}
        data-testid={`button-date-${dateKey}`}
      >
        {isLoadingThis ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <>
            <span className="text-base font-medium">{day}</span>
            {isCheckedIn && (
              <Check className="h-4 w-4 absolute top-1 right-1" />
            )}
          </>
        )}
      </Button>
    );
  };

  const calendarDays = [];
  const adjustedStartDay = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1;
  
  for (let i = 0; i < adjustedStartDay; i++) {
    calendarDays.push(null);
  }
  
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-7 gap-2">
        {dayLabels.map((label, index) => (
          <div
            key={index}
            className="text-xs font-medium uppercase tracking-wide text-center text-muted-foreground"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {calendarDays.map((day, index) => renderDayCell(day, index))}
      </div>
    </div>
  );
}
