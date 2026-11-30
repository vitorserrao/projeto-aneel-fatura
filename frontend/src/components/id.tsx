/*
  Elementos da identidade "Fatura anotada".
  Toda a interface usa só estes recursos visuais, sempre do mesmo jeito:
  - Etiqueta: aba preta em caixa alta para estados (VIGENTE, MENOR CUSTO, ATUAL).
  - Marca-texto (classe .marca): o amarelo só aparece sobre o número ou a palavra que responde a pergunta.
  - Régua: faixa segmentada com marcador ▼ para mostrar onde um valor cai numa escala.
  - Linha-guia: rótulo ······ valor, como numa fatura impressa.
  - Amostra: quadradinho de cor para identificar modalidade, posto ou bandeira.
*/
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Etiqueta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full bg-hl px-2.5 py-0.5 text-[11px] font-medium leading-4 text-ink', className)}>{children}</span>
}

export function Amostra({ cor, className }: { cor: string; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ background: cor }} />
}

export function LinhaGuia({ rotulo, valor, className, valorClass }: { rotulo: ReactNode; valor: ReactNode; className?: string; valorClass?: string }) {
  return (
    <div className={cn('flex items-baseline gap-2 text-[13px]', className)}>
      <dt className="shrink-0 text-ink-2">{rotulo}</dt>
      <span aria-hidden className="guia" />
      <dd className={cn('num shrink-0 text-right', valorClass)}>{valor}</dd>
    </div>
  )
}

export interface Segmento { rotulo: string; cor: string; peso?: number; ativo?: boolean }

/** Escala segmentada. Segmentos inativos ficam finos e apagados; o marcador ▼ aponta uma posição (0 a 1). */
export function Regua({ segmentos, marcador, rotuloAcessivel }: { segmentos: Segmento[]; marcador?: { pos: number; rotulo: string }; rotuloAcessivel: string }) {
  const total = segmentos.reduce((s, x) => s + (x.peso ?? 1), 0)
  return (
    <div role="img" aria-label={rotuloAcessivel} className="relative pt-5">
      {marcador && (
        <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold leading-none" style={{ left: `${marcador.pos * 100}%` }}>
          {marcador.rotulo}
        </span>
      )}
      <div className="flex items-end gap-[3px]">
        {segmentos.map((s) => (
          <div key={s.rotulo} className="flex min-w-0 flex-col" style={{ flex: `${(s.peso ?? 1) / total} 1 0` }}>
            <span className={cn('block w-full rounded-full', s.ativo === false ? 'h-1.5 opacity-25' : 'h-2.5')} style={{ background: s.cor }} />
            <span className={cn('mt-1.5 truncate text-[11px]', s.ativo === false ? 'text-ink-3' : 'font-semibold text-ink')}>{s.rotulo}</span>
          </div>
        ))}
      </div>
      {marcador && <span aria-hidden className="pointer-events-none absolute top-[13px] size-4 -translate-x-1/2 rounded-full border-[3px] border-surface bg-ink shadow" style={{ left: `${marcador.pos * 100}%` }} />}
    </div>
  )
}

/** Cabeçalho de seção: número em mono, título e fio. */
export function CabecalhoSecao({ n, titulo, desc, onde, status }: { n?: number; titulo: string; desc?: ReactNode; onde?: string; status?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      {n != null && <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-tint-energia text-[12px] font-semibold text-brand-eyebrow">{n}</span>}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold leading-tight text-ink">{titulo}</h2>
          {status}
        </div>
        {desc && <p className="max-w-2xl text-[13px] leading-relaxed text-ink-2">{desc}</p>}
        {onde && (
          <p className="flex items-start gap-1.5 text-[12px] text-ink-3">
            <svg aria-hidden viewBox="0 0 16 16" className="mt-[1px] size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 1.5h5.5L12.5 4.5v10h-8.5z" /><path d="M9.5 1.5v3h3M6.5 8h4M6.5 10.5h4" /></svg>
            <span><span className="font-medium text-ink-2">Na fatura:</span> {onde}</span>
          </p>
        )}
      </div>
    </div>
  )
}
