import { NOME_MODALIDADE, type Modalidade } from '@/data/simulador'

export const COR: Record<Modalidade, string> = { azul: 'var(--azul)', verde: 'var(--verde)', optante: 'var(--optante)' }

/** Cor identifica a modalidade; o texto fica sempre na cor de tinta. */
export function ModalidadeTag({ m, className }: { m: Modalidade; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-medium ${className ?? ''}`}>
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: COR[m] }} />
      {NOME_MODALIDADE[m]}
    </span>
  )
}

/** Avisos e premissas devolvidos pela API (notas do motor, planejamento, modalidades não avaliadas). */
export function Avisos({ itens }: { itens?: string[] }) {
  if (!itens || itens.length === 0) return null
  return (
    <div role="status" className="rounded-lg border border-line bg-surface p-4 text-sm">
      <p className="eyebrow">Avisos do cálculo</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-ink-2">
        {itens.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </div>
  )
}
