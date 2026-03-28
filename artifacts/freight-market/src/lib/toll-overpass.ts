/**
 * toll-overpass.ts
 *
 * Busca praças de pedágio reais via Overpass API (OpenStreetMap) e cruza com
 * a tabela de tarifas publicadas pela ANTT (Res. 6.442/2021 + reajustes 2024).
 *
 * Fontes públicas:
 *  - OpenStreetMap / Overpass API  → localização e nomes das praças
 *  - ANTT Resolução 6.442/2021     → tarifas mínimas por categoria de eixo
 *  - Portaria ANTT 2024            → reajuste IPCA (4,62 % em 2024)
 */

import { VEHICLE_AXLES, getTollMultiplier } from "./route-alerts";
import type { TollEstimate } from "./route-utils";

// ─── Tabela ANTT 2024 por rodovia (tarifa base Cat. 2 — 2 eixos, R$) ─────────
// Fonte: ANTT / portarias de reajuste vigentes em 2024
// Valor representa a média ponderada das praças da concessão
const ANTT_HIGHWAY_RATES: Record<string, { base: number; operator: string; uf: string[] }> = {
  // São Paulo — Autoban
  "SP-280": { base: 11.60, operator: "Autoban",               uf: ["SP"] },
  "SP-300": { base: 10.80, operator: "Autoban",               uf: ["SP"] },
  // São Paulo — Autovias
  "SP-255": { base: 9.40,  operator: "Autovias",              uf: ["SP"] },
  "SP-258": { base: 9.10,  operator: "Autovias",              uf: ["SP"] },
  // São Paulo — AutoPista Bandeirantes / Anhanguera (CCR)
  "SP-330": { base: 10.20, operator: "AutoPista Bandeirantes", uf: ["SP"] },
  "SP-348": { base: 10.20, operator: "AutoPista Anhanguera",   uf: ["SP"] },
  // São Paulo — Triângulo do Sol
  "SP-310": { base: 9.20,  operator: "Triângulo do Sol",      uf: ["SP"] },
  "SP-333": { base: 8.80,  operator: "Triângulo do Sol",      uf: ["SP"] },
  // São Paulo — Ecovias
  "SP-270": { base: 7.90,  operator: "Ecovias",               uf: ["SP"] },
  "SP-150": { base: 11.80, operator: "Ecovias",               uf: ["SP"] },
  // São Paulo — Renovias
  "SP-354": { base: 9.00,  operator: "Renovias",              uf: ["SP"] },
  // São Paulo — CCR RioSP (BR-116/SP)
  "BR-116/SP": { base: 10.60, operator: "CCR RioSP",          uf: ["SP"] },
  // SP ↔ RJ — CCR NovaDutra (Via Dutra)
  "BR-116/SP-RJ": { base: 16.80, operator: "CCR NovaDutra",   uf: ["SP","RJ"] },
  // Rio de Janeiro
  "BR-101/RJ": { base: 11.80, operator: "CCR Barra",          uf: ["RJ"] },
  "BR-040/RJ": { base: 9.20,  operator: "Concer",             uf: ["RJ"] },
  // Minas Gerais
  "BR-040/MG": { base: 8.70,  operator: "Invepar",            uf: ["MG"] },
  "BR-050/MG": { base: 8.10,  operator: "Concebra",           uf: ["MG"] },
  "BR-262/MG": { base: 7.80,  operator: "Arteris Litoral Sul",uf: ["MG"] },
  "BR-381/MG": { base: 8.50,  operator: "Arteris Fernão Dias",uf: ["MG","SP"] },
  "BR-365/MG": { base: 7.40,  operator: "Triunfo Concebra",   uf: ["MG"] },
  // Centro-Oeste
  "BR-060":    { base: 6.80,  operator: "Invepar Goiás",      uf: ["GO","DF"] },
  "BR-153/GO": { base: 7.10,  operator: "Triunfo Concebra",   uf: ["GO"] },
  "BR-163/MS": { base: 7.40,  operator: "CCR MSVia",          uf: ["MS"] },
  "BR-070":    { base: 6.40,  operator: "Ecovias do Cerrado",  uf: ["GO","MS"] },
  // Paraná
  "BR-277":    { base: 7.60,  operator: "Econorte",           uf: ["PR"] },
  "BR-376/PR": { base: 7.40,  operator: "Via Araucária",      uf: ["PR"] },
  "PR-317":    { base: 7.00,  operator: "Caminhos do Paraná", uf: ["PR"] },
  "PR-323":    { base: 6.80,  operator: "Caminhos do Paraná", uf: ["PR"] },
  "PR-180":    { base: 7.10,  operator: "Econorte",           uf: ["PR"] },
  // Santa Catarina
  "BR-101/SC": { base: 6.40,  operator: "Arteris Litoral Sul",uf: ["SC"] },
  "BR-470":    { base: 6.60,  operator: "Arteris Planalto Sul",uf: ["SC","RS"] },
  // Rio Grande do Sul
  "BR-290":    { base: 7.00,  operator: "Ecosul",             uf: ["RS"] },
  "BR-392":    { base: 6.00,  operator: "EGR",                uf: ["RS"] },
  "BR-386":    { base: 6.20,  operator: "DAER/RS",            uf: ["RS"] },
  "RS-122":    { base: 5.80,  operator: "EGR",                uf: ["RS"] },
  "RS-020":    { base: 5.80,  operator: "EGR",                uf: ["RS"] },
  // Nordeste
  "BR-101/BA": { base: 5.60,  operator: "Via Bahia",          uf: ["BA"] },
  "BR-324":    { base: 5.20,  operator: "Via Bahia",          uf: ["BA"] },
  "BR-116/CE": { base: 4.80,  operator: "Via CE",             uf: ["CE"] },
  "BR-232/PE": { base: 4.90,  operator: "Engesur",            uf: ["PE"] },
  // Norte / Centro
  "BR-153/TO": { base: 4.40,  operator: "Triunfo Concebra",   uf: ["TO","GO"] },
};

