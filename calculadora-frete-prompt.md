# Calculadora de Frete — Módulo Transportadora
## Especificação Completa (FreteRas)

---

## Visão Geral

O módulo possui **duas calculadoras** acessadas por abas:

| Aba | Arquivo | Finalidade |
|---|---|---|
| **Carga Fechada / Lotação** | `calculadora-frete.tsx` | Cálculo de frete rodoviário por viagem (piso ANTT, ICMS, seguro, rota, pedágio) |
| **Dedicado / Distribuição** | `calculadora-distribuicao.tsx` | Cálculo de frete dedicado por custo operacional mensal (fixo + variável + impostos) |

---

---

# CALCULADORA 1 — CARGA FECHADA / LOTAÇÃO

## Descrição
Calcula o frete de transporte rodoviário de carga por viagem.
O cálculo segue o **piso mínimo ANTT (Res. 6.076/2026 + SUROC 4/2026)** como base,
aplicando adicionais de seguro, GRIS, Ad Valorem, impostos e margem de lucro.
Gera uma **proposta comercial** em PDF para envio ao embarcador.

---

## Seção 1 — Veículo

| Campo | Tipo | Padrão | Opções |
|---|---|---|---|
| Tipo de Veículo | select | Truck | VUC, 3/4, Toco, Truck, Bitruck, Carreta, Carreta LS, Bi-trem, Vanderleia, Romeu e Julieta, Van / Utilitário, Moto |
| Eixos personalizados | number | (auto pelo veículo) | 2–9 |

**Eixos padrão por veículo (ANTT):**
- Moto / VUC / Van / 3/4 / Toco = 2 eixos
- Truck = 3 eixos
- Bitruck = 4 eixos
- Carreta = 5 eixos
- Vanderleia = 6 eixos
- Carreta LS = 7 eixos
- Bi-trem = 9 eixos

---

## Seção 2 — Tipo de Carga

| Campo | Tipo | Padrão | Opções |
|---|---|---|---|
| Tipo de Carga | select | Geral | Geral, Granel Sólido, Granel Líquido, Frigorificado, Congelado, Perecível, Químico, Perigoso, Valores, Agrícola, Industrial, Papel/Celulose, Madeira, Veículos, Outros |
| Tipo de Operação | radio | Lotação | Lotação (carga fechada), Fracionado |
| Carga Perigosa | toggle | Não | Sim/Não |

---

## Seção 3 — Dados da Carga

| Campo | Tipo | Unidade | Observação |
|---|---|---|---|
| Peso | number | kg | Obrigatório para ANTT |
| Volume | number | m³ | Opcional (cubagem) |
| Valor da Mercadoria | number | R$ | Necessário para seguro e Ad Valorem |

---

## Seção 4 — Seguro e Adicionais

| Campo | Tipo | Padrão | Observação |
|---|---|---|---|
| Seguro de Carga (%) | number | — | % sobre valor da mercadoria |
| GRIS (%) | number | 0,30% | Gerenciamento de Risco |
| Ad Valorem (%) | number | — | % sobre valor da mercadoria |
| Taxa Administrativa (%) | number | — | % sobre frete base |

**Fórmulas:**
```
seguro      = valorMercadoria × seguroPercent / 100
gris        = valorMercadoria × grisPercent / 100
adValorem   = valorMercadoria × adValoremPercent / 100
adminFee    = freteBase × adminFeePercent / 100
totalAdicionais = pedágio + seguro + gris + adValorem + adminFee
```

---

## Seção 5 — Impostos

| Imposto | Toggle | Padrão (%) | Método | Base legal |
|---|---|---|---|---|
| ICMS | ✓ ativo | 12% (interestadual) | **Por dentro** (LC 87/1996, Art. 13, §1º, I) | Res. Senado 22/1989 |
| ISS | ✗ | 2,5% | Por dentro | Municípios |
| PIS/COFINS | ✗ | 3,65% | Por dentro | Lucro Presumido |

**Tabela ICMS Interestadual:**
- Sul/Sudeste → Norte/Nordeste/Centro-Oeste: **7%**
- Demais interestaduais: **12%**
- Interna (mesmo estado): alíquota interna do estado (17%–23%)

