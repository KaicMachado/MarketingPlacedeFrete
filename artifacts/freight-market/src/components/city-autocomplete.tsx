import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Loader2, MapPin, X, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

const STATE_TO_UF: Record<string, string> = {
  "Acre": "AC", "Alagoas": "AL", "Amapá": "AP", "Amazonas": "AM",
  "Bahia": "BA", "Ceará": "CE", "Distrito Federal": "DF",
  "Espírito Santo": "ES", "Goiás": "GO", "Maranhão": "MA",
  "Mato Grosso": "MT", "Mato Grosso do Sul": "MS", "Minas Gerais": "MG",
  "Pará": "PA", "Paraíba": "PB", "Paraná": "PR", "Pernambuco": "PE",
  "Piauí": "PI", "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN",
  "Rio Grande do Sul": "RS", "Rondônia": "RO", "Roraima": "RR",
  "Santa Catarina": "SC", "São Paulo": "SP", "Sergipe": "SE",
  "Tocantins": "TO"
};

export interface CityResult {
  lat: string;
  lon: string;
  label: string;
  cityName: string;
  stateName: string;
  uf: string;
}

interface CityAutocompleteProps {
  label: string;
  placeholder?: string;
  value: string;
  onSelect: (city: CityResult) => void;
  onClear?: () => void;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    city?: string;
    municipality?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
    osm_id?: number;
  };
}

function toUF(stateName?: string): string {
  if (!stateName) return "";
  return STATE_TO_UF[stateName] ?? stateName.slice(0, 2).toUpperCase();
}

function featureToResult(f: PhotonFeature): CityResult | null {
  const p = f.properties;
  if (p.countrycode?.toUpperCase() !== "BR") return null;
  const cityName = p.name ?? p.city ?? p.municipality ?? "";
  if (!cityName) return null;
  const stateName = p.state ?? "";
  const uf = toUF(stateName);
  const label = uf ? `${cityName}, ${uf}` : cityName;
  const [lng, lat] = f.geometry.coordinates;
  return {
    lat: String(lat),
    lon: String(lng),
    label,
    cityName,
    stateName,
    uf,
  };
}

export default function CityAutocomplete({ label, placeholder, value, onSelect, onClear }: CityAutocompleteProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<CityResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(!!value);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value !== query) { setQuery(value); setSelected(!!value); }
  }, [value]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); return; }
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    setLoading(true);
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lang=pt&limit=10&bbox=-73.9872,-33.7683,-34.7299,5.2718`;
      const res = await fetch(url, { signal: abortRef.current.signal });
      const data: { features: PhotonFeature[] } = await res.json();

      const seen = new Set<string>();
      const items: CityResult[] = [];
      for (const f of data.features ?? []) {
        const r = featureToResult(f);
        if (!r) continue;
        const t = f.properties.type?.toLowerCase() ?? "";
        if (!["city", "town", "village", "municipality", "borough", "suburb", "locality", "hamlet"].includes(t)) continue;
        if (seen.has(r.label)) continue;
        seen.add(r.label);
        items.push(r);
        if (items.length >= 6) break;
      }
      setResults(items);
      setOpen(true);
    } catch (e: any) {
      if (e.name !== "AbortError") setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setQuery(q);
    setSelected(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(q), 280);
  };

  const handleSelect = (r: CityResult) => {
    setQuery(r.label);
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
          {loading
            ? <Loader2 className="w-4 h-4 text-primary animate-spin" />
            : <MapPin className={cn("w-4 h-4", selected ? "text-primary" : "text-muted-foreground/50")} />}
        </div>
        <input
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => { if (results.length > 0) setOpen(true); }}
          placeholder={placeholder ?? "Digite a cidade..."}
          className={cn(
            "w-full h-11 pl-9 pr-8 rounded-xl border bg-background text-sm font-medium text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition",
            selected ? "border-primary/50 bg-primary/5" : "border-border",
          )}
        />
        {query && (
          <button onClick={handleClear} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground transition">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-card border border-border rounded-2xl shadow-2xl shadow-black/10 z-50 overflow-hidden">
          {results.map((r, i) => (
            <button key={`${r.label}-${i}`} onClick={() => handleSelect(r)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary/5 text-left transition border-b border-border/40 last:border-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Building2 className="w-3.5 h-3.5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{r.cityName}</p>
                <p className="text-xs text-muted-foreground">{r.stateName}{r.uf ? ` · ${r.uf}` : ""}</p>
              </div>
              {r.uf && (
                <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full shrink-0">
                  {r.uf}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
