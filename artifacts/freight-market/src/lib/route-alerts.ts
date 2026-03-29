/**
 * Banco de alertas de rota para veículos de carga
 *
 * Fontes:
 * - Decreto SP 54.241/2013 e atualizações (restrição de pesados em SP)
 * - Decreto RJ 43.219/2017 (rodízio RJ)
 * - CONTRAN / DENATRAN circulares
 * - Prefeituras municipais
 * - DNIT — postos de pesagem / balança
 */

export interface RouteAlert {
  id: string;
  type: "restricao_horario" | "rodizio" | "balanca" | "licenca" | "pedaggio_info" | "atencao";
  severity: "info" | "warning" | "danger";
  uf: string;
  city?: string;
  title: string;
  description: string;
  details?: string[];
  source?: string;
}

// ── Restrições de circulação de pesados ──────────────────────────────────────
const RESTRICOES_HORARIO: RouteAlert[] = [
  {
    id: "sp-restricao-pesados",
    type: "restricao_horario",
    severity: "danger",
    uf: "SP",
    city: "São Paulo",
    title: "Restrição de Circulação — São Paulo (capital)",
    description: "Caminhões e veículos pesados com mais de 2 eixos têm circulação restrita nas Marginais Tietê e Pinheiros e vias expressas.",
    details: [
      "⏰ Manhã: 05h00 às 09h00 (seg. a sex.)",
      "⏰ Tarde: 17h00 às 21h00 (seg. a sex.)",
      "🛣️ Vias afetadas: Marginais Tietê, Pinheiros e radiais",
      "📋 Decreto Municipal nº 54.241/2013 e atualizações",
    ],
    source: "Prefeitura de São Paulo / CET",
  },
  {
    id: "sp-restricao-interior",
    type: "restricao_horario",
    severity: "warning",
    uf: "SP",
    title: "Restrição em Rodovias Estaduais — SP",
    description: "Nas Rodovias Anhanguera, Bandeirantes, Castello Branco e Via Dutra (trecho SP), caminhões devem observar horários.",
    details: [
      "⏰ Proibido ultrapassar na faixa da esquerda em horário de pico",
      "⏰ Velocidade reduzida: 80 km/h em condições adversas",
      "🚧 Faixas exclusivas para pesados em alguns trechos",
    ],
    source: "Artesp / DER-SP",
  },
  {
    id: "rj-restricao-pesados",
    type: "restricao_horario",
    severity: "danger",
    uf: "RJ",
    city: "Rio de Janeiro",
    title: "Restrição de Circulação — Rio de Janeiro (capital)",
    description: "Veículos de carga com mais de 2 eixos têm circulação restrita em vias expressas.",
    details: [
      "⏰ Manhã: 06h00 às 09h00 (seg. a sex.)",
      "⏰ Tarde: 16h00 às 20h00 (seg. a sex.)",
      "🛣️ Vias afetadas: Linha Vermelha, Linha Amarela, Avenida Brasil",
      "📋 Decreto Municipal nº 43.219/2017",
    ],
    source: "SMTR Rio de Janeiro",
  },
  {
    id: "bh-restricao-pesados",
    type: "restricao_horario",
    severity: "warning",
    uf: "MG",
    city: "Belo Horizonte",
    title: "Restrição de Circulação — Belo Horizonte",
    description: "Caminhões e veículos pesados têm restrição nas vias arteriais durante horário de pico.",
    details: [
      "⏰ Manhã: 06h30 às 09h00 (seg. a sex.)",
      "⏰ Tarde: 17h00 às 20h00 (seg. a sex.)",
      "🛣️ Vias afetadas: Anel Rodoviário, Avenidas Cristiano Machado e Pedro II",
    ],
    source: "PBH / BHTrans",
  },
  {
    id: "cwb-restricao-pesados",
    type: "restricao_horario",
    severity: "warning",
    uf: "PR",
    city: "Curitiba",
    title: "Restrição de Circulação — Curitiba",
    description: "Veículos com mais de 6,5 toneladas têm restrição no Centro e vias estruturais.",
    details: [
      "⏰ Manhã: 07h00 às 09h00 (seg. a sex.)",
      "⏰ Tarde: 17h30 às 19h30 (seg. a sex.)",
      "📋 Lei Municipal nº 11.095/2004",
    ],
    source: "URBS Curitiba",
  },
  {
    id: "poa-restricao-pesados",
    type: "restricao_horario",
    severity: "warning",
    uf: "RS",
    city: "Porto Alegre",
    title: "Restrição de Circulação — Porto Alegre",
    description: "Caminhões têm restrição em vias centrais e avenidas de grande movimento.",
    details: [
      "⏰ Restrição: 07h00 às 09h30 e 17h00 às 20h00 (seg. a sex.)",
      "📋 Decreto Municipal nº 17.393/2011",
    ],
    source: "EPTC Porto Alegre",
  },
  {
    id: "fortaleza-restricao",
    type: "restricao_horario",
    severity: "warning",
    uf: "CE",
    city: "Fortaleza",
    title: "Restrição de Circulação — Fortaleza",
    description: "Veículos de grande porte têm restrição em avenidas centrais.",
    details: [
      "⏰ Manhã: 06h30 às 08h30 (seg. a sex.)",
      "⏰ Tarde: 17h00 às 19h00 (seg. a sex.)",
    ],
    source: "AMC Fortaleza",
  },
  {
    id: "goiania-restricao",
    type: "restricao_horario",
    severity: "info",
    uf: "GO",
    city: "Goiânia",
    title: "Restrição de Circulação — Goiânia",
    description: "Caminhões acima de 3 eixos têm restrição em vias de grande fluxo.",
    details: [
      "⏰ Pico: 07h00 às 09h00 e 17h00 às 19h00 (seg. a sex.)",
    ],
    source: "CMTC Goiânia",
  },
];

