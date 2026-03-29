/**
 * Tabela de Pisos Mínimos ANTT
 * Base legal: Resolução ANTT nº 6.076/2026 + Portaria SUROC nº 4, de 20 de março de 2026
 * Fórmula: Piso Mínimo (R$) = (distância × CCD) + CC
 *   CCD = Coeficiente de Custo de Deslocamento (R$/km)
 *   CC  = Coeficiente de Carga e Descarga (R$ fixo/viagem)
 * Tabela A — Contratação da composição veicular completa (mais comum)
 * Diesel de referência: R$ 7,35/litro (ANP, semana 15-21/mar/2026)
 */

// ── Eixos representados: [2, 3, 4, 5, 6, 7, 9]
const AXLE_INDEX = [2, 3, 4, 5, 6, 7, 9] as const;

/**
 * Categoria de carga interna — chaves usadas nas tabelas CCD e CC abaixo.
 * Cada array corresponde a [2, 3, 4, 5, 6, 7, 9] eixos.
 * null = configuração não prevista para o tipo de carga.
 */
const CCD_2026: Record<string, (number | null)[]> = {
  'carga-geral':             [4.0031, 5.1295, 5.8178, 6.7126, 7.4124, 8.1252, 9.2466],
  'granel-solido':           [4.0338, 5.1660, 5.8464, 6.7381, 7.4408, 8.0855, 9.2662],
  'granel-liquido':          [4.1052, 5.2583, 5.9955, 6.9002, 7.6080, 8.2192, 9.4199],
  'frigorificada':           [4.7442, 6.0679, 6.9216, 7.9337, 8.7563, 9.6471, 10.9629],
  'conteinerizada':          [null,   5.1397, 5.7767, 6.6765, 7.3776, 8.0832, 9.1859],
  'neogranel':               [3.6028, 5.1281, 5.8441, 6.7126, 7.4124, 8.1252, 9.2466],
  'perigosa-carga-geral':    [4.3647, 5.5008, 6.2246, 7.1193, 7.8191, 8.5496, 9.6787],
  'perigosa-granel-solido':  [4.7775, 5.9193, 6.6352, 7.5269, 8.2296, 8.8919, 10.0803],
  'perigosa-granel-liquido': [4.8611, 6.0237, 6.7649, 7.6697, 8.3775, 9.0063, 10.2147],
  'perigosa-frigorificada':  [5.3315, 6.6676, 7.5371, 8.5492, 9.3718, 10.2855, 11.6113],
  'perigosa-conteinerizada': [null,   5.5109, 6.1835, 7.0832, 7.7843, 8.5076, 9.6180],
  'granel-pressurizada':     [null,   null,   null,   7.0646, 7.8089, null,   9.7697],
};

const CC_2026: Record<string, (number | null)[]> = {
  'carga-geral':             [436.39, 523.33, 568.72, 635.08, 648.95, 803.22, 872.44],
  'granel-solido':           [444.84, 533.36, 576.59, 642.10, 656.76, 792.30, 877.83],
  'granel-liquido':          [455.84, 550.10, 600.27, 669.38, 685.45, 811.76, 902.80],
  'frigorificada':           [502.29, 601.96, 663.16, 732.07, 745.94, 949.16, 1030.58],
  'conteinerizada':          [null,   526.13, 557.42, 625.16, 639.38, 791.67, 855.76],
  'neogranel':               [436.39, 522.93, 575.96, 635.08, 648.95, 803.22, 872.44],
  'perigosa-carga-geral':    [531.01, 620.58, 670.91, 737.27, 751.14, 910.26, 981.58],
  'perigosa-granel-solido':  [587.98, 679.12, 727.28, 792.80, 807.45, 947.84, 1035.49],
  'perigosa-granel-liquido': [610.96, 707.85, 762.95, 832.06, 848.13, 979.29, 1072.44],
  'perigosa-frigorificada':  [609.31, 712.41, 780.02, 848.93, 862.80, 1072.32, 1156.49],
  'perigosa-conteinerizada': [null,   623.38, 659.60, 727.35, 741.56, 898.70, 964.90],
  'granel-pressurizada':     [null,   null,   null,   731.90, 757.99, null,   1016.29],
};

/** Número de eixos carregados por tipo de veículo (Resolução ANTT) */
export const VEHICLE_EIXOS_ANTT: Record<string, number> = {
  'Moto':             2,
  'VUC':              2,
  'Van / Utilitário': 2,
  '3/4':              2,   // Caminhão 3/4 — 2 eixos, cat. intermediária entre VUC e Toco
  'Toco':             2,
  'Truck':            3,
  'Bitruck':          4,
  'Romeu e Julieta':  5,
  'Carreta':          5,
  'Vanderleia':       6,
  'Carreta LS':       7,
  'Bi-trem':          9,
};

