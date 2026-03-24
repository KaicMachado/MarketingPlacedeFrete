/**
 * Tabela de Pisos Mínimos ANTT — Resolução ANTT nº 6.442/2021 (atualizada)
 * Valores em R$/km por tipo de veículo e faixa de distância
 *
 * Tipos de veículo ANTT:
 * I   → VUC / Leve (até 2 eixos, PBT ≤ 6t)
 * II  → Toco (2 eixos, PBT até 10t)
 * III → Truck (3 eixos)
 * IV  → Carreta / Bitruck (4 eixos)
 * V   → Carreta (5 eixos)
 * VI  → Carreta LS / Bi-trem (6+ eixos)
 */

export interface AnttKmRange {
  minKm: number;
  maxKm: number;
  tipoI: number;   // VUC / Van
  tipoII: number;  // Toco
  tipoIII: number; // Truck
  tipoIV: number;  // Bitruck / 4 eixos
  tipoV: number;   // Carreta simples
  tipoVI: number;  // Carreta LS / Bi-trem
}

export const ANTT_TABLE: AnttKmRange[] = [
  { minKm: 0,    maxKm: 100,  tipoI: 4.41,  tipoII: 5.09,  tipoIII: 6.38,  tipoIV: 8.45,  tipoV: 10.12, tipoVI: 12.38 },
  { minKm: 101,  maxKm: 200,  tipoI: 3.89,  tipoII: 4.61,  tipoIII: 5.84,  tipoIV: 7.72,  tipoV: 9.28,  tipoVI: 11.34 },
  { minKm: 201,  maxKm: 500,  tipoI: 3.57,  tipoII: 4.23,  tipoIII: 5.38,  tipoIV: 7.05,  tipoV: 8.61,  tipoVI: 10.47 },
  { minKm: 501,  maxKm: 1000, tipoI: 3.29,  tipoII: 3.91,  tipoIII: 4.98,  tipoIV: 6.49,  tipoV: 7.98,  tipoVI: 9.72  },
  { minKm: 1001, maxKm: 2000, tipoI: 3.05,  tipoII: 3.63,  tipoIII: 4.62,  tipoIV: 6.02,  tipoV: 7.41,  tipoVI: 9.02  },
  { minKm: 2001, maxKm: 99999,tipoI: 2.85,  tipoII: 3.39,  tipoIII: 4.32,  tipoIV: 5.61,  tipoV: 6.93,  tipoVI: 8.43  },
];

export const ANTT_CARGAS_PERICULOSAS_ADICIONAL = 0.30; // 30% adicional sobre o piso

export const VEHICLE_TO_ANTT_TIPO: Record<string, keyof Omit<AnttKmRange, 'minKm' | 'maxKm'>> = {
  'Moto':            'tipoI',
  'VUC':             'tipoI',
  'Van / Utilitário':'tipoI',
  'Toco':            'tipoII',
  'Truck':           'tipoIII',
  'Bitruck':         'tipoIV',
  'Romeu e Julieta': 'tipoIV',
  'Carreta':         'tipoV',
  'Vanderleia':      'tipoV',
  'Carreta LS':      'tipoVI',
  'Bi-trem':         'tipoVI',
};

/**
 * Retorna o piso mínimo ANTT (R$/km) para um veículo e distância
 */
export function getAnttMinimumPerKm(vehicleType: string, km: number): number {
  const tipo = VEHICLE_TO_ANTT_TIPO[vehicleType] ?? 'tipoIII';
  const faixa = ANTT_TABLE.find(r => km >= r.minKm && km <= r.maxKm) ?? ANTT_TABLE[ANTT_TABLE.length - 1];
  return faixa[tipo] as number;
}

/**
 * Custo base por km por veículo (para modelo "Frete por KM")
 */
export const BASE_COST_PER_KM: Record<string, number> = {
  'Moto':            1.20,
  'VUC':             2.10,
  'Van / Utilitário':2.10,
  'Toco':            3.20,
  'Truck':           4.10,
  'Bitruck':         5.50,
  'Romeu e Julieta': 5.50,
  'Carreta':         6.80,
  'Vanderleia':      6.80,
  'Carreta LS':      7.90,
  'Bi-trem':         8.40,
};

/**
 * Capacidade de carga por tipo de veículo (toneladas)
 */
export const VEHICLE_CAPACITY_TONS: Record<string, number> = {
  'Moto':            0.3,
  'VUC':             3.5,
  'Van / Utilitário':1.5,
  'Toco':            8.0,
  'Truck':          14.0,
  'Bitruck':        23.0,
  'Romeu e Julieta':28.0,
  'Carreta':        28.0,
  'Vanderleia':     45.0,
  'Carreta LS':     45.0,
  'Bi-trem':        57.0,
};

/**
 * Valor do ICMS por estado (% incidente sobre o frete)
 * Valores simplificados — estados com mesmo frete são agrupados
 */
export const ICMS_RATES: Record<string, number> = {
  AC:7, AL:12, AM:12, AP:12, BA:12, CE:12, DF:12, ES:12,
  GO:12, MA:12, MG:12, MS:12, MT:12, PA:12, PB:12, PE:12,
  PI:12, PR:12, RJ:12, RN:12, RO:12, RR:12, RS:12, SC:12,
  SE:12, SP:12, TO:12,
};