**Tabela ICMS Interno por UF (2026):**
AC=20%, AL=19%, AM=20%, AP=18%, BA=19%, CE=20%, DF=20%, ES=17%, GO=19%,
MA=23%, MG=18%, MS=17%, MT=17%, PA=19%, PB=20%, PE=20,5%, PI=22,5%,
PR=19,5%, RJ=20%, RN=20%, RO=19,5%, RR=20%, RS=17,5%, SC=17%, SE=19%,
SP=18%, TO=20%

**Fórmula ICMS "por dentro":**
```
BC_ICMS  = subtotalLíquido / (1 − alíqICMS)
ICMS     = BC_ICMS × alíqICMS
```

---

## Seção 6 — Margem de Lucro

| Campo | Tipo | Padrão |
|---|---|---|
| Margem desejada (%) | number | 15% |

```
preçoFinal = totalCustos / (1 − margem)
lucro = preçoFinal − totalCustos
```

---

## Seção 7 — Diesel e Consumo

| Campo | Tipo | Padrão |
|---|---|---|
| Preço do Diesel (R$/L) | number | R$ 7,35 |
| Consumo (km/L) | number | Padrão por veículo |

**Consumo padrão por veículo (km/L):**
- Moto: 25 | VUC: 8,5 | Van/Utilitário: 9 | 3/4: 7,5
- Toco: 7,0 | Truck: 5,5 | Bitruck: 4,5
- Romeu e Julieta: 3,8 | Carreta: 3,2
- Vanderleia: 3,0 | Carreta LS: 2,8 | Bi-trem: 2,5

```
litros     = distanciaKm / consumo
custoDiesel = litros × preçoDiesel
```

---

## Seção 8 — Origem, Destino e Rota

### Funcionalidades
- **Autocomplete de cidades** (busca no banco de dados do sistema)
- **Rota simples** (A→B) com até **3 alternativas de rota**
- **Multi-stop** (A→B→C→...→G, até 5 paradas intermediárias)
- **Somente Ida** ou **Ida e Volta** (distância e pedágio × 2)
- Integração com **Valhalla/OSRM** para cálculo de rotas reais
- Fallback: Haversine × 1,28 quando offline
- **Cálculo de pedágios por eixo** via Overpass API (dados OSM reais)

| Campo | Tipo |
|---|---|
| Cidade de Origem | autocomplete (cidade + UF) |
| Paradas Intermediárias | até 5 pontos intermediários |
| Cidade de Destino | autocomplete (cidade + UF) |
| Distância (km) | number (auto ou manual) |
| Pedágios (R$) | number (auto ou manual) |

### Mapa
- Exibe o traçado da rota no mapa (Leaflet/OpenStreetMap)
- Destaca alternativas de rota com cores diferentes
- Mostra tempo estimado, km e pedágios por trecho

---

## Seção 9 — Alertas da Rota

Alertas automáticos gerados com base nos **estados atravessados** pela rota:
- Restrições de veículos perigosos
- Rodízio municipal
- ZMRC (Zona de Máxima Restrição de Circulação)
- Janelas horárias de circulação
- Restrições por porte do veículo
- Alertas climáticos e de estrada

Severidade: **Crítico** (vermelho) | **Alerta** (âmbar)

---

## Piso Mínimo ANTT (Res. 6.076/2026 + SUROC 4/2026)

Calculado com base em:
- Tipo de carga (geral, perigoso, frigorificado, a granel, etc.)
- Tipo de operação (lotação ou fracionado)
- Distância em km
- Número de eixos do veículo

O sistema indica se o valor calculado está **conforme** ou **abaixo do piso mínimo** com badge visual.

---

## Resultado da Calculadora 1

| Campo | Descrição |
|---|---|
| Total Bruto (Recomendado) | Frete base + todos os adicionais + impostos |
| Preço Sugerido ao Embarcador | Total bruto + margem de lucro |
| Lucro (%) | Margem sobre o preço sugerido |
| Piso Mínimo ANTT | Valor em R$ com badge conforme/abaixo |
| Faixa ANTT | Ex: "201–300 km, Carga Geral, Truck" |
| Custo ANTT (R$/km) | Referência por quilômetro |
| Diesel | Litros estimados e custo total |
| Pedágio | Total por número de eixos |
| Seguro de Carga | Valor calculado |
| GRIS | Valor calculado |
| Ad Valorem | Valor calculado |
| ICMS | Base de cálculo + alíquota + valor |
| ISS / PIS/COFINS | Valor (quando ativos) |
| Todos os modelos de cálculo | Tabela comparativa dos 5 modelos ANTT |
| Peso Cubado | Maior entre peso real e cubado |
| Carga útil | % de aproveitamento do veículo |

