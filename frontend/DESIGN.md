# Identidade visual — "Clareza"

Tarifa de energia já é um assunto pesado; a interface faz o contrário: leve, calma e clara.
A página **Identidade visual** (link no rodapé do app, `src/components/GuiaIdentidade.tsx`) mostra tudo isto ao vivo.

## Princípios
1. **Respiro** — bastante espaço entre e dentro dos blocos; uma coisa de cada vez.
2. **Suave, não pesado** — fundo cinza bem claro, cards brancos com sombra difusa (`.sombra`), cantos arredondados. Sem bordas pretas grossas nem sombras duras.
3. **Uma resposta em destaque** — o âmbar claro (`.marca`) fica atrás do número que responde a pergunta (economia, total, EPI, bandeira vigente). O âmbar forte é para botão principal, etapa atual, opção selecionada e o card de menor custo.
4. **Cor que identifica** — Azul, Verde, Optante; ponta e fora ponta; bandeiras: cor fixa, num ponto redondo ao lado do nome. O texto fica sempre na cor de texto.

## Tokens (em `src/index.css`, claro e escuro)
| Token | Claro | Uso |
|---|---|---|
| `--paper` | #f3f4f7 | fundo da página |
| `--surface` | #ffffff | cards |
| `--ink` / `--ink-2` / `--ink-3` | #24262d / #5a5f6b / #8b909b | texto |
| `--line` / `--line-strong` | #e6e8ee / #d6dae1 | divisões, bordas |
| `--energia` / `--step` | #f5b52a / #ec9f12 | botão principal / etapa atual, seleção |
| `--hl` / `--tint-energia` | #ffdc7a / #fff0c7 | destaque da resposta / fundos de resultado |
| `--azul` `--verde` `--optante` | #2a78d6 #1baf7a #eb6834 | modalidades (paleta validada para daltonismo) |
| `--ponta` `--fponta` `--demanda` | #c2410c #eda100 #6250d6 | postos e demanda |
| `--good` `--bad` | #0f7a4f #b42318 | economia / custo a mais (sempre com sinal ou ícone) |

Raios: `--r` 10px, `--r-lg` 14px, `--r-xl` 18px. Fonte: **Barlow** (`@fontsource/barlow` 400/500/600), algarismos tabulares (`.num`).

`src/paletas.css` + `src/data/paletas.ts` + o painel "Paletas" em `App.tsx` são só para teste de cor. Podem ser removidos quando a paleta for fixada.

## Elementos (`src/components/id.tsx`)
- **Etiqueta** — pílula âmbar claro para estados (Vigente, Menor custo).
- **Régua** — escala segmentada com marcador redondo (bandeira, EPI).
- **LinhaGuia** — rótulo … valor.
- **Amostra** — ponto de cor de identificação.
- **CabecalhoSecao** — número em círculo, título, selo de status, descrição e linha "Na fatura:".

## Números
- `R$ 12.345,67`; kWh e kW sem casas; tarifa R$/kWh 5 casas, R$/kW 2 casas; EPI R$/MWh 2 casas; % 2 casas.
- **Dado ausente = "—", nunca 0.** Mês sem leitura não entra em soma nem média e não liga linha de gráfico.

## Não fazer
Bordas pretas grossas e sombras duras · fundos amarelos fortes em áreas grandes · cards inteiros tingidos com a cor da modalidade · texto pequeno ou cinza claro demais · mais de um destaque âmbar por bloco · ícones decorativos sem função.
