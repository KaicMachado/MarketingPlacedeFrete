import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Loader2, MapPin, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CityResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    state_code?: string;
  };
}

interface CityAutocompleteProps {
  label: string;
  placeholder?: string;
  value: string;
  onSelect: (city: CityResult) => void;
  onClear?: () => void;
}

function getCityLabel(r: CityResult) {
  const city = r.address?.city ?? r.address?.town ?? r.address?.village ?? "";
  const state = r.address?.state_code?.toUpperCase() ?? r.address?.state ?? "";
  if (city && state) return `${city}, ${state}`;
  // fallback: first two parts of display_name
  const parts = r.display_name.split(",").map(s => s.trim());
  return parts.slice(0, 2).join(", ");
}

export default function CityAutocomplete({ label, placeholder, value, onSelect, onClear }: CityAutocompleteProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<CityResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(!!value);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync external value
  useEffect(() => { if (value !== query) { setQuery(value); setSelected(!!value); } }, [value]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + ", Brasil")}&format=json&countrycodes=br&limit=7&addressdetails=1&featuretype=city`;
      const res = await fetch(url, { headers: { "Accept-Language": "pt-BR,pt;q=0.9" } });
      const data: CityResult[] = await res.json();
      // Filter only populated places
      setResults(data.filter(r =>
        r.address?.city || r.address?.town || r.address?.village || r.address?.state
      ).slice(0, 6));
      setOpen(true);
    } catch { setResults([]); }
    finally { setLoading(false); }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setQuery(q);
    setSelected(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(q), 400);
  };

  const handleSelect = (r: CityResult) => {
    const lbl = getCityLabel(r);
    setQuery(lbl);
    setSelected(true);
    setOpen(false);
    setResults([]);
    onSelect(r);
  };

  const handleClear = () => {
    setQuery("");
    setSelected(false);
    setResults([]);
    onClear?.();
  };

  return (
    <div ref={containerRef} className="relative">
      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">{label}</p>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
          {loading ? <Loader2 className="w-4 h-4 text-primary animate-spin" /> : <MapPin className={cn("w-4 h-4", selected ? "text-primary" : "text-muted-foreground/50")} />}
        </div>
        <input
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => { if (results.length > 0) setOpen(true); }}
          placeholder={placeholder ?? "Digite a cidade..."}
          className={cn(
            "w-full h-10 pl-9 pr-8 rounded-xl border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition",
            selected ? "border-primary/50 bg-primary/5" : "border-border",
          )}
        />
        {query && (
          <button onClick={handleClear} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground transition">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {open && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-card border border-border rounded-2xl shadow-2xl shadow-black/10 z-50 overflow-hidden">
          {results.map(r => {
            const lbl = getCityLabel(r);
            const parts = lbl.split(",");
            return (
              <button key={r.place_id} onClick={() => handleSelect(r)}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary/5 text-left transition border-b border-border/40 last:border-0">
                <MapPin className="w-4 h-4 text-primary/60 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-foreground">{parts[0]?.trim()}</p>
                  {parts[1] && <p className="text-xs text-muted-foreground">{parts.slice(1).join(",").trim()}</p>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
