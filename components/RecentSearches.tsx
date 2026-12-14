// A short list of the trips the user searched for lately. Clicking one fills in the form again
// (it does not search by itself, so it costs no call to Transitous).

import { formatDate } from "@/lib/time";
import type { RecentSearch } from "@/lib/recentSearches";

interface Props {
  searches: RecentSearch[];
  onOpen: (search: RecentSearch) => void;
  onClearAll: () => void;
}

export default function RecentSearches({ searches, onOpen, onClearAll }: Props) {
  if (searches.length === 0) return null;
  return (
    <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="mb-2 flex items-center gap-3">
        <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Recent searches</h2>
        <button
          type="button"
          onClick={onClearAll}
          className="ml-auto text-xs text-zinc-500 underline hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          Forget these
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        {searches.map((search) => (
          <li key={search.query}>
            <button
              type="button"
              onClick={() => onOpen(search)}
              className="w-full rounded-lg px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <span className="block text-sm">{search.label}</span>
              {search.date && (
                <span className="block text-xs text-zinc-500">{formatDate(`${search.date}T12:00:00Z`, "UTC")}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
