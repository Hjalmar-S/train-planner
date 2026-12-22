"use client";

// A text field with a dropdown of matching train stations.
// It asks our own /api/stations (never Transitous directly) after a short pause in typing.

import { useEffect, useId, useRef, useState } from "react";
import type { Station } from "@/lib/transitous/types";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

/** Answers we already got in this browser tab, so typing back and forth costs no new requests. */
const resultCache = new Map<string, Station[]>();

type Status = "idle" | "loading" | "done" | "error";

interface Props {
  label: string;
  placeholder?: string;
  value: Station | null;
  onChange: (station: Station | null) => void;
}

export function stationSubtitle(station: Station): string {
  return [station.area, station.country].filter(Boolean).join(", ");
}

export default function StationSearch({ label, placeholder, value, onChange }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const [text, setText] = useState(value?.name ?? "");
  const [results, setResults] = useState<Station[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const abortRef = useRef<AbortController | null>(null);

  const query = text.trim().toLowerCase();
  // Don't search again for the name of the station that is already chosen.
  const shouldSearch = query.length >= MIN_CHARS && !(value && value.name === text);

  useEffect(() => {
    if (!shouldSearch) return;

    const cached = resultCache.get(query);
    const timer = setTimeout(
      async () => {
        if (cached) {
          setResults(cached);
          setStatus("done");
          return;
        }
        abortRef.current?.abort(); // forget older, slower requests
        const controller = new AbortController();
        abortRef.current = controller;
        setStatus("loading");
        try {
          const res = await fetch(`/api/stations?q=${encodeURIComponent(query)}`, {
            signal: controller.signal,
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Station search failed.");
          resultCache.set(query, data.stations);
          setResults(data.stations);
          setStatus("done");
        } catch (error) {
          if (controller.signal.aborted) return;
          setErrorMessage(error instanceof Error ? error.message : "Station search failed.");
          setStatus("error");
        }
      },
      cached ? 0 : DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [query, shouldSearch]);

  function choose(station: Station) {
    onChange(station);
    setText(station.name);
    setOpen(false);
    setHighlighted(-1);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlighted((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && open && highlighted >= 0 && results[highlighted]) {
      event.preventDefault();
      choose(results[highlighted]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && shouldSearch;

  return (
    <div className="relative w-full">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setHighlighted(-1);
          if (value) onChange(null); // editing the text clears the chosen station
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-zinc-700"
      />
      {value && (
        <p className="mt-1 text-xs text-zinc-500">{stationSubtitle(value)}</p>
      )}

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-10 mt-1 max-h-80 w-full overflow-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
        >
          {status === "loading" && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-zinc-500">Searching…</li>
          )}
          {status === "error" && <li className="px-3 py-2 text-sm text-red-600">{errorMessage}</li>}
          {status === "done" && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-zinc-500">No stations found.</li>
          )}
          {status !== "error" &&
            results.map((station, index) => (
              <li
                key={station.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === highlighted}
                // onMouseDown instead of onClick, so it runs before the input loses focus
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(station);
                }}
                onMouseEnter={() => setHighlighted(index)}
                className={`cursor-pointer px-3 py-2 ${index === highlighted ? "bg-zinc-100 dark:bg-zinc-800" : ""}`}
              >
                <div className="text-sm font-medium">
                  {station.name}
                  {station.main && (
                    <span className="ml-2 rounded bg-zinc-200 px-1.5 py-0.5 text-xs font-normal text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                      Main station
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-500">{stationSubtitle(station)}</div>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