### Modelos de Frete ANTT (5 tabelas)
O sistema calcula automaticamente o frete pelos 5 modelos e recomenda o mais adequado:
1. Custo operacional por km
2. Custo por tonelada
3. Custo por m³
4. Custo por tonelada × km (TKU)
5. Valor mínimo por viagem

---

## Histórico de Cálculos

- Salvar cálculo com **rótulo personalizado**
- Listar histórico dos últimos cálculos salvos
- Visualizar snapshot completo de qualquer cálculo anterior
- Gerar proposta a partir do histórico

---

## Proposta Comercial (PDF)

Ao clicar em **"Gerar Proposta"**, abre uma nova aba `/proposta` com:
- Logo e dados da transportadora
- Rota, veículo, tipo de carga, peso
- Composição detalhada do valor (base + adicionais + impostos + margem)
- Piso mínimo ANTT como referência
- Validade e condições
- Botão de impressão/PDF

---

---

# CALCULADORA 2 — DEDICADO / DISTRIBUIÇÃO

## Descrição
Calcula o custo total de operação mensal de um veículo dedicado para distribuição urbana.
Estruturado em **custos fixos + variáveis + operacionais + seguro de carga**,
com impostos por dentro e simulação de proposta fixo-variável (diária + km).
Todo o cálculo é **100% frontend** (sem chamada à API).

---

## Veículos Disponíveis

| Veículo | Consumo padrão (km/L) | Depreciação sugerida (R$/mês) |
|---|---|---|
| Moto | 25 | R$ 280 |
| Utilitário | 12 | R$ 600 |
| VUC | 8,5 | R$ 800 |
| Van | 9,0 | R$ 950 |
| 3/4 | 7,5 | R$ 1.100 |
| Toco | 7,0 | R$ 1.500 |
| Truck | 5,5 | R$ 2.200 |
| Bitruck | 4,5 | R$ 2.800 |
| Carreta | 3,2 | R$ 3.800 |

---

## Modelos de Pagamento

| Modelo | Resultado gerado |
|---|---|
| **Diária + Por Km** | Diária mínima (R$/dia) + Valor mínimo por km (R$/km) |
| **Fixo Mensal** | Valor mensal total (R$/mês) |
| **Por Entrega** | Valor por entrega/nota fiscal (R$/entrega) |

---

## Seção 1 — Veículo & Modelo de Remuneração

| Campo | Tipo | Padrão |
|---|---|---|
| Tipo de Veículo | select | VUC |
| Modelo de Pagamento | select | Diária + Por Km |

### Sub-painel: Simular Proposta Fixo-Variável *(opcional, só no modelo Diária + Km)*

| Campo | Tipo | Descrição |
|---|---|---|
| Diária cobrada (R$/dia) | number | Componente fixo — independe dos km rodados |
| Valor por km (R$/km) | number | Componente variável — cobrado pelos km efetivamente rodados |

**Resultado inline (quando preenchido):**
- Receita/mês
- Lucro/mês (verde se ≥ 0, vermelho se negativo)
- Margem real % (verde ≥ 10%, âmbar ≥ 0%, vermelho < 0%)

---

## Seção 2 — Custos Fixos Mensais

| Campo | Padrão | Descrição |
|---|---|---|
| Salário/Diária Motorista (R$/mês) | R$ 3.500 | Remuneração base mensal |
| Depreciação (R$/mês) | Por veículo | Recomendado ≥ 1,5% do valor do veículo/mês |
| Seguro Veículo (R$/mês) | R$ 400 | Seguro do veículo rateado mensalmente |
| IPVA + ANTT (R$/mês) | R$ 200 | IPVA + RNTRC/ANTT ÷ 12 |
| Licenciamento (R$/mês) | R$ 80 | |
| Outros fixos (R$/mês) | R$ 0 | |

```
totalFixo = salário + depreciação + seguroVeículo + IPVA/ANTT + licenciamento + outros
```

---

## Seção 3 — Custos Variáveis (por km)

| Campo | Padrão | Descrição |
|---|---|---|
| Diesel (R$/litro) | R$ 7,35 | Preço na bomba |
| Consumo (km/L) | Por veículo | Deixar em branco para usar padrão |
| Pneus (R$/km) | R$ 0,08 | Mercado: R$ 0,05–0,15/km |
| Manutenção (R$/km) | R$ 0,12 | Preventiva + corretiva. Média: R$ 0,10–0,20/km |
| Lubrificação/Óleo (R$/km) | R$ 0,03 | |
| Lavagem/Higienização (R$/mês) | R$ 200 | Rateado por km totais |