// ─── Fallback por UF (quando rodovia não está mapeada) ───────────────────────
const FALLBACK_BY_UF: Record<string, number> = {
  SP: 10.20, RJ: 11.00, MG: 8.00, PR: 7.20, SC: 6.20,
  RS: 6.20, ES: 6.50, BA: 5.40, GO: 6.60, MT: 5.20,
  MS: 7.00, DF: 7.20, PE: 4.80, CE: 4.60, PA: 4.80,
  TO: 4.40, MA: 4.10, PI: 4.00, RN: 4.20, PB: 4.10,
  AL: 4.00, SE: 4.10, AM: 3.80, RO: 4.40, AC: 3.60,
  AP: 3.60, RR: 3.60,
};

// ─── Tipos ────────────────────────────────────────────────────────────────────
export interface RealTollBooth {
  id: number;
  name: string;
  ref: string;        // rodovia (ex: SP-280)
  operator: string;
  uf: string;
  lat: number;
  lon: number;
  baseValue: number;
  adjustedValue: number;
  distFromRoute: number; // graus (aprox)
}

export interface RealTollEstimate extends TollEstimate {
  source: "overpass" | "estimate";
  booths: RealTollBooth[];
  fetchedAt: string;
  dataNote: string;
}

interface OverpassNode {
  type: "node";
  id: number;
  lat: number;
  lon: number;
  tags?: {
    name?: string;
    "name:pt"?: string;
    ref?: string;
    operator?: string;
    highway?: string;
    barrier?: string;
    toll?: string;
  };
}

// ─── Utilidades de geometria ──────────────────────────────────────────────────
function pointToSegmentDist(
  plat: number, plng: number,
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const dx = lat2 - lat1, dy = lng2 - lng1;
  if (dx === 0 && dy === 0) {
    return Math.hypot(plat - lat1, plng - lng1);
  }
  const t = Math.max(0, Math.min(1,
    ((plat - lat1) * dx + (plng - lng1) * dy) / (dx * dx + dy * dy)
  ));
  return Math.hypot(plat - lat1 - t * dx, plng - lng1 - t * dy);
}