/** Mapeamento de tipo de carga (app) → categoria interna ANTT */
const CARGO_TO_ANTT: Record<string, string> = {
  'Geral':               'carga-geral',
  'Carga Geral':         'carga-geral',
  'Carga Valiosa':       'carga-geral',
  'Animais Vivos':       'carga-geral',
  'Refrigerado':         'frigorificada',
  'Frigorificada':       'frigorificada',
  'Granel':              'granel-solido',
  'Granel Sólido':       'granel-solido',
  'Granel Líquido':      'granel-liquido',
  'Neogranel':           'neogranel',
  'Perigoso':            'perigosa-carga-geral',
  'Carga Perigosa':      'perigosa-carga-geral',
  'Contêiner':           'conteinerizada',
  'Container':           'conteinerizada',
  'Conteinerizada':      'conteinerizada',
  'Granel Pressurizado': 'granel-pressurizada',
};

/** Categoria perigosa equivalente por categoria base */
const PERIGOSA_EQUIV: Record<string, string> = {
  'carga-geral':   'perigosa-carga-geral',
  'granel-solido': 'perigosa-granel-solido',
  'granel-liquido':'perigosa-granel-liquido',
  'frigorificada': 'perigosa-frigorificada',
  'conteinerizada':'perigosa-conteinerizada',
};

/** Resolve o número de eixos mais próximo disponível na tabela (menor ou igual) */
function resolveAxleIndex(eixos: number): number {
  const sorted = [...AXLE_INDEX].sort((a, b) => a - b);
  let best = sorted[0];
  for (const a of sorted) {
    if (a <= eixos) best = a;
  }
  return AXLE_INDEX.indexOf(best as typeof AXLE_INDEX[number]);
}

/** Resolve a categoria ANTT para o tipo de carga e flag perigosa */
function resolveCategory(cargoType: string, isDangerous: boolean): string {
  const base = CARGO_TO_ANTT[cargoType] ?? 'carga-geral';
  if (isDangerous && !base.startsWith('perigosa-')) {
    return PERIGOSA_EQUIV[base] ?? 'perigosa-carga-geral';
  }
  return base;
}

/**
 * Calcula o piso mínimo ANTT 2026 (Tabela A, Portaria SUROC nº 4/2026).
 * Fórmula: (km × CCD) + CC
 */
export function getAnttMinimum2026(opts: {
  vehicleType: string;
  cargoType: string;
  km: number;
  isDangerous?: boolean;
}): { total: number; ccd: number; cc: number; eixos: number; categoria: string } {
  const { vehicleType, cargoType, km, isDangerous = false } = opts;
  const eixos = VEHICLE_EIXOS_ANTT[vehicleType] ?? 3;
  const axIdx = resolveAxleIndex(eixos);
  const categoria = resolveCategory(cargoType, isDangerous);

  const ccdRow = CCD_2026[categoria] ?? CCD_2026['carga-geral'];
  const ccRow  = CC_2026[categoria]  ?? CC_2026['carga-geral'];

  // Fallback para a célula null: usar carga-geral
  const ccd = (ccdRow[axIdx] ?? CCD_2026['carga-geral'][axIdx]) as number;
  const cc  = (ccRow[axIdx]  ?? CC_2026['carga-geral'][axIdx]) as number;

  return { total: ccd * km + cc, ccd, cc, eixos, categoria };
}

/**
 * Compatibilidade retroativa: retorna o CCD (R$/km) pelo tipo de veículo.
 * Para o total correto, use getAnttMinimum2026().
 * @deprecated Use getAnttMinimum2026 para o cálculo completo.
 */
export function getAnttMinimumPerKm(vehicleType: string, km: number, cargoType = 'Geral', isDangerous = false): number {
  return getAnttMinimum2026({ vehicleType, cargoType, km, isDangerous }).ccd;
}

/**
 * Custo base por km por veículo (para modelo "Frete por KM")
 * Atualizado conforme referenciais de mercado 2026.
 */
export const BASE_COST_PER_KM: Record<string, number> = {
  'Moto':            1.20,
  'VUC':             2.20,
  'Van / Utilitário':2.20,
  '3/4':             2.70,  // Caminhão 3/4 — intermediário VUC/Toco (ref. mercado 2026)
  'Toco':            3.30,
  'Truck':           4.20,
  'Bitruck':         5.80,
  'Romeu e Julieta': 5.80,
  'Carreta':         7.00,
  'Vanderleia':      7.00,
  'Carreta LS':      8.10,
  'Bi-trem':         8.60,
};

/**
 * Capacidade de carga por tipo de veículo (toneladas)
 * 3/4: Payload típico 4,5 t (carroceria fechada/baú) — exemplos: VW 5.150, MB Accelo 815
 */
export const VEHICLE_CAPACITY_TONS: Record<string, number> = {
  'Moto':             0.3,
  'VUC':              3.5,
  'Van / Utilitário': 1.5,
  '3/4':              4.5,
  'Toco':             8.0,
  'Truck':           14.0,
  'Bitruck':         23.0,
  'Romeu e Julieta': 28.0,
  'Carreta':         28.0,
  'Vanderleia':      45.0,
  'Carreta LS':      45.0,
  'Bi-trem':         57.0,
};