```
dieselPorKm    = preçoDiesel / consumo
totalVarPorKm  = diesel + pneus + manutenção + lubrificação + (lavagem ÷ kmMes)
totalVarMes    = totalVarPorKm × kmMes
```

---

## Seção 4 — Custos Operacionais

| Campo | Padrão | Descrição |
|---|---|---|
| Pedágios por dia (R$) | R$ 0 | Soma dos pedágios pagos por dia na rota |
| TDE por entrega (R$) | R$ 0 | Taxa de Dificuldade de Entrega: condomínio, escada, zona restrita |
| TRT por dia (R$) | R$ 0 | Taxa de Restrição de Trânsito: rodízio, ZMRC, janela horária |
| Entregas por dia | 10 | Qtd de entregas/notas fiscais distribuídas por dia |

```
pedagioMes  = pedagiosDia × diasMes
tdeMes      = TDE × entregasMes
trtMes      = TRT × diasMes
totalOpMes  = pedagioMes + tdeMes + trtMes
```

---

## Seção 5 — Dados da Operação

| Campo | Padrão | Descrição |
|---|---|---|
| Km por dia | 80 | Quilometragem média diária na operação |
| Dias úteis/mês | 22 | Dias de trabalho por mês |
| Km totais/mês | *calculado* | kmPorDia × diasUteismes |

---

## Seção 6 — Seguro da Carga (GRIS + Ad Valorem)

| Campo | Padrão | Descrição |
|---|---|---|
| Valor das Mercadorias/Mês (R$) | — | Soma das NF transportadas por mês |
| GRIS (%) | 0,30% | Gerenciamento de Risco — toggle on/off |
| Ad Valorem (%) | 0,20% | Seguro do valor da mercadoria — toggle on/off |

```
grisMes      = valorMercadorias × grisPercent / 100   (se ativo)
adValoremMes = valorMercadorias × adValoremPercent / 100   (se ativo)
seguroCargaMes = grisMes + adValoremMes
```

> GRIS e Ad Valorem **entram no custo total** e são repassados ao tomador.

---

## Seção 7 — Impostos & Margem

### Margem de Lucro Pretendida
| Campo | Padrão |
|---|---|
| Margem de Lucro (%) | 20% |

### Impostos sobre o Frete (todos por dentro)

| Imposto | Toggle | Padrão | Incide quando |
|---|---|---|---|
| ICMS – Transporte (%) | ✗ | 12% | Transporte interestadual/intermunicipal (verificar convênio do estado) |
| ISS – Município (%) | ✗ | 2,5% | Simples Nacional ou serviços intramunicipal |
| PIS/COFINS (%) | ✗ | 3,65% | Lucro Presumido (PIS 0,65% + COFINS 3,00%) ou 9,25% Lucro Real |

**Fórmula (todos "por dentro"):**
```
divisor    = 1 − margem − ICMS − ISS − PIS/COFINS
preçoFinal = custoTotal / divisor

lucro       = preçoFinal × margem
ICMS_valor  = preçoFinal × ICMSrate
ISS_valor   = preçoFinal × ISSrate
PisCof_valor= preçoFinal × PisCofRate
totalImpostos = ICMS_valor + ISS_valor + PisCof_valor
```

---

## Seção 8 — Cubagem & Peso Tarifado *(opcional)*

| Campo | Padrão | Descrição |
|---|---|---|
| Peso real (kg) | — | Peso físico da carga |
| Fator cubagem (kg/m³) | 300 | Padrão ANTT/mercado |
| Comprimento (m) | — | |
| Largura (m) | — | |
| Altura (m) | — | |

```
volume      = C × L × A
pesoCubado  = volume × fator
pesoEfetivo = MAX(pesoReal, pesoCubado)
```

Alerta visual quando peso cubado > peso real (cobrar pelo volume).

---

## Totais e Fluxo de Cálculo