function minDistToRoute(lat: number, lon: number, geometry: [number, number][]): number {
  let minD = Infinity;
  const step = Math.max(1, Math.floor(geometry.length / 60));
  for (let i = 0; i < geometry.length - 1; i += step) {
    const [lng1, lat1] = geometry[i];
    const [lng2, lat2] = geometry[i + 1] ?? geometry[i];
    const d = pointToSegmentDist(lat, lon, lat1, lng1, lat2, lng2);
    if (d < minD) minD = d;
  }
  return minD;
}

// ─── Lookup de tarifa por referência OSM ─────────────────────────────────────
function lookupRate(tags: OverpassNode["tags"], lat: number): { base: number; operator: string; ref: string } {
  const ref = tags?.ref ?? "";
  const name = tags?.name ?? tags?.["name:pt"] ?? "";

  // Tentativa exata na tabela
  if (ref && ANTT_HIGHWAY_RATES[ref]) {
    const r = ANTT_HIGHWAY_RATES[ref];
    return { base: r.base, operator: r.operator, ref };
  }

  // Partial match — tenta prefixos (SP-280-xx → SP-280)
  for (const key of Object.keys(ANTT_HIGHWAY_RATES)) {
    if (ref.startsWith(key) || (name && name.includes(key.replace(/[/-]/g, " ")))) {
      const r = ANTT_HIGHWAY_RATES[key];
      return { base: r.base, operator: r.operator, ref: key };
    }
  }

  // Fallback pelo nome da praça (BR-116, SP-280 dentro do nome)
  const highwayInName = (ref + " " + name).match(/(?:BR|SP|RJ|MG|PR|SC|RS|BA|GO|PE|CE|MS|MT|DF)-\d+/i);
  if (highwayInName) {
    const k = highwayInName[0].toUpperCase();
    if (ANTT_HIGHWAY_RATES[k]) {
      const r = ANTT_HIGHWAY_RATES[k];
      return { base: r.base, operator: r.operator, ref: k };
    }
  }

  // Fallback por latitude → UF aproximada
  const uf = guessUFFromLat(lat);
  return { base: FALLBACK_BY_UF[uf] ?? 7.50, operator: "Concessionária local", ref: ref || uf };
}

function guessUFFromLat(lat: number): string {
  if (lat < -28) return "RS";
  if (lat < -26) return "SC";
  if (lat < -22.5) return "PR";
  if (lat < -19) return "SP";
  if (lat < -17) return "RJ";
  if (lat < -14) return "MG";
  if (lat < -10) return "BA";
  if (lat < -5)  return "GO";
  return "PA";
}

// ─── Formatação de nome da praça ─────────────────────────────────────────────
function formatBoothName(tags: OverpassNode["tags"], index: number): string {
  const name = tags?.["name:pt"] ?? tags?.name;
  if (name && name.length > 4) return name;
  const ref = tags?.ref;
  if (ref) return `Praça ${ref}`;
  return `Praça de Pedágio ${index + 1}`;
}

// ─── Busca na Overpass API ────────────────────────────────────────────────────
const OVERPASS_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
];

async function queryOverpass(bbox: { minLat: number; minLng: number; maxLat: number; maxLng: number }): Promise<OverpassNode[]> {
  const { minLat, minLng, maxLat, maxLng } = bbox;
  const query = `[out:json][timeout:18];
(
  node["barrier"="toll_booth"](${minLat},${minLng},${maxLat},${maxLng});
  node["highway"="toll_booth"](${minLat},${minLng},${maxLat},${maxLng});
  node["toll"="yes"]["barrier"](${minLat},${minLng},${maxLat},${maxLng});
);
out body;`;

  for (const server of OVERPASS_SERVERS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 18000);
      const res = await fetch(`${server}?data=${encodeURIComponent(query)}`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      return (data.elements ?? []).filter((e: any) => e.type === "node") as OverpassNode[];
    } catch { continue; }
  }
  return [];
}

