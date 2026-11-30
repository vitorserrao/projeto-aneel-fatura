# Premissas e questões a validar

> **Regra:** nunca inventar regras tarifárias, valores, fórmulas ou critérios
> regulatórios. Quando uma regra da ANEEL não estiver claramente definida nos
> dados/documentos fornecidos, registrar a dúvida aqui como premissa/questão a
> validar — **não assumir uma solução.**

## Pendências abertas (NENHUMA implementada ainda)

Nenhuma premissa formal foi fechada nesta etapa. As questões abaixo precisam ser
resolvidas com base em dados/documentos antes de qualquer implementação.

### P1 — Tratamento TE/TUSD
- Qual a regra exata de "tratamento/estruturação" dos componentes TE e TUSD
  (componentização, reajuste, tributação)? A ser definida a partir do dataset e
  documentos.

### P2 — EPI simplificado ✅ resolvido (ver docs/epi.md)
- Fórmula fechada implementada em `core.epi.calcular_pi` / `calcular_pi_meses`
  (adaptada de Lemos, 2025): energia TE ponta/fora ponta + bandeira, tributos
  multiplicativos, perdas `k`, OPEX/CAPEX do ACL com horizonte de amortização.

### P3 — Demanda tarifável
- Regra de faturamento de demanda por modalidade (única vs ponta/fora de ponta).

### P4 — Cobertura de modalidades e classes
- Quais subgrupos, modalidades (azul, verde, branca, convencional) e classes o
  motor cobre no MVP? Em que condições a "convencional" é aplicável?

### P5 — Dataset ANEEL
- Versão(ões) do dataset "Tarifas de Aplicação" suportadas e estrutura oficial
  (varia entre anos). Confirmar campos e mapeamento de valores.

### P6 — Vigência e precedência
- Regra de tratamento de resoluções sobrepostas, reajustes retroativos e
  precedência temporal no motor.

### P7 — Precisão e arredondamento
- Regra de precisão monetária e arredondamento a adotar para garantir
  comparabilidade com a ferramenta Excel.

## Premissas técnicas (estruturais, não tarifárias)

- Python 3.14+ como ambiente base.
- O `core/` é determinístico e independente de infraestrutura.
- A comparação com o Excel (`Recriar Faturas.xlsm`) é um experimento de
  validação, não uma dependência do sistema.

## Premissas adotadas no Sprint 1 (não regulatórias, reversíveis)

> São decisões de **estrutura do código**, não regras regulatórias da ANEEL.
> Todas podem ser revisadas quando as pendências P1–P7 forem validadas.

### A1 — Aplicação linear das parcelas
O motor calcula cada parcela como `custo = quantidade × valor unitário`, com a
quantidade derivada da `grandeza` (ENERGIA/DEMANDA) e do `posto` (PONTA/FORA
PONTA). `MWh` usa fator 0,001 sobre kWh. **Isto não captura** nenhuma regra de
componentização, tributos ou bandeiras — que permanecem pendentes (P1/P3).

### A2 — Vocabulário normalizado do contrato
O core usa identificadores fixos: postos `PONTA`/`FORA PONTA`, grandezas
`ENERGIA`/`DEMANDA`, componentes `TE`/`TUSD`, unidades `R$/MWh`, `R$/kWh`,
`R$/kW`. O mapeamento dos códigos oficiais do dataset para esses valores é
responsabilidade da ingestão (Sprint 2; pendência P5).

### A3 — Vigência aberta
`inicio_vigencia=None` significa "sem limite inferior" e `fim_vigencia=None`
significa "sem limite superior". Intervalos são inclusivos.

### A4 — Sem arredondamento no core
O core devolve ponto flutuante determinístico sem política de arredondamento.
A política monetária para comparabilidade com o Excel é P7 (pendente) e será
aplicada nas bordas (Sprint 3) ou adicionada quando validada.

### A5 — Precedência recusada em vez de assumida
Quando mais de uma tarifa atende aos critérios, o core lança
`AmbiguidadeTarifaria` em vez de escolher por suposição. A regra de
precedência real é P6 (pendente).

