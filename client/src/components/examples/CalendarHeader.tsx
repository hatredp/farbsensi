import { useState } from "react";
import CalendarHeader from "../CalendarHeader";

export default function CalendarHeaderExample() {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const handlePrevious = () => {
    console.log("Previous month clicked");
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
    );
  };

  const handleNext = () => {
    console.log("Next month clicked");
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
    );
  };

  return (
    <CalendarHeader
      currentMonth={currentMonth}
      onPreviousMonth={handlePrevious}
      onNextMonth={handleNext}
    />
  );
}
