"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { inputClass } from "@/components/ui/form-field";

type Option = { membershipId: string; name: string; flatLabel: string };
type Selected = { id: string; label: string };

type Props = { defaultId?: string; defaultLabel?: string; error?: string };

export function ResidentCombobox({ defaultId, defaultLabel, error }: Props) {
  const inputId = useId();
  const listId = useId();
  const [selected, setSelected] = useState<Selected | null>(defaultId && defaultLabel ? { id: defaultId, label: defaultLabel } : null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (selected || query.trim().length < 1) {
      setResults([]);
      setSearched(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetch(`/api/receiving/residents?query=${encodeURIComponent(query.trim())}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error("search failed");
        const data = (await res.json()) as { residents: Option[] };
        setResults(data.residents);
        setSearched(true);
        setActive(0);
        setOpen(true);
      } catch {
        if (!ctrl.signal.aborted) setFailed(true);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, selected]);

  const choose = (r: Option) => {
    setSelected({ id: r.membershipId, label: `${r.name} · Flat ${r.flatLabel}` });
    setOpen(false);
    setQuery("");
    setResults([]);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      const pick = results[active];
      if (open && pick) {
        e.preventDefault();
        choose(pick);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium">
        Resident or flat
      </label>
      <input type="hidden" name="residentMembershipId" value={selected?.id ?? ""} />
      <input type="hidden" name="residentLabel" value={selected?.label ?? ""} />

      {selected ? (
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-forest bg-tint-forest px-3 text-sm">
          <span className="min-w-0 truncate">{selected.label}</span>
          <button type="button" onClick={() => setSelected(null)} className="shrink-0 text-forest underline">
            Change
          </button>
        </div>
      ) : (
        <div className="relative">
          <input
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
            aria-invalid={error ? true : undefined}
            autoComplete="off"
            placeholder="Type a name or flat, e.g. A-101"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => results.length > 0 && setOpen(true)}
            onBlur={() => setOpen(false)}
            className={`${inputClass} ${error ? "border-danger" : ""}`}
          />
          {open ? (
            <ul id={listId} role="listbox" className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-line bg-surface shadow-md">
              {results.map((r, i) => (
                <li
                  key={r.membershipId}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(r);
                  }}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-sm ${i === active ? "bg-tint-forest" : ""}`}
                >
                  <span>{r.name}</span>
                  <span className="font-mono text-xs text-muted">{r.flatLabel}</span>
                </li>
              ))}
              {searched && results.length === 0 ? <li className="px-3 py-3 text-sm text-muted">No residents match that search.</li> : null}
            </ul>
          ) : null}
        </div>
      )}

      <p className="mt-1 text-xs text-muted" aria-live="polite">
        {loading ? "Searching…" : failed ? "Search is unavailable right now. Try again." : "Type a name or flat, then click the resident in the list to select them."}
      </p>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