// ── Rodízio por placa ─────────────────────────────────────────────────────────
const RODIZIO: RouteAlert[] = [
  {
    id: "sp-rodizio-comercial",
    type: "rodizio",
    severity: "danger",
    uf: "SP",
    city: "São Paulo",
    title: "Rodízio Comercial — São Paulo (capital)",
    description: "Veículos comerciais com mais de 2 eixos seguem rodízio nas Marginais e vias expressas.",
    details: [
      "Segunda-feira: finais 1 e 2",
      "Terça-feira: finais 3 e 4",
      "Quarta-feira: finais 5 e 6",
      "Quinta-feira: finais 7 e 8",
      "Sexta-feira: finais 9 e 0",
      "⏰ Horário: 05h00–09h00 e 17h00–21h00",
      "📋 Decreto nº 54.241/2013 — CET SP",
    ],
    source: "CET SP",
  },
  {
    id: "rj-rodizio",
    type: "rodizio",
    severity: "warning",
    uf: "RJ",
    city: "Rio de Janeiro",
    title: "Rodízio de Veículos — Rio de Janeiro",
    description: "Rodízio de veículos no Centro e vias expressas baseado no último dígito da placa.",
    details: [
      "Segunda-feira: finais 1 e 2",
      "Terça-feira: finais 3 e 4",
      "Quarta-feira: finais 5 e 6",
      "Quinta-feira: finais 7 e 8",
      "Sexta-feira: finais 9 e 0",
      "⏰ Horário: 07h00–10h00 e 17h00–20h00",
      "⚠️ Veículos de carga: verifique isenções para abastecimento",
    ],
    source: "SMTR Rio de Janeiro",
  },
  {
    id: "sp-rodizio-caminhoes-dnit",
    type: "rodizio",
    severity: "info",
    uf: "SP",
    title: "Operação Rodízio de Caminhões — Via Dutra (BR-116)",
    description: "Caminhões e carretas têm acesso controlado em trechos da Via Dutra nos finais de semana.",
    details: [
      "🚛 Restrição de ultrapassagem em trechos serranos",
      "📅 Vigência reforçada em feriados e datas comemorativas",
      "⚠️ Fiscalização eletrônica em 100% do trecho",
    ],
    source: "CCR NovaDutra / DNIT",
  },
];

