import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { getAnttMinimum2026, BASE_COST_PER_KM, VEHICLE_CAPACITY_TONS, ICMS_RATES, ICMS_INTERNAL_RATES, getIcmsRateForRoute, getAnttTableSummary } from './antt-table.js';
import { db } from '@workspace/db';
import { freightCalculationsTable } from '@workspace/db';
import { eq, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export interface FreightCalculatorInput {
  origin: string;
  destination: string;
  originUF?: string;    // UF de origem (ex: "SP") — usado para alíquota ICMS correta
  destUF?: string;      // UF de destino (ex: "MG") — usado para alíquota ICMS correta
  distanceKm: number;
  cargoType: string;
  weightKg: number;
  volumeM3?: number;
  vehicleType: string;
  operationType: 'lotacao' | 'fracionado';
  // Custos adicionais
  tollValue?: number;
  insurancePercent?: number;
  grisPercent?: number;
  adValoremPercent?: number;
  cargoValue?: number;
  adminFee?: number;
  // Diesel
  dieselPricePerLiter?: number;
  consumptionKmPerL?: number;
  // Impostos
  applyIcms?: boolean;
  icmsPercent?: number;
  applyIss?: boolean;
  issPercent?: number;
  applyPisCofins?: boolean;
  pisCofinsPercent?: number;
  // Frete perigoso
  isDangerousCargo?: boolean;
  // Margem desejada
  desiredMarginPercent?: number;
}

export interface FreightModel {
  name: string;
  description: string;
  baseValue: number;
  isBelowAntt: boolean;
}

export interface FreightCalculatorResult {
  // Modelos calculados
  models: FreightModel[];
  // Mínimo ANTT
  anttMinimum: number;
  anttCostPerKm: number;
  // Modelo recomendado
  recommendedModel: FreightModel;
  // Custos adicionais
  tollValue: number;
  insuranceValue: number;
  grisValue: number;
  adValoremValue: number;
  adminFee: number;
  totalAdditional: number;
  // Impostos
  icmsBase: number;        // Base de cálculo do ICMS "por dentro" (LC 87/1996, Art. 13 §1º I)
  icmsRate: number;        // Alíquota efetiva aplicada
  icmsValue: number;       // Valor do ICMS = icmsBase × alíquota
  issValue: number;
  pisCofinsValue: number;
  totalTaxes: number;
  // Totais
  subtotalBeforeTaxes: number;
  totalGross: number;
  totalNet: number;
  // Peso cubado
  cubedWeightKg: number;
  effectiveWeightKg: number;
  // Capacidade do veículo
  vehicleCapacityTons: number;
  loadFactor: number;
  // Sugestão de preço ideal
  suggestedPrice: number;
  profitMarginPercent: number;
  // Margem sobre o mínimo ANTT
  profitMargin: number;
  // Info ANTT
  anttFaixa: string;
  // Diesel
  dieselCost: number;
  dieselLiters: number;
  consumptionKmPerL: number;
}

const FATOR_CUBAGEM = 300; // 1m³ = 300kg (padrão rodoviário)

@Injectable()
export class FreightCalculatorService {

  calculate(input: FreightCalculatorInput): FreightCalculatorResult {
    const {
      distanceKm: km, weightKg: weight, volumeM3 = 0,
      vehicleType, operationType, cargoType,
      tollValue = 0, insurancePercent = 0, grisPercent = 0,
      adValoremPercent = 0, cargoValue = 0, adminFee = 0,
      dieselPricePerLiter = 0, consumptionKmPerL = 0,
      applyIcms = true, applyIss = false, applyPisCofins = false,
      issPercent = 2.5, pisCofinsPercent = 3.65,
      isDangerousCargo = false,
      desiredMarginPercent = 15,
    } = input;

    if (!km || km <= 0) throw new BadRequestException('Distância deve ser maior que zero');
    if (!weight || weight <= 0) throw new BadRequestException('Peso deve ser maior que zero');
    if (!vehicleType) throw new BadRequestException('Tipo de veículo é obrigatório');

    // ── Peso cubado ──────────────────────────────────────────────
    const cubedWeight = volumeM3 > 0 ? volumeM3 * FATOR_CUBAGEM : 0;
    const effectiveWeight = Math.max(weight, cubedWeight);

    // ── ANTT (Portaria SUROC nº 4/2026 — Res. 6.076/2026) ────────
    // Fórmula oficial: Piso = (km × CCD) + CC
    const anttResult = getAnttMinimum2026({
      vehicleType,
      cargoType,
      km,
      isDangerous: isDangerousCargo,
    });
    const anttPerKm = anttResult.ccd;
    const anttMinimum = anttResult.total;
    const anttFaixa = `${anttResult.eixos} eixos — ${anttResult.categoria.replace(/-/g, ' ')}`;

    // ── Modelo 1: Frete por KM ───────────────────────────────────
    const baseCostPerKm = BASE_COST_PER_KM[vehicleType] ?? 4.10;
    const freteKm = baseCostPerKm * km;

    // ── Modelo 2: Frete por Peso ─────────────────────────────────
    const valorPorKg = operationType === 'lotacao' ? 0.28 : 0.45;
    const fretePeso = effectiveWeight * valorPorKg;

    // ── Modelo 3: Frete por Cubagem ───────────────────────────────
    const freteCubagem = cubedWeight > 0 ? cubedWeight * valorPorKg : 0;

    // ── Modelo 4: Mínimo ANTT ─────────────────────────────────────
    const freteAntt = anttMinimum;

    // ── Modelo 5: Frete Final (maior entre calculado e ANTT) ──────
    const baseCalculado = Math.max(freteKm, fretePeso, freteCubagem > 0 ? freteCubagem : 0);
    const freteFinal = Math.max(baseCalculado, anttMinimum);

    const models: FreightModel[] = [
      {
        name: 'Por KM',
        description: `${km.toLocaleString('pt-BR')} km × R$ ${baseCostPerKm.toFixed(2)}/km`,
        baseValue: Math.round(freteKm * 100) / 100,
        isBelowAntt: freteKm < anttMinimum,
      },
      {
        name: 'Por Peso',
        description: `${effectiveWeight.toLocaleString('pt-BR')} kg × R$ ${valorPorKg.toFixed(2)}/kg`,
        baseValue: Math.round(fretePeso * 100) / 100,
        isBelowAntt: fretePeso < anttMinimum,
      },
      ...(cubedWeight > 0 ? [{
        name: 'Por Cubagem',
        description: `${volumeM3}m³ → ${cubedWeight.toLocaleString('pt-BR')} kg cubados × R$ ${valorPorKg.toFixed(2)}/kg`,
        baseValue: Math.round(freteCubagem * 100) / 100,
        isBelowAntt: freteCubagem < anttMinimum,
      }] : []),
      {
        name: 'Mínimo ANTT',
        description: `(${km.toLocaleString('pt-BR')} km × R$ ${anttPerKm.toFixed(4)}/km) + R$ ${anttResult.cc.toFixed(2)} CC`,
        baseValue: Math.round(freteAntt * 100) / 100,
        isBelowAntt: false,
      },
      {
        name: 'Frete Final',
        description: 'Maior valor entre todos os modelos (garante conformidade legal)',
        baseValue: Math.round(freteFinal * 100) / 100,
        isBelowAntt: false,
      },
    ];

    // Modelo recomendado = Frete Final
    const recommendedModel = models[models.length - 1];
    const baseForAdditionals = recommendedModel.baseValue;

    // ── Custo de Diesel ───────────────────────────────────────────
    const actualConsumption = consumptionKmPerL > 0 ? consumptionKmPerL : 0;
    const dieselLiters = actualConsumption > 0 ? km / actualConsumption : 0;
    const dieselCost = dieselLiters > 0 ? dieselLiters * dieselPricePerLiter : 0;

    // ── Custos adicionais (cobráveis do cliente) ──────────────────
    // Diesel NÃO entra no frete: já está embutido no CCD da tabela ANTT.
    // É exibido como custo operacional informativo.
    const calcInsurance = (insurancePercent / 100) * (cargoValue || baseForAdditionals);
    const calcGris = (grisPercent / 100) * (cargoValue || baseForAdditionals);
    const calcAdValorem = (adValoremPercent / 100) * (cargoValue || baseForAdditionals);
    const totalAdditional = tollValue + calcInsurance + calcGris + calcAdValorem + adminFee;
    const subtotalBeforeTaxes = baseForAdditionals + totalAdditional;

    // ── ICMS "por dentro" ─────────────────────────────────────────
    // Fundamento: LC 87/1996 (Lei Kandir), Art. 13, §1º, inciso I:
    // "Integra a base de cálculo do imposto o montante do próprio imposto."
    //
    // Base de cálculo (LC 87/1996 Art. 13, §1º + RICMS/SP Art. 37):
    //   Inclui: frete + pedágio + seguro + GRIS + ad valorem + encargos debitados ao tomador
    //
    // Fórmula "por dentro":
    //   BC  = Frete_Líq / (1 - alíq)          ← base de cálculo (inclusive do ICMS)
    //   ICMS = BC × alíq                        ← o que vai para o estado
    //   Frete ao cliente = BC  (já contém ICMS)
    //
    // Alíquota interestadual (Res. Senado nº 22/1989):
    //   7%  — Sul/Sudeste → Norte/Nordeste/Centro-Oeste
    //   12% — demais operações interestaduais
    //   Interna — mesmo estado (usa tabela de alíquotas internas por UF)
    const oUF = (input.originUF ?? '').toUpperCase();
    const dUF = (input.destUF ?? '').toUpperCase();
    const icmsRate = applyIcms
      ? (input.icmsPercent != null
          ? input.icmsPercent
          : oUF && dUF
            ? getIcmsRateForRoute(oUF, dUF)
            : ICMS_RATES[dUF] ?? 12)
      : 0;

    // BC = subtotalLíq / (1 − alíq)   →   ICMS = BC × alíq   →   Frete bruto = BC
    const icmsBase  = applyIcms && icmsRate > 0
      ? subtotalBeforeTaxes / (1 - icmsRate / 100)
      : subtotalBeforeTaxes;
    const icmsValue = applyIcms && icmsRate > 0
      ? icmsBase * (icmsRate / 100)
      : 0;

    // ── ISS (apenas transporte municipal — LC 116/2003, item 16) ─
    // Base: valor do serviço, sem ICMS (competência tributária exclusiva do município)
    // Cálculo "por fora" (prática padrão) sobre o subtotal pré-ICMS
    const issValue = applyIss ? subtotalBeforeTaxes * (issPercent / 100) : 0;

    // ── PIS/COFINS ────────────────────────────────────────────────
    // Regime cumulativo (Lucro Presumido): PIS 0,65% + COFINS 3,00% = 3,65%
    // Regime não-cumulativo (Lucro Real): PIS 1,65% + COFINS 7,60% = 9,25%
    // Base: receita bruta de prestação de serviços (subtotal pré-ICMS, por simplificação)
    const pisCofinsValue = applyPisCofins ? subtotalBeforeTaxes * (pisCofinsPercent / 100) : 0;

    const totalTaxes = icmsValue + issValue + pisCofinsValue;

    // totalGross = icmsBase + ISS + PIS/COFINS
    // Como icmsBase = subtotalBeforeTaxes + icmsValue, o totalGross abaixo está correto:
    const totalGross = subtotalBeforeTaxes + totalTaxes;
    const totalNet   = totalGross - totalTaxes; // = subtotalBeforeTaxes (o que o transportador fica)

    // ── Capacidade e aproveitamento ───────────────────────────────
    const capacityTons = VEHICLE_CAPACITY_TONS[vehicleType] ?? 14;
    const loadFactor = Math.min((effectiveWeight / 1000) / capacityTons, 1);

    // ── Preço sugerido (inclui margem) ───────────────────────────
    const suggestedPrice = totalGross * (1 + desiredMarginPercent / 100);
    const profitMarginPercent = desiredMarginPercent;

    return {
      models,
      anttMinimum: Math.round(anttMinimum * 100) / 100,
      anttCostPerKm: Math.round(anttPerKm * 100) / 100,
      anttFaixa,
      recommendedModel,
      tollValue,
      insuranceValue: Math.round(calcInsurance * 100) / 100,
      grisValue: Math.round(calcGris * 100) / 100,
      adValoremValue: Math.round(calcAdValorem * 100) / 100,
      adminFee,
      totalAdditional: Math.round(totalAdditional * 100) / 100,
      icmsBase: Math.round(icmsBase * 100) / 100,
      icmsRate,
      icmsValue: Math.round(icmsValue * 100) / 100,
      issValue: Math.round(issValue * 100) / 100,
      pisCofinsValue: Math.round(pisCofinsValue * 100) / 100,
      totalTaxes: Math.round(totalTaxes * 100) / 100,
      subtotalBeforeTaxes: Math.round(subtotalBeforeTaxes * 100) / 100,
      totalGross: Math.round(totalGross * 100) / 100,
      totalNet: Math.round(totalNet * 100) / 100,
      cubedWeightKg: Math.round(cubedWeight * 100) / 100,
      effectiveWeightKg: Math.round(effectiveWeight * 100) / 100,
      vehicleCapacityTons: capacityTons,
      loadFactor: Math.round(loadFactor * 1000) / 10,
      suggestedPrice: Math.round(suggestedPrice * 100) / 100,
      profitMarginPercent,
      profitMargin: Math.round((totalGross - anttMinimum) * 100) / 100,
      dieselCost: Math.round(dieselCost * 100) / 100,
      dieselLiters: Math.round(dieselLiters * 10) / 10,
      consumptionKmPerL: actualConsumption,
    };
  }

  async saveCalculation(userId: string, input: FreightCalculatorInput, result: FreightCalculatorResult, label?: string) {
    const id = randomUUID();
    await db.insert(freightCalculationsTable).values({
      id,
      userId,
      label: label ?? null,
      origin: input.origin,
      destination: input.destination,
      distanceKm: input.distanceKm,
      vehicleType: input.vehicleType,
      cargoType: input.cargoType,
      weightKg: input.weightKg,
      anttMinimum: result.anttMinimum,
      totalGross: result.totalGross,
      suggestedPrice: result.suggestedPrice,
      tollValue: result.tollValue,
      snapshot: { input, result } as any,
    });
    return { id, saved: true };
  }

  async getHistory(userId: string, limit = 20) {
    const rows = await db
      .select({
        id: freightCalculationsTable.id,
        label: freightCalculationsTable.label,
        origin: freightCalculationsTable.origin,
        destination: freightCalculationsTable.destination,
        distanceKm: freightCalculationsTable.distanceKm,
        vehicleType: freightCalculationsTable.vehicleType,
        cargoType: freightCalculationsTable.cargoType,
        weightKg: freightCalculationsTable.weightKg,
        anttMinimum: freightCalculationsTable.anttMinimum,
        totalGross: freightCalculationsTable.totalGross,
        suggestedPrice: freightCalculationsTable.suggestedPrice,
        tollValue: freightCalculationsTable.tollValue,
        createdAt: freightCalculationsTable.createdAt,
        snapshot: freightCalculationsTable.snapshot,
      })
      .from(freightCalculationsTable)
      .where(eq(freightCalculationsTable.userId, userId))
      .orderBy(desc(freightCalculationsTable.createdAt))
      .limit(limit);
    return rows;
  }

  async deleteCalculation(userId: string, id: string) {
    await db
      .delete(freightCalculationsTable)
      .where(eq(freightCalculationsTable.id, id));
    return { deleted: true };
  }

  getAnttTable() {
    return {
      table: getAnttTableSummary(),
      updatedAt: '2026-03-20',
      resolution: 'Resolução ANTT nº 6.076/2026 + Portaria SUROC nº 4/2026',
      dieselRef: 'R$ 7,35/litro (ANP, 15-21/mar/2026)',
      formula: 'Piso (R$) = (km × CCD) + CC',
    };
  }
}