### A6 — Reativos excedentes (art. 304) por agregado mensal por posto
Implementação de 17/09/2026. A fórmula oficial exige medições horárias
(`fT` por intervalo `T` de 1 hora e `max_T`), que o perfil atual não possui.
O motor usa **aproximação por agregado mensal**:
- `fp = EA / √(EA² + ER²)` com os totais do ciclo por posto/natureza;
- energia: `EEAM(p) × (0,92/fp − 1) × VRERE` (MWh);
- demanda: `[D_medida × 0,92/fp − DAF] × VRDRE` (kW).
A janela capacitiva (0h–6h) é alocada proporcionalmente às horas do fora
ponta (6h/21h) e é sempre fora ponta. Os campos `reativo_*_ponta/fora_ponta`
representam a parcela **indutiva**; `reativo_*_capacitiva_*` a **capacitiva**.
É uma aproximação documentada — não substitui a fórmula horária oficial se
vierem a existir dados de memória de massa.

**Modo `reativos_direto` (faturas antigas, 18/09/2026):** para replicar o
Simulador/XLSM e o artigo XX ERIAC 2025, os mesmos campos podem ser tratados
como **excedente pronto** (kVArh/kVAr) e cobrados com tarifas diretas
(R$/kVArh e R$/kVAr) informadas por quem chama — sem passar pelo art. 304.

**Tributação da ultrapassagem (18/09/2026):** validado contra o artigo XX
ERIAC 2025 (CPFL Piratininga A4 2018) — `aplicar_tributos=True` tributa as
linhas TARIFA **e ULTRAPASSAGEM** (as demais linhas permanecem sem tributos).

## Decisões das faturas reais (18/09/2026)

- Referência de validação passa a ser **faturas reais** (não a planilha do
  projeto anterior, que pode conter erros). A planilha/artigo ficam como
  comparação secundária documental.
- `demanda_isenta_icms` e `tributar_reativos` adicionados ao motor e à API,
  conforme evidenciado nas faturas Copel/CEMIG/Equatorial.
- Tolerância de aceite: **≤ R$ 0,05 por linha e ≤ R$ 1,00 no total**.

## Decisões da fase do artigo ERIAC (04/11/2026)

### D1 — Padrão de tributação multiplicativo
`tipo_icms="fora"` (`tarifa / ((1 − PIS − COFINS) × (1 − ICMS))`) passa a ser o
padrão do motor, do `CalculoService` e da API: é a forma que reproduz as faturas
reais da Copel, CEMIG e Equatorial. A forma aditiva (`"dentro"`) continua
disponível por parâmetro.

### D2 — Entradas são as grandezas FATURADAS (perdas de transformação)
Quando a medição fica no secundário do transformador do consumidor, a
distribuidora acrescenta um percentual de perdas às grandezas medidas
(REN 1.000/2021, art. 305; 2,5% nas faturas Copel 04/2023 e Equatorial
Tucuruí Núcleo 12/2024 — ex.: 2.600 kWh medidos × 1,025 = 2.665 kWh faturados).
O acréscimo não aparece como linha da fatura: já vem embutido na coluna
"Faturado" e no "Histórico de Consumo". **Premissa:** o sistema recebe as
grandezas faturadas (energia, demanda e reativo), que já incluem as perdas.
Um campo "medição no secundário (+%)" só será necessário se o sistema passar a
ler dados direto do medidor (trabalho futuro).

### D3 — Reativo excedente no Optante B (divergência em aberto)
O art. 302 fixa o fator de potência de referência (0,92) para o Grupo A e o
art. 303 diz que o Grupo B não paga reativo excedente. O Optante B (art. 292)
continua sendo unidade do Grupo A atendida em média tensão, apenas **faturada**
com tarifa do Grupo B. A fatura real da Equatorial (Tucuruí Núcleo, 12/2024,
classificação "B-Optante") cobra reativo excedente (164 kvarh × 0,290980 R$/kvarh).
Não foi encontrada regra explícita para o caso.