/**
 * Alíquotas internas de ICMS por estado — vigência 2025
 * Aplicável em operações INTRAESTADUAL (intermunicipal dentro do mesmo estado)
 * Fonte: legislações estaduais vigentes + SEFAZ de cada estado
 */
export const ICMS_INTERNAL_RATES: Record<string, number> = {
  AC: 20,   // ↑ LC 481/2024 (abr/2025)
  AL: 19,
  AM: 20,
  AP: 18,
  BA: 19,
  CE: 20,
  DF: 20,
  ES: 17,
  GO: 19,   // Lei 22.460/2023
  MA: 23,   // ↑ Lei 12.426/2024 (fev/2025)
  MG: 18,
  MS: 17,
  MT: 17,
  PA: 19,
  PB: 20,
  PE: 20.5, // Inclui adicional FECOEP
  PI: 22.5, // ↑ Lei 8.558/2024 (abr/2025)
  PR: 19.5, // Inclui adicional FECOEP
  RJ: 20,   // Inclui FECP (2%)
  RN: 20,   // ↑ Lei 11.999/2024 (mar/2025)
  RO: 19.5,
  RR: 20,
  RS: 17.5,
  SC: 17,
  SE: 19,
  SP: 18,
  TO: 20,   // Lei 4.141/2023
};

/** Estados do Sul e Sudeste (aplicam 7% nas saídas para N/NE/CO) */
const SOUTH_SOUTHEAST_UFS = new Set(['SP','RJ','MG','ES','PR','SC','RS']);

/**
 * Calcula a alíquota de ICMS interestadual sobre frete rodoviário.
 * Regra: Resolução do Senado Federal nº 22/1989
 *   - 7%:  origem em Sul/Sudeste → destino em Norte/Nordeste/Centro-Oeste
 *   - 12%: demais operações interestaduais
 *   - Interna: quando origem == destino (usa alíquota interna do estado)
 */
export function getIcmsRateForRoute(originUF: string, destUF: string): number {
  if (!originUF || !destUF) return 12;
  const orig = originUF.toUpperCase();
  const dest = destUF.toUpperCase();
  if (orig === dest) return ICMS_INTERNAL_RATES[orig] ?? 18;
  if (SOUTH_SOUTHEAST_UFS.has(orig) && !SOUTH_SOUTHEAST_UFS.has(dest)) return 7;
  return 12;
}

/**
 * @deprecated Use getIcmsRateForRoute(originUF, destUF) para alíquotas corretas.
 * Mantido para compatibilidade de fallback com inputs sem UF explícita.
 */
export const ICMS_RATES: Record<string, number> = {
  AC:20, AL:19, AM:20, AP:18, BA:19, CE:20, DF:20, ES:17,
  GO:19, MA:23, MG:18, MS:17, MT:17, PA:19, PB:20, PE:20,
  PI:22, PR:19, RJ:20, RN:20, RO:19, RR:20, RS:17, SC:17,
  SE:19, SP:18, TO:20,
};

/**
 * Exporta a tabela para o endpoint GET /antt-table.
 * Retorna os coeficientes vigentes da Portaria SUROC nº 4/2026.
 */
export function getAnttTableSummary() {
  const tipos = [
    { categoria: 'carga-geral',          label: 'Carga Geral' },
    { categoria: 'granel-solido',         label: 'Granel Sólido' },
    { categoria: 'granel-liquido',        label: 'Granel Líquido' },
    { categoria: 'frigorificada',         label: 'Frigorificada / Aquecida' },
    { categoria: 'conteinerizada',        label: 'Conteinerizada' },
    { categoria: 'neogranel',             label: 'Neogranel' },
    { categoria: 'perigosa-carga-geral',  label: 'Perigosa — Carga Geral' },
    { categoria: 'perigosa-granel-solido',label: 'Perigosa — Granel Sólido' },
    { categoria: 'perigosa-granel-liquido',label:'Perigosa — Granel Líquido'},
    { categoria: 'perigosa-frigorificada',label: 'Perigosa — Frigorificada' },
  ];

  return tipos.map(({ categoria, label }) => ({
    tipoCarga: label,
    eixos: AXLE_INDEX.map((eixo, i) => ({
      eixos: eixo,
      ccd: CCD_2026[categoria]?.[i] ?? null,
      cc:  CC_2026[categoria]?.[i] ?? null,
    })),
  }));
}

/** @deprecated Use getAnttMinimum2026 */
export const ANTT_TABLE = [] as never[];
/** @deprecated Use getAnttMinimum2026 */
export const ANTT_CARGAS_PERICULOSAS_ADICIONAL = 0;
/** @deprecated Não usado na nova tabela SUROC 4/2026 */
export const VEHICLE_TO_ANTT_TIPO = {} as Record<string, never>;
