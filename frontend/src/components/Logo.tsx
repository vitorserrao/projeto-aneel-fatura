import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/*
  Conceitos de marca do Simulador ACR × ACL.
  Todos são desenhados em grade de 48 × 48, traço reto (terminais quadrados, como em diagrama
  de engenharia) e só duas cores: a tinta da página e o acento da paleta. Assim se adaptam a
  qualquer paleta e ao tema escuro.
*/

const INK = 'var(--logo-ink, var(--brand-ink))'
const ACC = 'var(--logo-acc, var(--step))'
const BG = 'var(--logo-bg, var(--brand))'

export type LogoId = 'indiferenca' | 'posto' | 'fatura' | 'cruzamento' | 'escada'

export const LOGOS: { id: LogoId; nome: string; ideia: string }[] = [
  {
    id: 'indiferenca',
    nome: 'Ponto de indiferença',
    ideia: 'Uma reta fixa (o preço regulado do ACR) cruzada por uma reta que varia (o preço do mercado livre). O círculo marca o ponto onde as duas se igualam: o EPI, coração do sistema. Abaixo dele vale migrar; acima, não.',
  },
  {
    id: 'posto',
    nome: 'Posto tarifário',
    ideia: 'Um mostrador de 24 horas com o trecho de ponta (18h às 21h) destacado e o ponteiro apontando para ele. Fala de tarifa horária, demanda e perfil de consumo, que é o que diferencia Azul, Verde e Grupo B.',
  },
  {
    id: 'fatura',
    nome: 'Fatura comparada',
    ideia: 'A fatura de energia com a dobra no canto e, dentro, duas barras: o custo atual e o custo na melhor opção. Diz direto o que a ferramenta faz: lê a fatura e mostra quanto dá para economizar.',
  },
  {
    id: 'cruzamento',
    nome: 'Sinal de ×',
    ideia: 'O "×" do nome ACR × ACL vira o símbolo: um traço é o mercado regulado, o outro o mercado livre, e o losango no centro é a decisão. Funciona sozinho como ícone de aplicativo.',
  },
  {
    id: 'escada',
    nome: 'Degraus de tarifa',
    ideia: 'Uma linha em degraus, como os patamares de tarifa e de bandeira, que desce até um ponto de destaque: o menor custo encontrado. Lembra um gráfico de engenharia e sugere economia sem usar raio, tomada ou folha.',
  },
]

export function LogoMarca({ id, size = 32, className }: { id: LogoId; size?: number; className?: string }) {
  const sw = 4
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={cn('shrink-0', className)} role="img" aria-label={`Marca ${LOGOS.find((l) => l.id === id)?.nome}`}
      fill="none" strokeLinecap="square" strokeLinejoin="miter">
      {id === 'indiferenca' && (
        <>
          <path d="M6 6 V42 H42" stroke={INK} strokeWidth={2.5} />
          <path d="M12 24 H44" stroke={INK} strokeWidth={sw} />
          <path d="M12 39 L42 9" stroke={ACC} strokeWidth={sw + 1} />
          <circle cx="27" cy="24" r="5.5" fill={BG} stroke={INK} strokeWidth={3} />
        </>
      )}
      {id === 'posto' && (
        <>
          <circle cx="24" cy="24" r="17" stroke={INK} strokeWidth={sw} />
          <path d="M7 24 A17 17 0 0 1 11.98 11.98" stroke={ACC} strokeWidth={9} strokeLinecap="butt" />
          <path d="M24 24 L14.3 20" stroke={INK} strokeWidth={3.5} />
          <circle cx="24" cy="24" r="3.5" fill={INK} />
        </>
      )}
      {id === 'fatura' && (
        <>
          <path d="M11 5 H30 L38 13 V43 H11 Z" stroke={INK} strokeWidth={3} />
          <path d="M30 5 V13 H38" stroke={INK} strokeWidth={3} />
          <path d="M16.5 12 H24" stroke={INK} strokeWidth={2.5} />
          <rect x="16" y="20" width="7" height="17" fill={INK} />
          <rect x="26" y="28" width="7" height="9" fill={ACC} />
        </>
      )}
      {id === 'cruzamento' && (
        <>
          <path d="M9 9 L39 39" stroke={INK} strokeWidth={7} />
          <path d="M39 9 L9 39" stroke={ACC} strokeWidth={7} />
          <rect x="18.5" y="18.5" width="11" height="11" transform="rotate(45 24 24)" fill={BG} stroke={INK} strokeWidth={3} />
        </>
      )}
      {id === 'escada' && (
        <>
          <path d="M5 9 H15 V19 H25 V29 H33" stroke={INK} strokeWidth={sw} />
          <path d="M5 42 H43" stroke={INK} strokeWidth={2.5} />
          <circle cx="38.5" cy="29" r="6.5" fill={ACC} />
        </>
      )}
    </svg>
  )
}

