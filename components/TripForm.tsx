"use client";

// Start and destination for a trip. Searching for connections comes in phase 2.

import { useState } from "react";
import type { Station } from "@/lib/transitous/types";
import StationSearch from "./StationSearch";

export default function TripForm() {
  const [from, setFrom] = useState<Station | null>(null);
  const [to, setTo] = useState<Station | null>(null);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-col gap-4 md:flex-row">
        <StationSearch label="From" placeholder="e.g. Stockholm" value={from} onChange={setFrom} />
        <StationSearch label="To" placeholder="e.g. Berlin" value={to} onChange={setTo} />
      </div>
      {from && to && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {from.name} → {to.name}. Searching for connections is coming soon.
        </p>
      )}
    </section>
  );
}