```
Fatura real (Equatorial): cobra reativo excedente do B-Optante
Fonte oficial (arts. 302–303): FP de referência para o Grupo A; Grupo B isento
Diferença: enquadramento técnico (A) × faturamento (B)
Impacto: R$ 62,43 na fatura de 12/2024
```

**Decisão provisória:** o motor cobra o reativo do Optante B **somente quando o
usuário informa** o excedente (comportamento atual, sem regra automática).
Pergunta registrada para o orientador.

### D4 — Escopo do custo anual no planejamento
O custo anual do planejamento (`/api/planejamento/comparar`,
`scripts/resultados_artigo.py`) é o **custo técnico**: energia (TE+TUSD),
demanda (normal, isenta de ICMS e ultrapassagem), bandeira e tributos. Ficam
fora CIP/COSIP, reativo excedente, multas, juros e retenções federais. O
**ganho** (atual × otimizado, Verde × Azul) não muda, porque esses itens são
iguais nos dois cenários; o **total** fica abaixo da soma das faturas.

### D5 — PIS/COFINS constantes no horizonte
O planejamento usa as alíquotas de PIS/COFINS do mês de referência para os 12
meses (ex.: CEMIG dez/2023: 0,78% e 3,61%; Copel abr/2023: 0,95% e 4,38%). Nas
faturas reais elas variam mês a mês; o efeito no ganho é de segunda ordem.

### D6 — "Contrato atual" da Azul para cliente Verde é hipotético
Para um cliente hoje na Verde, o cenário "Azul com contrato atual" usa a
demanda contratada da Verde nos dois postos (ex.: 400/400 kW). É uma
referência de comparação, não um contrato existente; a comparação que importa
é entre os cenários com demanda otimizada.

### D7 — Conferência obrigatória antes de publicar resultados
Todo número que vai para o artigo é conferido contra a fatura real: o cenário
"contrato atual" do último mês tem de reproduzir a soma técnica da fatura
(sem CIP/reativo) e a DC ótima tem de ser coerente com a demanda medida
(nunca o mínimo de 30 kW quando a unidade mede centenas de kW).

### D8 — Tarifa Branca para o Optante B ("Optante B Branca", 20/11/2026)

- **Decisão:** a unidade do Grupo A enquadrada no art. 292 pode ser faturada pela Tarifa
  Convencional ("Optante B") ou pela Branca ("Optante B Branca"). A Branca busca a tarifa
  do subgrupo B derivado da atividade (mesma regra do Optante B), em três postos
  (ponta, intermediário, fora ponta), sem demanda nem ultrapassagem.
- **Entrada do intermediário:** na fatura do Grupo A o fora ponta INCLUI o intermediário
  (convenção do artigo XX ERIAC 2025: "fora ponta + intermediário" e, à parte, "exclusivamente
  no período intermediário"). Logo `consumo_intermediario_kwh` é um subconjunto de
  `consumo_fora_ponta_kwh`; na Branca: fora ponta = fora ponta − intermediário.
- **Dado ausente não vira zero:** sem o consumo intermediário informado, a Branca não é
  avaliada (entra em `indisponiveis` com o motivo). Também é vedada a pré-pagamento
  (baixa renda e iluminação pública, igualmente vedadas, não são modeladas).
- **Elegibilidade:** exige o enquadramento do art. 292 (mesmo critério do Optante B).
- **Pendente:** planejamento anual, EPI e front ainda não exibem a Branca; fonte a conferir
  no texto consolidado da REN 1.000/2021 (a nota da base só cita a vedação a baixa renda,
  iluminação pública e pré-pagamento).

## O que o Sprint 1 NÃO implementa (permanece pendente)

- ~~Fórmula do EPI (P2)~~ — ✅ implementada em `core/epi.py` (ver docs/epi.md).
- Regra de elegibilidade de modalidades (P4).
- Tratamento/estruturação de TE e TUSD (P1).
- Regra de faturamento de demanda (P3).
- Mapeamento do dataset real (P5).
- Precedência entre resoluções sobrepostas (P6).
- Arredondamento monetário (P7).