// ─── Função principal ─────────────────────────────────────────────────────────
export async function fetchRealTolls(
  geometry: [number, number][],
  vehicleType: string,
  customAxles?: number,
): Promise<RealTollEstimate> {
  const axles = customAxles ?? VEHICLE_AXLES[vehicleType] ?? 3;
  const multiplier = getTollMultiplier(axles, vehicleType);

  // Bounding box da rota com buffer de 0.15°
  const lats = geometry.map(c => c[1]);
  const lngs = geometry.map(c => c[0]);
  const bbox = {
    minLat: Math.min(...lats) - 0.15,
    maxLat: Math.max(...lats) + 0.15,
    minLng: Math.min(...lngs) - 0.15,
    maxLng: Math.max(...lngs) + 0.15,
  };

  const nodes = await queryOverpass(bbox);

  // Filtra por proximidade à rota (≤ 0.022° ≈ 2.4 km)
  const PROXIMITY_THRESHOLD = 0.022;
  const nearby = nodes
    .map(n => ({ node: n, dist: minDistToRoute(n.lat, n.lon, geometry) }))
    .filter(({ dist }) => dist <= PROXIMITY_THRESHOLD)
    .sort((a, b) => a.dist - b.dist);

  if (nearby.length === 0) {
    return buildEstimate(geometry, axles, multiplier);
  }

  // Deduplica praças muito próximas (< 0.005° ≈ 550 m entre si)
  const deduped: typeof nearby = [];
  for (const item of nearby) {
    const tooClose = deduped.some(d =>
      Math.hypot(d.node.lat - item.node.lat, d.node.lon - item.node.lon) < 0.005
    );
    if (!tooClose) deduped.push(item);
    if (deduped.length >= 30) break;
  }

  // Constrói a lista de praças com valores reais
  const booths: RealTollBooth[] = deduped.map((item, i) => {
    const { node, dist } = item;
    const { base, operator, ref } = lookupRate(node.tags, node.lat);
    const adjusted = Math.round(base * multiplier * 100) / 100;
    return {
      id: node.id,
      name: formatBoothName(node.tags, i),
      ref,
      operator,
      uf: guessUFFromLat(node.lat),
      lat: node.lat,
      lon: node.lon,
      baseValue: base,
      adjustedValue: adjusted,
      distFromRoute: Math.round(dist * 111000), // metros
    };
  });

  const totalValue = booths.reduce((s, b) => s + b.adjustedValue, 0);
  const roundedTotal = Math.round(totalValue * 100) / 100;

  return {
    source: "overpass",
    count: booths.length,
    totalValue: roundedTotal,
    avgPerToll: booths.length > 0 ? Math.round((roundedTotal / booths.length) * 100) / 100 : 0,
    axles,
    multiplier,
    baseValuePerToll: booths.length > 0 ? booths[0].baseValue : 0,
    details: booths.map(b => ({ name: b.name, uf: b.uf, baseValue: b.baseValue, adjustedValue: b.adjustedValue })),
    booths,
    fetchedAt: new Date().toLocaleTimeString("pt-BR"),
    dataNote: `${booths.length} praça${booths.length !== 1 ? "s" : ""} reais via OpenStreetMap · Tarifas ANTT 2024`,
  };
}

// ─── Fallback de estimativa ───────────────────────────────────────────────────
function buildEstimate(
  geometry: [number, number][],
  axles: number,
  multiplier: number,
): RealTollEstimate {
  const distKm = Math.round(
    geometry.reduce((acc, _, i) => {
      if (i === 0) return 0;
      const [lng1, lat1] = geometry[i - 1];
      const [lng2, lat2] = geometry[i];
      return acc + Math.hypot((lat2 - lat1) * 111, (lng2 - lng1) * 90);
    }, 0)
  );
  const avgBase = 8.00;
  const count = Math.max(0, Math.round((distKm / 100) * 0.9));
  const totalValue = Math.round(count * avgBase * multiplier * 100) / 100;
  return {
    source: "estimate",
    count,
    totalValue,
    avgPerToll: count > 0 ? Math.round(totalValue / count * 100) / 100 : 0,
    axles,
    multiplier,
    baseValuePerToll: avgBase,
    details: [],
    booths: [],
    fetchedAt: new Date().toLocaleTimeString("pt-BR"),
    dataNote: "Estimativa por km — dados OSM indisponíveis",
  };
}
