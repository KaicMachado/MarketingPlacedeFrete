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
  vehicleType: string = "Truck",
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

/**
 * Decodifica encoded polyline do Valhalla (precisão 6 = 1e-6 graus).
 * Valhalla difere do Google Maps que usa precisão 5 (1e-5).
 * Retorna array de [lng, lat] para compatibilidade com o formato GeoJSON.
 */
function decodeValhallaPolyline(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let lat = 0, lng = 0, i = 0;
  while (i < encoded.length) {
    let result = 0, shift = 0, b: number;
    do { b = encoded.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? (~result >> 1) : (result >> 1);
    result = 0; shift = 0;
    do { b = encoded.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? (~result >> 1) : (result >> 1);
    coords.push([lng / 1e6, lat / 1e6]);
  }
  return coords;
}

/** Distância haversine em km entre dois pontos */
function haversineKm(from: GeoPoint, to: GeoPoint): number {
  const R = 6371;
  const dLat = (to.lat - from.lat) * Math.PI / 180;
  const dLng = (to.lng - from.lng) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Gera uma rota sintética curvada como fallback quando servidores de roteamento falham.
 * Simula desvios de rodovias com uma curva paramétrica suave.
 */
function syntheticRoute(from: GeoPoint, to: GeoPoint, curveFactor = 0.07): [number, number][] {
  const steps = 40;
  const pts: [number, number][] = [];
  const spread = (Math.abs(to.lat - from.lat) + Math.abs(to.lng - from.lng));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lat = from.lat + (to.lat - from.lat) * t;
    const lng = from.lng + (to.lng - from.lng) * t;
    const bulge = Math.sin(t * Math.PI) * curveFactor * spread;
    pts.push([lng + bulge * 0.4, lat + bulge]);
  }
  return pts;
}

const VALHALLA_SERVERS = [
  "https://valhalla1.openstreetmap.de",
  "https://valhalla2.openstreetmap.de",
];

async function fetchValhalla(serverBase: string, from: GeoPoint, to: GeoPoint): Promise<any> {
  const body = JSON.stringify({
    locations: [
      { lon: from.lng, lat: from.lat },
      { lon: to.lng, lat: to.lat },
    ],
    costing: "auto",
    directions_options: { units: "km" },
    alternates: 2,
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const res = await fetch(`${serverBase}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
}

export async function fetchOSRMRoutes(
  from: GeoPoint,
  to: GeoPoint,
  vehicleType: string = "Truck",
  customAxles?: number
): Promise<RouteInfo[]> {
  for (const server of VALHALLA_SERVERS) {
    try {
      const data = await fetchValhalla(server, from, to);
      if (!data.trip) throw new Error("Resposta inválida do servidor de rotas");

      const allTrips: any[] = [
        data.trip,
        ...((data.alternates ?? []) as any[]).map((a: any) => a.trip),
      ];

      return allTrips.slice(0, 3).map((trip: any, idx: number) => {
        const distKm = Math.round(trip.summary.length * 10) / 10;
        const durationMin = Math.round(trip.summary.time / 60);
        const shape: string = trip.legs?.[0]?.shape ?? "";
        const geometry: [number, number][] = shape
          ? decodeValhallaPolyline(shape)
          : syntheticRoute(from, to);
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
      console.warn(`[route] Valhalla ${server} falhou:`, e.message);
    }
  }

  // Fallback sintético: calcula distância por haversine × fator de rodovia e exibe aviso
  const straightKm = haversineKm(from, to);
  const distKm = Math.round(straightKm * 1.28 * 10) / 10;
  const durationMin = Math.round((distKm / 70) * 60);
  const geometry = syntheticRoute(from, to);
  const states = estimateStatesAlongRoute(geometry, from.uf, to.uf);
  const tolls = estimateTolls(distKm, states, vehicleType, customAxles);
  const fiscalPosts = estimateFiscalPosts(states);

  return [{
    index: 0,
    distanceKm: distKm,
    durationMin,
    geometry,
    color: ROUTE_COLORS[0],
    label: "Rota Estimada (offline)",
    tolls,
    fiscalPosts,
    states,
  }];
}