// ── Postos de pesagem / balança ───────────────────────────────────────────────
const BALANCAS: RouteAlert[] = [
  {
    id: "balanca-pbt",
    type: "balanca",
    severity: "warning",
    uf: "BR",
    title: "Postos de Pesagem DNIT — Obrigação Legal",
    description: "Todo veículo de carga deve parar nos postos de pesagem do DNIT ao longo da rota.",
    details: [
      "⚖️ PBT máximo: 74 toneladas (combinação com ATPV)",
      "⚖️ Eixo simples: 10 t · Tandem duplo: 17 t · Tandem triplo: 25,5 t",
      "💰 Multa por excesso: até R$ 5.000 por infração (Res. 258/2007 CONTRAN)",
      "🚨 Excesso acima de 5%: veículo retido até regularização",
      "📋 Lei nº 9.503/1997 CTB + Res. CONTRAN 258/2007",
    ],
    source: "DNIT / CONTRAN",
  },
  {
    id: "balanca-sp-interior",
    type: "balanca",
    severity: "info",
    uf: "SP",
    title: "Postos de Pesagem — Rodovias SP",
    description: "Postos de pesagem fixos e móveis nas principais rodovias paulistas.",
    details: [
      "📍 Anhanguera (SP-330): postos em Hortolândia e Campinas",
      "📍 Bandeirantes (SP-348): posto em Jundiaí",
      "📍 Castello Branco (SP-280): postos em Itu",
      "📍 Presidente Dutra (BR-116): múltiplos postos",
      "🚔 Polícia Rodoviária realiza pesagem móvel sem aviso",
    ],
    source: "DER-SP / Artesp",
  },
  {
    id: "balanca-pr",
    type: "balanca",
    severity: "info",
    uf: "PR",
    title: "Postos de Pesagem — Paraná",
    description: "Paraná possui rede densa de postos de pesagem nas concessões estaduais.",
    details: [
      "📍 BR-277 (Curitiba–Guarapuava): pesagem eletrônica contínua",
      "📍 BR-376 (Ponta Grossa–Apucarana): posto fixo + pesagem dinâmica",
      "⚖️ Sistema WIM (Weigh in Motion) em operação em vários trechos",
    ],
    source: "DER-PR / ECovias",
  },
];

// ── Licenças especiais / ANTT ────────────────────────────────────────────────
const LICENCAS: RouteAlert[] = [
  {
    id: "licenca-aet",
    type: "licenca",
    severity: "warning",
    uf: "BR",
    title: "AET — Autorização Especial de Trânsito",
    description: "Veículos com dimensões ou pesos acima do limite legal precisam de AET do DNIT.",
    details: [
      "📏 Largura > 2,60m: necessita AET",
      "📏 Comprimento > 19,80m (simples) ou 30m (combin.): AET",
      "⚖️ Peso acima do PBT legal: AET + escolta em casos extremos",
      "💻 Solicitação: portal DNIT — dnit.gov.br/AET",
      "⏱️ Prazo de emissão: até 3 dias úteis",
    ],
    source: "DNIT / Res. CONTRAN 210/2006",
  },
  {
    id: "licenca-produtos-perigosos",
    type: "licenca",
    severity: "danger",
    uf: "BR",
    title: "Transporte de Produtos Perigosos",
    description: "Carga classificada como perigosa exige documentação específica e treinamento.",
    details: [
      "📄 CIPP (Certificado de Inspeção para Produto Perigoso)",
      "📄 MOPP (Movimentação Operacional de Produtos Perigosos) para o motorista",
      "🚨 Painel de segurança e rótulos de risco obrigatórios",
      "📋 Resolução ANTT 5.232/2016",
    ],
    source: "ANTT / Res. 5.232/2016",
  },
];

// ── Alertas gerais ────────────────────────────────────────────────────────────
const ALERTAS_GERAIS: RouteAlert[] = [
  {
    id: "feriados-nacionais",
    type: "atencao",
    severity: "info",
    uf: "BR",
    title: "Operação Especial em Feriados",
    description: "Em feriados nacionais e pontos facultativos, restrições de circulação são ampliadas.",
    details: [
      "🚛 Carretas bitrem e rodotrens: proibição total em alguns feriados",
      "📅 Consulte sempre o calendário da PRF e concessionárias",
      "🌐 prf.gov.br — operações especiais",
    ],
    source: "PRF / DNIT",
  },
];

// ── Mapa de alertas por UF ───────────────────────────────────────────────────
const ALL_ALERTS = [...RESTRICOES_HORARIO, ...RODIZIO, ...BALANCAS, ...LICENCAS, ...ALERTAS_GERAIS];

/**
 * Retorna alertas relevantes para uma lista de UFs percorridas + tipo de veículo
 */
export function getAlertsForRoute(ufs: string[], vehicleType: string, isDangerousCargo = false): RouteAlert[] {
  const alerts: RouteAlert[] = [];
  const ufSet = new Set(ufs.map(u => u.toUpperCase()));

  ALL_ALERTS.forEach(alert => {
    if (alert.uf === "BR") {
      // Alertas nacionais — sempre incluir
      if (alert.id === "licenca-produtos-perigosos" && !isDangerousCargo) return;
      alerts.push(alert);
    } else if (ufSet.has(alert.uf)) {
      alerts.push(alert);
    }
  });

  // Filtrar alertas de pesagem para veículos leves
  const lightVehicles = ["Moto", "Van / Utilitário"];
  if (lightVehicles.includes(vehicleType)) {
    return alerts.filter(a => a.type !== "balanca" && a.id !== "licenca-aet");
  }

  return alerts;
}

