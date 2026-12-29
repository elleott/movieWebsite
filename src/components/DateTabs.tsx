"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatDateParts } from "@/lib/theaters/dates";

export function DateTabs({
  dates,
  selectedDate,
  timeZone,
  basePath = "/",
}: {
  dates: string[];
  selectedDate: string;
  timeZone: string;
  /** Route the tabs belong to; defaults to the home page. */
  basePath?: string;
}) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const active = navRef.current?.querySelector('[aria-current="page"]');
    active?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [selectedDate]);

  return (
    <nav
      ref={navRef}
      aria-label="Choose a date"
      className="date-tabs flex gap-3 overflow-x-auto px-1 py-4"
    >
      {dates.map((date) => {
        const isActive = date === selectedDate;
        const { primaryLabel, secondaryLabel } = formatDateParts(date, timeZone);
        return (
          <Link
            key={date}
            href={`${basePath}?date=${date}`}
            aria-current={isActive ? "page" : undefined}
            className={`date-pill flex shrink-0 flex-col items-center px-5 py-2.5 leading-tight ${
              isActive ? "date-pill-active" : ""
            }`}
          >
            <span className="pixel-label text-[0.5rem]">{primaryLabel}</span>
            <span className="font-sans text-xs font-bold opacity-75">
              {secondaryLabel}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
