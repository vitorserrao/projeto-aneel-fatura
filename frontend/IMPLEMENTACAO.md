# Como levar este protótipo para o frontend do Projeto ANEEL

Este pacote é o **protótipo de interface** do Simulador ACR × ACL (React 18 + Vite + TypeScript + Tailwind 3 + Recharts).
A interface está pronta; **todo cálculo dele é falso** e mora em um único arquivo: `src/data/simulador.ts`.
A tarefa é manter as telas e trocar esse arquivo por chamadas à API FastAPI do projeto.

Leia antes: `DESIGN.md` (identidade visual) e, no repositório do projeto, `docs/premissas.md`, `docs/regras.md`, `docs/entradas.md`, `docs/epi.md`.

## Rodar o protótipo
```
npm install
npm run dev
```
Para gerar o arquivo único usado na pré-visualização publicada: `SINGLE=1 npx vite build` (saída em `dist-single/`).

## Estrutura
| Caminho | O que é | Levar? |
|---|---|---|
| `src/index.css`, `tailwind.config.js`, `postcss.config.js` | Tokens e utilitários da identidade "Clareza" | Sim |
| `src/fontes.ts` | Barlow via @fontsource | Sim |
| `src/components/ui/*` | Botão, card, input, select, switch, seletor segmentado | Sim |
| `src/components/id.tsx` | Etiqueta, Régua, LinhaGuia, Amostra, CabecalhoSecao | Sim |
| `src/components/Logo.tsx` | Marca "Ponto de indiferença" (SVG) | Sim |
| `src/components/GuiaIdentidade.tsx` | Página da identidade (link no rodapé) | Opcional |
| `src/lib/format.ts` | Formatação pt-BR; ausente = "—" | Sim |
| `src/screens/Entrada.tsx` | Etapa 1 — dados da fatura | Sim |
| `src/screens/Fatura.tsx` | Etapa 2 — fatura recalculada + perfil de consumo + contrato de demanda | Sim |
| `src/screens/Comparativo.tsx` | Etapa 3 — parecer, cards, TUSD×TE, diferença mensal, equilíbrio, custo mensal, EPI | Sim |
| `src/screens/Analises.tsx` | Gráficos de análise (Recharts) | Sim |
| `src/App.tsx` | Cabeçalho, etapas, tema, painel de paletas | Sim (o painel é opcional) |
| `src/paletas.css`, `src/data/paletas.ts` | Paletas de teste | Opcional |
| `src/data/simulador.ts` | **MOCK** — tipos + cálculo falso + exemplo | Substituir |

## Passo a passo
1. **Visual primeiro, ainda com o mock.** Copie estilos, componentes e telas para o frontend do projeto e confira que roda no Vite de lá.
2. **Cliente da API.** Crie `src/api/` com tipos espelhando os schemas Pydantic e funções que devolvem os **mesmos tipos** que o mock (`Entrada`, `Fatura`, `Resultado`, `Analise`). Assim as telas não mudam. Troque `simular()` por essas chamadas.
3. **Validar** com a fatura Copel A4 Verde 03/2023 (deve fechar em R$ 9.851,96 contra R$ 9.854,93 da conta).
4. Ligar comparativo e EPI.
5. Mover para o `core/` o que hoje é calculado no navegador (ver abaixo) e só então ligar as análises.
6. Testes: vitest para componentes (Régua, formatação "—", validação de obrigatórios); pytest para tudo que for para o `core/`.

## De onde vem cada dado
| Na tela | Fonte no backend |
|---|---|
| Fatura item a item, tributos, total | `POST /api/calculo/comparar` (modalidade atual) |
| Cards Azul / Verde / Optante, ranking, demanda sugerida, parecer | `POST /api/calculo/comparar` |
| Custo mensal, diferença mês a mês, curva custo × demanda contratada | `POST /api/planejamento/comparar` |
| EPI do período e EPI mês a mês | `POST /api/epi/calcular` (um mês por barra, calculado isoladamente) |
| Lista de distribuidoras | `TarifaRepository.listar_distribuidoras` (novo endpoint simples) |
| Bandeira vigente e adicional (R$/kWh) | tabela `bandeira_tarifaria` (novo endpoint) |
| Horas de ponta do mês | `core/calendario` (novo endpoint) |
| Ponto de equilíbrio Verde × Azul | **nova função pura no `core/`** (hoje o protótipo calcula no navegador) |
| Composição TUSD demanda / TUSD consumo / TE / bandeira / reativo / tributos | itens da fatura devolvidos pela API |
| Participação da ponta, fator de carga, demanda medida × contratada | podem ficar no front: derivam só da entrada |

