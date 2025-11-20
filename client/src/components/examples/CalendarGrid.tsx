import { useState } from "react";
import CalendarGrid from "../CalendarGrid";

export default function CalendarGridExample() {
  const [checkedInDates, setCheckedInDates] = useState(
    new Set([
      "2025-11-15",
      "2025-11-16",
      "2025-11-17",
    ])
  );
  const [isLoading, setIsLoading] = useState(false);
  const [loadingDate, setLoadingDate] = useState<string | undefined>();

  const handleCheckIn = (date: Date) => {
    const dateKey = date.toISOString().split("T")[0];
    console.log("Check-in triggered for:", dateKey);
    
    setIsLoading(true);
    setLoadingDate(dateKey);
    
    setTimeout(() => {
      setCheckedInDates((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(dateKey)) {
          newSet.delete(dateKey);
        } else {
          newSet.add(dateKey);
        }
        return newSet;
      });
      setIsLoading(false);
      setLoadingDate(undefined);
    }, 1000);
  };

  return (
    <CalendarGrid
      currentMonth={new Date(2025, 10, 1)}
      checkedInDates={checkedInDates}
      onCheckIn={handleCheckIn}
      isLoading={isLoading}
      loadingDate={loadingDate}
    />
  );
}