```
totalCustoMes  = totalFixo + totalVarMes + totalOpMes + seguroCargaMes

custoPorDia    = totalCustoMes ÷ diasMes
custoPorKm     = totalCustoMes ÷ kmMes
custoPorEntrega = totalCustoMes ÷ entregasMes

divisor = 1 − margem − ICMS − ISS − PIS/COFINS
priceMes = totalCustoMes ÷ divisor
priceDia = custoPorDia ÷ divisor
priceKm  = custoPorKm ÷ divisor
priceEnt = custoPorEntrega ÷ divisor
```

---

## Resultado da Calculadora 2

### Painel Lateral (sticky)

**Composição de Custos / Mês:**
- Custos Fixos (R$)
- Custos Variáveis (R$) — com km total e R$/km
- Custos Operacionais (R$) — pedágio, TDE, TRT
- Seguro da Carga (R$) — GRIS + Ad Valorem *(se ativos)*
- **Custo Total Mensal (R$)** ← linha de destaque

**Custo Unitário (sem impostos):**
- Custo por Dia (R$)
- Custo por Km (R$)
- Custo por Entrega (R$)

**Impostos & Margem sobre o Preço Final:**
- Diesel (R$/mês, L/mês, R$/km)
- ICMS (R$) — *se ativo*
- ISS (R$) — *se ativo*
- PIS/COFINS (R$) — *se ativo*
- Total de Impostos (R$) — *se algum ativo*
- Lucro Pretendido (R$)

**Preço Sugerido** (cards grandes por modelo):

*Modelo Diária + Km:*
- Card "Diária mínima" (R$/dia)
- Card "Km mínimo" (R$/km)

*Modelo Fixo Mensal:*
- Card "Valor mensal sugerido" (R$/mês)

*Modelo Por Entrega:*
- Card "Por entrega sugerido" (R$/entrega)

---

## Análise da Proposta Fixo-Variável *(quando preenchida)*

Exibido no painel de resultado quando o usuário informa diária + km propostos:

```
recDiaria        = diáriaProposta × diasMes
recKm            = kmProposto × kmMes
receitaBruta     = recDiaria + recKm
impostosProp     = receitaBruta × (ICMS + ISS + PIS/COFINS)
receitaLíq       = receitaBruta − impostosProp
lucroProp        = receitaLíq − totalCustoMes
margemProp       = lucroProp / receitaBruta × 100

coberturaFixa    = recDiaria / totalFixo × 100
coberturaVariável = recKm / (totalVarMes + totalOpMes) × 100
```

**Indicadores:**
- Receita Bruta/mês
- Lucro líquido/mês
- Margem real (%) — verde ≥ 10%, âmbar 0–10%, vermelho < 0%
- % cobertura de custos fixos pela diária
- % cobertura de custos variáveis pelo km

**Alertas automáticos:**
- Diária proposta < 95% da diária mínima → "Risco de não cobrir custos fixos"
- Km proposto < 95% do km mínimo → "Risco de não cobrir custos variáveis"

---

## Referência ANTT (rodapé)
> Para distribuição urbana com VUC/utilitários, consulte a Res. 6.076/2026 + SUROC 4/2026 como piso mínimo. O custo por km calculado acima serve de base para negociação.

---

## Resumo da Operação (rodapé)

| Campo | Valor |
|---|---|
| Km totais/mês | kmMes |
| Entregas/mês | entregasMes |
| Consumo diesel | km/L |
| Custo/km total | R$/km |
| Custo/entrega | R$/entrega |

---

---

# ARQUITETURA TÉCNICA

## Stack
- **Frontend:** React + Vite + TypeScript + TailwindCSS
- **Backend:** NestJS 11 + Drizzle ORM + PostgreSQL (Replit)
- **Roteamento:** Valhalla (valhalla1.openstreetmap.de) + fallback haversine × 1,28
- **Pedágios:** Overpass API (dados OSM reais)
- **Mapa:** Leaflet + OpenStreetMap

## Cálculo de Pedágios
```
pedágio = tarifaBase × multiplicadorEixos × km
```
Multiplicadores por eixo (ANTT):
- 2 eixos: 1,0× | 3 eixos: 1,5× | 4 eixos: 2,0×
- 5 eixos: 2,5× | 6 eixos: 3,0× | 7 eixos: 3,5× | 9 eixos: 4,5×

## Proposta Comercial
Dados armazenados em `localStorage` com chave `freteras_proposta`, abertos em nova aba `/proposta`.

## Histórico de Cálculos
- Salvo via API autenticada (JWT)
- Endpoint: `POST /api/freight-calculator/history`
- Snapshot completo (inputs + resultado) salvo no banco de dados