/**
 * Número de eixos reais por tipo de veículo
 * Fonte: CONTRAN / DENATRAN / ANTT
 *
 *  Moto          → 2 eixos (Cat. 1 ANTT — tarifa 50% do eixo base)
 *  VUC / Van     → 2 eixos (Cat. 2)
 *  Toco / 3-4    → 2 eixos (Cat. 2 — eixo dianteiro + traseiro simples)
 *  Truck         → 3 eixos (Cat. 3 — eixo dianteiro + tandem traseiro)
 *  Bitruck       → 4 eixos (Cat. 4)
 *  Romeu/Julieta → 5 eixos (Cat. 5 — cavalo 2 + reboque 3)
 *  Carreta       → 6 eixos (Cat. 6 — cavalo 3 + semirreboque 3)
 *  Carreta LS    → 7 eixos (Cat. 7 — cavalo 3 + semirreboque 4)
 *  Vanderleia    → 7 eixos (Cat. 7)
 *  Bi-trem       → 9 eixos (Cat. 9 — cavalo 3 + 2 semireboques 3+3)
 */
export const VEHICLE_AXLES: Record<string, number> = {
  "Moto":            2,
  "Van / Utilitário":2,
  "VUC":             2,
  "3/4":             2,   // Caminhão 3/4 — 2 eixos, Cat. 2 de pedágio
  "Toco":            2,
  "Truck":           3,
  "Bitruck":         4,
  "Romeu e Julieta": 5,
  "Carreta":         6,
  "Carreta LS":      7,
  "Vanderleia":      7,
  "Bi-trem":         9,
};

/**
 * Veículos que recebem tarifa reduzida de moto (50% da Cat. 2)
 */
const MOTO_TYPES = new Set(["Moto"]);

/**
 * Multiplicador de pedágio ANTT por número de eixos
 * Base: Cat. 2 (2 eixos — carro/toco) = 1.0×
 *
 * Tabela ANTT Res. 6.442/2021 — tarifas relativas ao eixo padrão:
 *  Cat. 1 (moto)       0.5×
 *  Cat. 2 (2 eixos)    1.0×  ← base
 *  Cat. 3 (3 eixos)    1.5×
 *  Cat. 4 (4 eixos)    2.0×
 *  Cat. 5 (5 eixos)    2.5×
 *  Cat. 6 (6 eixos)    3.0×
 *  Cat. 7 (7 eixos)    3.5×
 *  Cat. 8 (8 eixos)    4.0×
 *  Cat. 9 (9 eixos)    4.5×
 */
export const TOLL_AXLE_MULTIPLIER: Record<number, number> = {
  2: 1.0,   // Cat. 2 — VUC, Toco, 3/4
  3: 1.5,   // Cat. 3 — Truck
  4: 2.0,   // Cat. 4 — Bitruck
  5: 2.5,   // Cat. 5 — Romeu e Julieta
  6: 3.0,   // Cat. 6 — Carreta simples
  7: 3.5,   // Cat. 7 — Carreta LS / Vanderleia
  8: 4.0,   // Cat. 8
  9: 4.5,   // Cat. 9 — Bi-trem
};

export function getTollMultiplier(axles: number, vehicleType?: string): number {
  // Moto tem tarifa especial Cat. 1 = 50% da Cat. 2
  if (vehicleType && MOTO_TYPES.has(vehicleType)) return 0.5;
  const keys = Object.keys(TOLL_AXLE_MULTIPLIER).map(Number).sort((a, b) => a - b);
  const closest = keys.reduce((prev, curr) =>
    Math.abs(curr - axles) < Math.abs(prev - axles) ? curr : prev, keys[0]);
  return TOLL_AXLE_MULTIPLIER[closest] ?? 1.0;
}

export function getAxleCategory(axles: number, vehicleType?: string): string {
  if (vehicleType && MOTO_TYPES.has(vehicleType)) return "Cat. 1 (Moto) · 0.5×";
  if (axles <= 2) return "Cat. 2 · 1.0×";
  if (axles === 3) return "Cat. 3 · 1.5×";
  if (axles === 4) return "Cat. 4 · 2.0×";
  if (axles === 5) return "Cat. 5 · 2.5×";
  if (axles === 6) return "Cat. 6 · 3.0×";
  if (axles === 7) return "Cat. 7 · 3.5×";
  if (axles === 8) return "Cat. 8 · 4.0×";
  return "Cat. 9 · 4.5×";
}
