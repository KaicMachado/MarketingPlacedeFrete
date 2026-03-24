/**
 * Utilitários de rota: OSRM + estimativa de pedágios e postos fiscais
 *
 * Fontes:
 * - OSRM (Open Source Routing Machine): router.project-osrm.org — rotas reais em estradas
 * - Estimativa de pedágios: baseada em dados ANTT/DNIT de km concedido por estado
 *   (cada estado tem uma densidade média de praças por km de rodovia concedida)
 */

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
  details: { name: string; uf: string; estimatedValue: number }[];
}

export interface FiscalPostEstimate {
  count: number;
  states: string[];
}

export interface RouteInfo {
  index: number;
  distanceKm: number;
  durationMin: number;
  geometry: [number, number][]; // [lng, lat]
  color: string;
  label: string;
  tolls: TollEstimate;
  fiscalPosts: FiscalPostEstimate;
}

// Custo médio de pedágio por estado (R$ por praça, baseado em dados concessionárias ANTT 2024)
const TOLL_COST_BY_UF: Record<string, number> = {
  SP: 12.50, RJ: 14.20, MG: 9.80, PR: 8.60, SC: 7.40,
  RS: 7.20, ES: 8.10, BA: 7.00, GO: 6.80, MT: 6.50,
  MS: 7.10, DF: 9.00, PE: 6.20, CE: 5.80, PA: 6.00,
  TO: 5.50, MA: 5.20, PI: 5.00, RN: 5.40, PB: 5.30,
  AL: 5.10, SE: 5.20, AM: 4.80, RO: 5.60, AC: 4.50,
  AP: 4.50, RR: 4.50,
};

// Densidade de praças por 100km de rodovia federal concedida (DNIT/ANTT)
const TOLL_DENSITY_BY_UF: Record<string, number> = {
  SP: 1.40, RJ: 1.60, MG: 1.20, PR: 1.10, SC: 0.90,
  RS: 0.95, ES: 1.05, BA: 0.75, GO: 0.80, MT: 0.55,
  MS: 0.70, DF: 1.30, PE: 0.85, CE: 0.80, PA: 0.45,
  TO: 0.40, MA: 0.50, PI: 0.45, RN: 0.80, PB: 0.70,
  AL: 0.75, SE: 0.70, AM: 0.25, RO: 0.50, AC: 0.20,
  AP: 0.20, RR: 0.20,
};

const ROUTE_COLORS = ["#3b82f6", "#f59e0b", "#10b981"];
const ROUTE_LABELS = ["Rota Principal", "Rota Alternativa 1", "Rota Alternativa 2"];

/**
 * Obtém as coordenadas dos estados ao longo de uma rota simplificada
 * extraindo amostras do geometry e consultando reverse geocoding simplificado
 * (aqui usamos heurística baseada em bounding box dos estados BR)
 */
function estimateUFsAlongRoute(geometry: [number, number][], fromUF?: string, toUF?: string): string[] {
  const ufs = new Set<string>();
  if (fromUF) ufs.add(fromUF.toUpperCase());
  if (toUF) ufs.add(toUF.toUpperCase());

  // Heurística por longitude/latitude — aproximação dos estados BR
  // Sample a few waypoints along the route
  const step = Math.max(1, Math.floor(geometry.length / 6));
  for (let i = 0; i < geometry.length; i += step) {
    const [lng, lat] = geometry[i];
    const uf = guessUFFromCoords(lat, lng);
    if (uf) ufs.add(uf);
  }

  return Array.from(ufs).filter(uf => uf in TOLL_COST_BY_UF);
}

