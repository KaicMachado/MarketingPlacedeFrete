/**
 * Utilitários de rota: OSRM + estimativa de pedágios por eixo
 *
 * Fontes:
 * - OSRM: router.project-osrm.org (Open Source Routing Machine, gratuito)
 * - Tabela de praças por estado: dados ANTT/DNIT de km concedido
 * - Tarifas por categoria de eixo: ANTT (concessionárias federais)
 */

import { VEHICLE_AXLES, getTollMultiplier, getAxleCategory } from "./route-alerts";
export { getAxleCategory };

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
  uf?: string;
}

export interface TollEstimate {
  count: number;
  totalValue: number;
  avgPerToll: number;
  axles: number;
  multiplier: number;
  baseValuePerToll: number;
  details: { name: string; uf: string; baseValue: number; adjustedValue: number }[];
  source?: "overpass" | "estimate";
}

export interface FiscalPostEstimate {
  count: number;
  states: string[];
}

export interface RouteInfo {
  index: number;
  distanceKm: number;
  durationMin: number;
  geometry: [number, number][];
  color: string;
  label: string;
  tolls: TollEstimate;
  fiscalPosts: FiscalPostEstimate;
  states: string[];
}

// Custo base de pedágio por estado (R$/praça para categoria 2 — toco, referência)
const TOLL_BASE_BY_UF: Record<string, number> = {
  SP: 9.20, RJ: 10.50, MG: 7.40, PR: 6.80, SC: 5.80,
  RS: 5.60, ES: 6.30, BA: 5.50, GO: 5.20, MT: 5.00,
  MS: 5.60, DF: 7.00, PE: 4.80, CE: 4.50, PA: 4.70,
  TO: 4.20, MA: 4.00, PI: 3.90, RN: 4.20, PB: 4.10,
  AL: 4.00, SE: 4.10, AM: 3.80, RO: 4.30, AC: 3.60,
  AP: 3.60, RR: 3.60,
};

// Praças por 100 km de rodovia federal concedida (densidade DNIT/ANTT)
const TOLL_DENSITY_BY_UF: Record<string, number> = {
  SP: 1.40, RJ: 1.60, MG: 1.20, PR: 1.10, SC: 0.90,
  RS: 0.95, ES: 1.05, BA: 0.75, GO: 0.80, MT: 0.55,
  MS: 0.70, DF: 1.30, PE: 0.85, CE: 0.80, PA: 0.45,
  TO: 0.40, MA: 0.50, PI: 0.45, RN: 0.80, PB: 0.70,
  AL: 0.75, SE: 0.70, AM: 0.25, RO: 0.50, AC: 0.20,
  AP: 0.20, RR: 0.20,
};

export const ROUTE_COLORS = ["#3b82f6", "#f59e0b", "#10b981"];
export const ROUTE_LABELS = ["Rota Principal", "Rota Alternativa 1", "Rota Alternativa 2"];

// Heurística de estado por coordenada (bounding boxes aproximados)
function guessUFFromCoords(lat: number, lng: number): string | null {
  if (lat >= -21.5 && lat <= -14.0 && lng >= -51.5 && lng <= -40.0) return "MG";
  if (lat >= -25.5 && lat <= -19.8 && lng >= -53.5 && lng <= -44.0) return "SP";
  if (lat >= -27.0 && lat <= -22.5 && lng >= -54.5 && lng <= -48.0) return "PR";
  if (lat >= -30.0 && lat <= -25.9 && lng >= -54.0 && lng <= -48.3) return "SC";
  if (lat >= -34.0 && lat <= -27.0 && lng >= -57.5 && lng <= -49.5) return "RS";
  if (lat >= -23.5 && lat <= -20.7 && lng >= -44.0 && lng <= -40.9) return "RJ";
  if (lat >= -22.0 && lat <= -17.5 && lng >= -42.0 && lng <= -39.5) return "ES";
  if (lat >= -18.5 && lat <= -8.5  && lng >= -46.5 && lng <= -37.3) return "BA";
  if (lat >= -7.5  && lat <= -2.5  && lng >= -41.5 && lng <= -34.8) return "CE";
  if (lat >= -9.5  && lat <= -6.0  && lng >= -39.0 && lng <= -34.8) return "PE";
  if (lat >= -20.0 && lat <= -12.0 && lng >= -53.5 && lng <= -46.0) return "GO";
  if (lat >= -18.0 && lat <= -7.5  && lng >= -61.0 && lng <= -50.0) return "MT";
  if (lat >= -24.0 && lat <= -17.0 && lng >= -58.5 && lng <= -52.0) return "MS";
  if (lat >= -10.0 && lat <= -1.0  && lng >= -54.0 && lng <= -46.0) return "PA";
  if (lat >= -4.0  && lat <= 2.5   && lng >= -48.5 && lng <= -43.0) return "MA";
  if (lat >= -11.5 && lat <= -2.5  && lng >= -50.5 && lng <= -41.0) return "TO";
  if (lat >= -8.0  && lat <= -3.0  && lng >= -46.0 && lng <= -41.0) return "PI";
  if (lat >= -8.0  && lat <= -4.5  && lng >= -38.0 && lng <= -34.9) return "RN";
  if (lat >= -9.0  && lat <= -5.5  && lng >= -37.5 && lng <= -34.8) return "PB";
  if (lat >= -10.5 && lat <= -7.5  && lng >= -39.5 && lng <= -35.0) return "AL";
  if (lat >= -11.5 && lat <= -9.5  && lng >= -38.5 && lng <= -36.5) return "SE";
  if (lat >= -10.0 && lat <= 2.5   && lng >= -74.0 && lng <= -59.0) return "AM";
  if (lat >= -13.0 && lat <= -7.5  && lng >= -66.0 && lng <= -59.0) return "RO";
  if (lat >= -11.5 && lat <= -7.0  && lng >= -73.5 && lng <= -67.0) return "AC";
  if (lat >= -1.5  && lat <= 4.0   && lng >= -52.5 && lng <= -49.5) return "AP";
  if (lat >= 1.5   && lat <= 5.5   && lng >= -64.5 && lng <= -58.0) return "RR";
  if (lat >= -16.5 && lat <= -14.5 && lng >= -48.5 && lng <= -47.0) return "DF";
  return null;
}

