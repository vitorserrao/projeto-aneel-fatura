// Formatação pt-BR — ver DESIGN.md. Dado ausente é sempre "—", nunca 0.
const AUSENTE = '—'
const nf = (min: number, max = min) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max })

const ok = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export const brl = (v?: number | null) => (ok(v) ? `R$ ${nf(2).format(v)}` : AUSENTE)
export const kwh = (v?: number | null) => (ok(v) ? `${nf(0).format(v)} kWh` : AUSENTE)
export const kw = (v?: number | null) => (ok(v) ? `${nf(0).format(v)} kW` : AUSENTE)
export const tarifaKwh = (v?: number | null) => (ok(v) ? nf(5).format(v) : AUSENTE)
export const tarifaKw = (v?: number | null) => (ok(v) ? nf(2).format(v) : AUSENTE)
export const mwh = (v?: number | null) => (ok(v) ? `R$ ${nf(2).format(v)}/MWh` : AUSENTE)
export const pct = (v?: number | null) => (ok(v) ? `${nf(2).format(v)}%` : AUSENTE)
export const int = (v?: number | null) => (ok(v) ? nf(0).format(v) : AUSENTE)

/** Converte texto digitado (aceita vírgula) em número. Vazio → null (ausente), nunca 0. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/\./g, '').replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** Só o mês (o ano muda a cada simulação): "mar". */
export const mesLabel = (ym: string) => {
  const [, m] = ym.split('-').map(Number)
  return MESES[m - 1]
}
/** Mês e ano, para a data de referência: "mar/23". */
export const mesAno = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return `${MESES[m - 1]}/${String(y).slice(2)}`
}