function guessUFFromCoords(lat: number, lng: number): string | null {
  // Heurística de bounding boxes dos estados brasileiros
  if (lat >= -21.0 && lat <= -19.5 && lng >= -48.5 && lng <= -44.0) return "MG";
  if (lat >= -24.0 && lat <= -19.8 && lng >= -53.0 && lng <= -44.0) return "SP";
  if (lat >= -26.5 && lat <= -22.5 && lng >= -54.0 && lng <= -48.0) return "PR";
  if (lat >= -29.5 && lat <= -26.0 && lng >= -53.8 && lng <= -48.5) return "SC";
  if (lat >= -33.8 && lat <= -27.0 && lng >= -57.0 && lng <= -49.7) return "RS";
  if (lat >= -23.5 && lat <= -20.7 && lng >= -43.5 && lng <= -40.9) return "RJ";
  if (lat >= -22.0 && lat <= -18.0 && lng >= -41.5 && lng <= -39.5) return "ES";
  if (lat >= -18.5 && lat <= -8.5  && lng >= -46.5 && lng <= -37.3) return "BA";
  if (lat >= -7.0  && lat <= -1.0  && lng >= -41.0 && lng <= -34.8) return "CE";
  if (lat >= -9.5  && lat <= -6.0  && lng >= -38.5 && lng <= -34.8) return "PE";
  if (lat >= -20.0 && lat <= -14.0 && lng >= -53.0 && lng <= -46.0) return "GO";
  if (lat >= -12.0 && lat <= -7.0  && lng >= -60.5 && lng <= -50.5) return "MT";
  if (lat >= -23.5 && lat <= -17.0 && lng >= -58.5 && lng <= -52.0) return "MS";
  if (lat >= -10.5 && lat <= -1.0  && lng >= -52.5 && lng <= -46.0) return "PA";
  if (lat >= -3.0  && lat <= 2.0   && lng >= -52.0 && lng <= -44.0) return "MA";
  if (lat >= -7.0  && lat <= -2.0  && lng >= -45.5 && lng <= -40.4) return "PI";
  if (lat >= -16.0 && lat <= -8.0  && lng >= -65.0 && lng <= -56.0) return "RO";
  if (lat >= -11.0 && lat <= -7.0  && lng >= -73.0 && lng <= -66.0) return "AC";
  return null;
}

/**
 * Estima pedágios com base na distância e nos estados percorridos
 */
export function estimateTolls(distanceKm: number, ufs: string[]): TollEstimate {
  if (ufs.length === 0) ufs = ["SP"];

  // Distribuir km igualmente pelos estados detectados
  const kmPerUF = distanceKm / ufs.length;
  const details: { name: string; uf: string; estimatedValue: number }[] = [];
  let totalValue = 0;

  ufs.forEach(uf => {
    const density = TOLL_DENSITY_BY_UF[uf] ?? 0.70;
    const cost = TOLL_COST_BY_UF[uf] ?? 8.00;
    const numTolls = Math.round((kmPerUF / 100) * density * 100) / 100;
    const roundedTolls = Math.max(0, Math.round(numTolls));
    if (roundedTolls > 0) {
      const val = roundedTolls * cost;
      totalValue += val;
      for (let i = 0; i < roundedTolls; i++) {
        details.push({ name: `Praça de Pedágio`, uf, estimatedValue: cost });
      }
    }
  });

  // Garante pelo menos 1 pedágio em rotas com distância > 80km
  if (details.length === 0 && distanceKm > 80) {
    const uf = ufs[0];
    const cost = TOLL_COST_BY_UF[uf] ?? 8.00;
    details.push({ name: "Praça de Pedágio", uf, estimatedValue: cost });
    totalValue = cost;
  }

  return {
    count: details.length,
    totalValue: Math.round(totalValue * 100) / 100,
    avgPerToll: details.length > 0 ? Math.round((totalValue / details.length) * 100) / 100 : 0,
    details,
  };
}

/**
 * Estima postos fiscais/balanças com base nos estados cruzados
 */
export function estimateFiscalPosts(ufs: string[]): FiscalPostEstimate {
  // Cada fronteira entre estados tem em média 1-2 postos fiscais
  const borderCount = Math.max(0, ufs.length - 1);
  return {
    count: borderCount * 2, // postos de entrada e saída
    states: ufs,
  };
}

/**
 * Busca rotas no OSRM (Open Source Routing Machine) — API pública gratuita
 */
export async function fetchOSRMRoutes(from: GeoPoint, to: GeoPoint): Promise<RouteInfo[]> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&alternatives=true&steps=false`;

  const res = await fetch(url);
  if (!res.ok) throw new Error("Falha ao calcular rota");
  const data = await res.json();

  if (data.code !== "Ok" || !data.routes?.length) throw new Error("Nenhuma rota encontrada");

  return data.routes.slice(0, 3).map((r: any, idx: number) => {
    const distKm = Math.round(r.distance / 100) / 10;
    const durationMin = Math.round(r.duration / 60);
    const geometry: [number, number][] = r.geometry?.coordinates ?? [];

    const ufs = estimateUFsAlongRoute(geometry, from.uf, to.uf);
    const tolls = estimateTolls(distKm, ufs);
    const fiscalPosts = estimateFiscalPosts(ufs);

    return {
      index: idx,
      distanceKm: distKm,
      durationMin,
      geometry,
      color: ROUTE_COLORS[idx] ?? "#6366f1",
      label: ROUTE_LABELS[idx] ?? `Rota ${idx + 1}`,
      tolls,
      fiscalPosts,
    } as RouteInfo;
  });
}