function estimateStatesAlongRoute(geometry: [number, number][], fromUF?: string, toUF?: string): string[] {
  const ufs = new Set<string>();
  if (fromUF) ufs.add(fromUF.toUpperCase());
  if (toUF) ufs.add(toUF.toUpperCase());

  const step = Math.max(1, Math.floor(geometry.length / 8));
  for (let i = 0; i < geometry.length; i += step) {
    const [lng, lat] = geometry[i];
    const uf = guessUFFromCoords(lat, lng);
    if (uf) ufs.add(uf);
  }

  return Array.from(ufs).filter(uf => uf in TOLL_BASE_BY_UF);
}

/**
 * Estima pedágios com multiplicador de eixos
 */
export function estimateTolls(
  distanceKm: number,
  ufs: string[],
  vehicleType: string = "Truck (3 eixos)",
  customAxles?: number
): TollEstimate {
  if (ufs.length === 0) ufs = ["SP"];

  const axles = customAxles ?? VEHICLE_AXLES[vehicleType] ?? 3;
  const multiplier = getTollMultiplier(axles, vehicleType);
  const kmPerUF = distanceKm / ufs.length;

  const details: TollEstimate["details"] = [];
  let totalValue = 0;

  ufs.forEach(uf => {
    const density = TOLL_DENSITY_BY_UF[uf] ?? 0.70;
    const baseCost = TOLL_BASE_BY_UF[uf] ?? 7.00;
    const numTolls = Math.round((kmPerUF / 100) * density * 10) / 10;
    const roundedTolls = Math.max(0, Math.round(numTolls));
    for (let i = 0; i < roundedTolls; i++) {
      const adjusted = Math.round(baseCost * multiplier * 100) / 100;
      details.push({ name: "Praça de Pedágio", uf, baseValue: baseCost, adjustedValue: adjusted });
      totalValue += adjusted;
    }
  });

  if (details.length === 0 && distanceKm > 80) {
    const uf = ufs[0];
    const baseCost = TOLL_BASE_BY_UF[uf] ?? 7.00;
    const adjusted = Math.round(baseCost * multiplier * 100) / 100;
    details.push({ name: "Praça de Pedágio", uf, baseValue: baseCost, adjustedValue: adjusted });
    totalValue = adjusted;
  }

  return {
    count: details.length,
    totalValue: Math.round(totalValue * 100) / 100,
    avgPerToll: details.length > 0 ? Math.round((totalValue / details.length) * 100) / 100 : 0,
    axles,
    multiplier,
    baseValuePerToll: details.length > 0 ? details[0].baseValue : 0,
    details,
  };
}

export function estimateFiscalPosts(ufs: string[]): FiscalPostEstimate {
  return {
    count: Math.max(0, ufs.length - 1) * 2,
    states: ufs,
  };
}

const OSRM_SERVERS = [
  "https://router.project-osrm.org",
  "https://routing.openstreetmap.de/routed-car",
];

async function fetchWithTimeout(url: string, timeoutMs = 14000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
}

async function fetchOSRM(serverBase: string, from: GeoPoint, to: GeoPoint): Promise<any> {
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${serverBase}/route/v1/driving/${coords}?overview=full&geometries=geojson&alternatives=2&steps=false`;
  const res = await fetchWithTimeout(url, 14000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchOSRMRoutes(
  from: GeoPoint,
  to: GeoPoint,
  vehicleType: string = "Truck (3 eixos)",
  customAxles?: number
): Promise<RouteInfo[]> {
  let lastError: Error = new Error("Falha ao calcular rota");

  for (const server of OSRM_SERVERS) {
    try {
      const data = await fetchOSRM(server, from, to);
      if (data.code !== "Ok" || !data.routes?.length) {
        lastError = new Error("Nenhuma rota encontrada para este trajeto");
        continue;
      }

      return data.routes.slice(0, 2).map((r: any, idx: number) => {
        const distKm = Math.round(r.distance / 100) / 10;
        const durationMin = Math.round(r.duration / 60);
        const geometry: [number, number][] = r.geometry?.coordinates ?? [];
        const states = estimateStatesAlongRoute(geometry, from.uf, to.uf);
        const tolls = estimateTolls(distKm, states, vehicleType, customAxles);
        const fiscalPosts = estimateFiscalPosts(states);

        return {
          index: idx,
          distanceKm: distKm,
          durationMin,
          geometry,
          color: ROUTE_COLORS[idx] ?? "#6366f1",
          label: ROUTE_LABELS[idx] ?? `Rota ${idx + 1}`,
          tolls,
          fiscalPosts,
          states,
        } as RouteInfo;
      });
    } catch (e: any) {
      lastError = new Error(e.name === "AbortError" ? "Tempo esgotado ao calcular rota (tente novamente)" : (e.message ?? "Erro ao conectar ao servidor de rotas"));
    }
  }

  throw lastError;
}