Regra de arquitetura: **nenhuma regra tarifária no front**. Horas de ponta, bandeira, equilíbrio e composição vêm prontos da API.

## Divergências do protótipo a corrigir na implementação
1. **Tipo de ICMS** — já alinhado a D1: `fora` (padrão) = tarifa ÷ [(1−PIS−COFINS)×(1−ICMS)]; `dentro` = aditiva. Conferir que o front envia o mesmo valor do parâmetro `tipo_icms`.
2. **Ponto de equilíbrio com demanda única (nível 2)** — o protótipo usa a demanda de ponta do mês. Quando só existir demanda única, mostrar a faixa Azul mínima × máxima e o Dp de equilíbrio por bisseção; nunca decidir pelo meio da faixa; nunca copiar a demanda da Verde para a ponta da Azul.
3. **Demanda isenta de ICMS (Súmula 391)** — na Azul é por posto; o campo precisa ser por posto quando a modalidade for Azul.
4. **Histórico** — `docs/entradas.md` aceita linha com demanda única (`MM/AAAA; demanda; eP; eFP`). A tabela do protótipo só tem Dp/Dfp: falta um seletor "demanda única / por posto". >12 meses usa os 12 mais recentes.
5. **EPI** — a fórmula do mock é ilustrativa. Usar `core/epi.py` (somar numeradores e denominadores no período, nunca média de PIs; k = 3%; horizonte 60 meses; PI ≤ 0 gera aviso).
6. **Obrigatórios** — exibir a lista do que falta devolvida pela API, não só "preencha os campos com *".
7. **Contrato de demanda no histórico** — o protótipo assume o contrato atual em todos os meses. Se o contrato mudou, ociosidade e ultrapassagens antigas ficam erradas (considerar campo opcional por mês).
8. **Tributos e reativo nos meses do histórico** — assumidos iguais ao mês de referência / reativo zero. Registrar como premissa.
9. **Reativo do Optante B** — o protótipo esconde UFER/DMCR no Optante; pela D3 (em aberto) só cobra se o usuário informar. Decidir com o orientador.
10. **Bandeira manual** — o usuário escolhe a bandeira; o valor do adicional vem de `ADIC_BANDEIRA` (fictício). Origem definitiva a decidir: valor fixo em `config.py` ou tabela `bandeira_tarifaria`.
11. **Ultrapassagem** — o mock já segue a regra do projeto (gatilho > contratada × 1,05; base = excedente total; 2× a tarifa). Manter igual no backend.

## Campos do formulário (Etapa 1)
1. Sua unidade consumidora: distribuidora*, grupo* (A/B), subgrupo*, data de referência*, modalidade faturada* (Horária Verde / Horária Azul / Optante B), demanda contratada (única ou P e FP).
2. Medições do mês: consumo P/FP* (kWh), demanda medida P/FP (kW), UFER P/FP (kvarh), DMCR P/FP (kvar).
3. Tarifas e tributos: bandeira (Automática / Manual com escolha da bandeira), aplicar tributos, PIS/PASEP*, COFINS*, ICMS* (%), tipo de ICMS (por fora / por dentro), tributar reativo excedente, CIP, multas e juros, outros (negativo = crédito), demanda contratada e não utilizada sem ICMS (+ demanda isenta).
4. Histórico de consumo (opcional): por mês, consumo P/FP e demanda P/FP.
Etapa 3: EPI simplificado/avançado (OPEX, CAPEX, encargos).
