import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { Loader2, MapPin, X, Building2, Search, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Mapa UF ──────────────────────────────────────────────────────────────────
const STATE_TO_UF: Record<string, string> = {
  "Acre": "AC", "Alagoas": "AL", "Amapá": "AP", "Amazonas": "AM",
  "Bahia": "BA", "Ceará": "CE", "Distrito Federal": "DF",
  "Espírito Santo": "ES", "Goiás": "GO", "Maranhão": "MA",
  "Mato Grosso": "MT", "Mato Grosso do Sul": "MS", "Minas Gerais": "MG",
  "Pará": "PA", "Paraíba": "PB", "Paraná": "PR", "Pernambuco": "PE",
  "Piauí": "PI", "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN",
  "Rio Grande do Sul": "RS", "Rondônia": "RO", "Roraima": "RR",
  "Santa Catarina": "SC", "São Paulo": "SP", "Sergipe": "SE",
  "Tocantins": "TO",
};

const UF_TO_STATE: Record<string, string> = Object.fromEntries(
  Object.entries(STATE_TO_UF).map(([k, v]) => [v, k])
);

// Cores por região
const UF_COLOR: Record<string, string> = {
  AC:"bg-emerald-100 text-emerald-700", AM:"bg-emerald-100 text-emerald-700",
  AP:"bg-emerald-100 text-emerald-700", PA:"bg-emerald-100 text-emerald-700",
  RO:"bg-emerald-100 text-emerald-700", RR:"bg-emerald-100 text-emerald-700",
  TO:"bg-emerald-100 text-emerald-700",
  AL:"bg-orange-100 text-orange-700", BA:"bg-orange-100 text-orange-700",
  CE:"bg-orange-100 text-orange-700", MA:"bg-orange-100 text-orange-700",
  PB:"bg-orange-100 text-orange-700", PE:"bg-orange-100 text-orange-700",
  PI:"bg-orange-100 text-orange-700", RN:"bg-orange-100 text-orange-700",
  SE:"bg-orange-100 text-orange-700",
  DF:"bg-blue-100 text-blue-700", GO:"bg-blue-100 text-blue-700",
  MS:"bg-blue-100 text-blue-700", MT:"bg-blue-100 text-blue-700",
  ES:"bg-violet-100 text-violet-700", MG:"bg-violet-100 text-violet-700",
  RJ:"bg-violet-100 text-violet-700", SP:"bg-violet-100 text-violet-700",
  PR:"bg-rose-100 text-rose-700", RS:"bg-rose-100 text-rose-700",
  SC:"bg-rose-100 text-rose-700",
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

// Destaca trechos que batem com a query
function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const q = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${q})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase()
          ? <mark key={i} className="bg-primary/20 text-primary font-bold rounded-sm px-px">{part}</mark>
          : <span key={i}>{part}</span>
      )}
    </>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function CityAutocomplete({
  label, placeholder, value, onSelect, onClear,
}: CityAutocompleteProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<CityResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(!!value);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [networkError, setNetworkError] = useState(false);

  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 0 });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Sync externa
  useEffect(() => {
    if (value !== query) { setQuery(value); setSelected(!!value); }
  }, [value]);

  // Calcular posição do dropdown (para portal) — usa fixed para evitar offset de scroll
  const updatePos = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setDropdownPos({
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
    });
  }, []);

  useEffect(() => {
    if (open) updatePos();
  }, [open, updatePos]);

  // Fechar ao clicar fora e reposicionar no scroll/resize
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current && !containerRef.current.contains(target)) {
        const portalEl = document.getElementById(`city-portal-${label}`);
        if (!portalEl?.contains(target)) {
          setOpen(false); setActiveIdx(-1);
        }
      }
    };
    const handleScroll = () => { if (open) updatePos(); };
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", updatePos);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [open, label, updatePos]);

  // Detecta se a query é uma UF (ex: "SP", "RJ")
  const queriedUF = useMemo(() => {
    const q = query.trim().toUpperCase();
    return UF_TO_STATE[q] ? q : null;
  }, [query]);

  const search = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 1) { setResults([]); setOpen(false); return; }
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    setLoading(true);
    setNetworkError(false);
    try {
      const url = `/api/cities/search?q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url, { signal: abortRef.current.signal });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const items: CityResult[] = await res.json();
      setResults(items);
      setOpen(items.length > 0);
      setActiveIdx(-1);
    } catch (e: any) {
      if (e.name !== "AbortError") {
        setResults([]); setOpen(false);
        setNetworkError(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setQuery(q);
    setSelected(false);
    setNetworkError(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(q), q.length <= 2 ? 150 : 240);
  };

  const handleSelect = (r: CityResult) => {
    setQuery(r.label);
    setSelected(true);
    setOpen(false);
    setResults([]);
    setActiveIdx(-1);
    onSelect(r);
  };

  const handleClear = () => {
    setQuery("");
    setSelected(false);
    setResults([]);
    setOpen(false);
    setActiveIdx(-1);
    onClear?.();
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIdx >= 0) handleSelect(results[activeIdx]);
      else if (results.length === 1) handleSelect(results[0]);
    } else if (e.key === "Escape") {
      setOpen(false); setActiveIdx(-1);
    }
  };

  // Scroll automático no item ativo
  useEffect(() => {
    if (activeIdx < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIdx] as HTMLElement;
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIdx]);

  const showSuggestion = open && results.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5">
        {label}
      </p>
      <div className="relative">
        {/* Ícone esquerdo */}
        <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10">
          {loading
            ? <Loader2 className="w-4 h-4 text-primary animate-spin" />
            : selected
              ? <MapPin className="w-4 h-4 text-primary" />
              : <Search className="w-4 h-4 text-muted-foreground/50" />}
        </div>

        <input
          ref={inputRef}
          type="search"
          value={query}
          autoComplete="new-password"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={handleChange}
          onFocus={() => { if (results.length > 0) setOpen(true); }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? "Digite a cidade ou UF..."}
          aria-autocomplete="list"
          aria-expanded={showSuggestion}
          aria-activedescendant={activeIdx >= 0 ? `city-opt-${activeIdx}` : undefined}
          role="combobox"
          className={cn(
            "w-full h-11 pl-9 pr-8 rounded-xl border bg-background text-sm font-medium text-foreground",
            "placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition",
            selected ? "border-primary/60 bg-primary/5" : "border-border",
          )}
        />

        {/* Limpar */}
        {query && (
          <button
            onClick={handleClear}
            aria-label="Limpar"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground/50 hover:text-foreground transition">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Dica de busca por UF */}
      {!selected && query.length === 0 && (
        <p className="text-[10px] text-muted-foreground/50 mt-1 ml-1">
          Digite cidade, ex: "Campinas" ou sigla do estado "SP"
        </p>
      )}
      {!selected && queriedUF && (
        <p className="text-[10px] text-primary/70 mt-1 ml-1">
          Buscando cidades em <strong>{UF_TO_STATE[queriedUF]}</strong>...
        </p>
      )}

      {/* Portal único — todos os estados do dropdown em um único container estável */}
      {createPortal(
        <div id={`city-portal-${label}`}>
          {/* Dropdown principal */}
          <div
            style={{
              position: "fixed",
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              zIndex: 9999,
              opacity: showSuggestion ? 1 : 0,
              transform: showSuggestion ? "translateY(0) scale(1)" : "translateY(-4px) scale(0.98)",
              pointerEvents: showSuggestion ? "auto" : "none",
              transition: "opacity 0.12s ease, transform 0.12s ease",
              visibility: dropdownPos.width > 0 ? "visible" : "hidden",
            }}
            className="bg-card border border-border rounded-2xl shadow-2xl shadow-black/10 overflow-hidden"
            role="listbox">
            {showSuggestion && (
              <div>
                <div className="px-3 py-2 border-b border-border/60 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    {results.length} cidade{results.length !== 1 ? "s" : ""} encontrada{results.length !== 1 ? "s" : ""}
                  </span>
                  <span className="text-[10px] text-muted-foreground/50">↑↓ Enter para selecionar</span>
                </div>
                <div ref={listRef} className="max-h-64 overflow-y-auto">
                  {results.map((r, i) => {
                    const isActive = i === activeIdx;
                    const ufColor = UF_COLOR[r.uf] ?? "bg-primary/10 text-primary";
                    return (
                      <button
                        key={`${r.label}-${i}`}
                        id={`city-opt-${i}`}
                        role="option"
                        aria-selected={isActive}
                        onClick={() => handleSelect(r)}
                        onMouseEnter={() => setActiveIdx(i)}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-2.5 text-left transition border-b border-border/30 last:border-0",
                          isActive ? "bg-primary/8 dark:bg-primary/15" : "hover:bg-muted/50",
                        )}>
                        <div className={cn(
                          "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition",
                          isActive ? "bg-primary text-white" : "bg-muted text-muted-foreground",
                        )}>
                          <Building2 className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn("text-sm font-semibold truncate", isActive ? "text-primary" : "text-foreground")}>
                            <HighlightMatch text={r.cityName} query={query.replace(/,.*/, "").trim()} />
                          </p>
                          <p className="text-xs text-muted-foreground truncate mt-px">
                            <HighlightMatch text={r.stateName} query={query} />
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {r.uf && (
                            <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", ufColor)}>
                              {r.uf}
                            </span>
                          )}
                          {isActive && <ChevronRight className="w-3.5 h-3.5 text-primary" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Estado: carregando */}
          {loading && !showSuggestion && query.length >= 1 && (
            <div style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 9999 }}
              className="bg-card border border-border rounded-2xl shadow-xl px-4 py-3 flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
              <p className="text-sm text-muted-foreground">Buscando cidades...</p>
            </div>
          )}

          {/* Estado: sem resultado */}
          {!loading && !networkError && open && results.length === 0 && query.length >= 2 && (
            <div style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 9999 }}
              className="bg-card border border-border rounded-2xl shadow-xl px-4 py-3 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground shrink-0" />
              <p className="text-sm text-muted-foreground">Nenhuma cidade encontrada para &ldquo;<strong>{query}</strong>&rdquo;</p>
            </div>
          )}

          {/* Estado: erro de rede */}
          {networkError && query.length >= 1 && (
            <div style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 9999 }}
              className="bg-amber-50 border border-amber-200 rounded-2xl shadow-xl px-4 py-3 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <p className="text-sm text-amber-800 font-semibold">Busca indisponível no momento</p>
                <p className="text-xs text-amber-700">Digite a cidade e preencha a distância manualmente</p>
              </div>
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