/** Marca + nome. */
export function LogoCompleta({ id, size = 34, sub = true }: { id: LogoId; size?: number; sub?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMarca id={id} size={size} />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-semibold tracking-tight" style={{ color: INK }}>
          ACR<span className="mx-[2px]" style={{ color: 'var(--logo-x, var(--brand-eyebrow))' }}>×</span>ACL
        </span>
        {sub && <span className="mt-1 text-[11px] font-medium uppercase tracking-[0.14em]" style={{ color: 'var(--brand-ink-2)' }}>Simulador tarifário · GESE</span>}
      </span>
    </span>
  )
}

export function ApresentacaoLogos({ atual, onEscolher, onFechar }: { atual: LogoId; onEscolher: (id: LogoId) => void; onFechar: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Apresentação das marcas" className="fixed inset-0 z-40 overflow-y-auto bg-paper">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Identidade · proposta</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Marca do Simulador ACR × ACL</h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-2">
              Cinco conceitos. Todos evitam os clichês de energia (raio, tomada, lâmpada, folha) e partem do que a ferramenta faz:
              comparar o mercado regulado com o livre a partir da fatura. Traço reto, duas cores, legível a partir de 16 px.
            </p>
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar apresentação" className="grid size-10 shrink-0 place-items-center rounded border border-line-strong bg-surface hover:bg-sunken"><X className="size-5" /></button>
        </div>

        <ol className="flex flex-col gap-6">
          {LOGOS.map((l, i) => (
            <li key={l.id}>
              <article className={cn('grid overflow-hidden rounded-xl border bg-surface lg:grid-cols-[1.1fr_1fr]', atual === l.id ? 'border-ink shadow-[0_0_0_1px_var(--ink)]' : 'border-line')}>
                <div className="grid grid-cols-2">
                  {/* sobre a cor da página */}
                  <div className="grid place-items-center border-b border-r border-line p-8" style={{ ['--logo-ink' as string]: 'var(--ink)', ['--logo-bg' as string]: 'var(--surface)' }}>
                    <LogoMarca id={l.id} size={132} />
                  </div>
                  {/* invertida */}
                  <div className="grid place-items-center border-b border-line p-8" style={{ background: '#1b1a16', ['--logo-ink' as string]: '#f6f3ea', ['--logo-bg' as string]: '#1b1a16', ['--logo-acc' as string]: '#ffc61a' }}>
                    <LogoMarca id={l.id} size={132} />
                  </div>
                  {/* assinatura */}
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-4 p-5" style={{ ['--logo-ink' as string]: 'var(--ink)', ['--logo-bg' as string]: 'var(--surface)', ['--brand-ink-2' as string]: 'var(--ink-3)' }}>
                    <LogoCompleta id={l.id} size={40} />
                    <div className="flex items-end gap-3" aria-label="Tamanhos pequenos">
                      {[16, 24, 32].map((s) => (
                        <span key={s} className="flex flex-col items-center gap-1">
                          <LogoMarca id={l.id} size={s} />
                          <span className="num text-[10px] text-ink-3">{s}px</span>
                        </span>
                      ))}
                      <span className="flex flex-col items-center gap-1">
                        <span className="grid size-10 place-items-center rounded-[10px]" style={{ background: 'var(--step)', ['--logo-ink' as string]: 'var(--step-ink)', ['--logo-acc' as string]: 'var(--step-ink)', ['--logo-bg' as string]: 'var(--step)' }}>
                          <LogoMarca id={l.id} size={26} />
                        </span>
                        <span className="text-[10px] text-ink-3">ícone</span>
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-3 p-6">
                  <p className="num text-[12px] text-ink-3">Conceito {String(i + 1).padStart(2, '0')}</p>
                  <h2 className="text-xl font-semibold">{l.nome}</h2>
                  <p className="text-sm leading-relaxed text-ink-2">{l.ideia}</p>
                  <div className="mt-auto pt-2">
                    <button type="button" onClick={() => onEscolher(l.id)}
                      className={cn('h-10 rounded px-4 text-sm font-semibold', atual === l.id ? 'border border-ink bg-surface text-ink' : 'bg-energia text-energia-ink hover:brightness-95')}>
                      {atual === l.id ? 'Em uso no protótipo' : 'Usar esta marca'}
                    </button>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
