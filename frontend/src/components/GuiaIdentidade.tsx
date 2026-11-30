import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Amostra, Etiqueta, LinhaGuia, Regua } from '@/components/id'
import { LogoCompleta, LogoMarca } from '@/components/Logo'
import { COR_BANDEIRA } from '@/data/simulador'

const Bloco = ({ n, titulo, children }: { n: string; titulo: string; children: React.ReactNode }) => (
  <section className="grid gap-6 border-t border-line py-10 md:grid-cols-[220px_1fr]">
    <div>
      <p className="num text-[13px] font-semibold text-ink-3">{n}</p>
      <h2 className="mt-1 text-xl font-semibold leading-tight">{titulo}</h2>
    </div>
    <div className="min-w-0">{children}</div>
  </section>
)

const Cor = ({ nome, valor, uso, borda }: { nome: string; valor: string; uso: string; borda?: boolean }) => (
  <div className="flex flex-col gap-2">
    <span className={borda ? 'h-14 rounded-lg border border-line' : 'h-14 rounded-lg'} style={{ background: valor }} />
    <div className="leading-tight">
      <p className="text-[13px] font-semibold">{nome}</p>
      <p className="num text-[11px] text-ink-3">{valor}</p>
      <p className="mt-1 text-[12px] text-ink-2">{uso}</p>
    </div>
  </div>
)

export function GuiaIdentidade({ onFechar }: { onFechar: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Identidade visual" className="fixed inset-0 z-40 overflow-y-auto bg-paper">
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <LogoCompleta id="indiferenca" size={40} />
          <button type="button" onClick={onFechar} aria-label="Fechar" className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface hover:bg-sunken"><X className="size-5" /></button>
        </div>

        <header className="py-12">
          <Etiqueta>Identidade visual · v2</Etiqueta>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            <span className="marca">Clareza</span>.
          </h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-2">
            Tarifa de energia já é um assunto pesado. A interface faz o contrário: é leve, calma e clara. Muito espaço em branco,
            superfícies brancas com sombra suave, cantos arredondados e cor em tons claros. O âmbar é a cor da marca e
            marca, com um fundo claro, a resposta que a pessoa veio buscar.
          </p>
        </header>

        <Bloco n="01" titulo="Princípios">
          <ol className="grid gap-6 sm:grid-cols-2">
            {[
              ['Respiro', 'Bastante espaço entre blocos e dentro deles. Cada tela mostra uma coisa de cada vez, sem amontoar.'],
              ['Suave, não pesado', 'Superfícies brancas sobre um fundo cinza bem claro, sombra difusa e cantos arredondados. Nada de bordas pretas grossas.'],
              ['Uma resposta em destaque', 'O âmbar claro aparece atrás do número que responde a pergunta (economia, total, EPI). O âmbar forte fica para o botão principal e a etapa atual.'],
              ['Cor que identifica', 'Azul, Verde e Optante, ponta e fora ponta, e as bandeiras têm cor fixa, sempre num ponto redondo ao lado do nome.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="num text-[13px] font-semibold text-ink-3">{String(i + 1).padStart(2, '0')}</span>
                <div><p className="font-semibold">{t}</p><p className="mt-1 text-[14px] leading-relaxed text-ink-2">{d}</p></div>
              </li>
            ))}
          </ol>
        </Bloco>

        <Bloco n="02" titulo="Marca">
          <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="sombra grid size-40 place-items-center rounded-xl border border-line bg-surface"><LogoMarca id="indiferenca" size={112} /></div>
            <div>
              <p className="text-[15px] leading-relaxed text-ink-2">
                <strong className="font-semibold text-ink">Ponto de indiferença.</strong> A reta fixa é o preço regulado (ACR); a diagonal é o mercado livre (ACL).
                O círculo é onde os dois se igualam, o EPI, a resposta central do sistema.
              </p>
              <div className="mt-4 flex flex-wrap items-end gap-5">
                <LogoCompleta id="indiferenca" size={36} />
                {[16, 24, 32].map((s) => <LogoMarca key={s} id="indiferenca" size={s} />)}
              </div>
            </div>
          </div>
        </Bloco>

        <Bloco n="03" titulo="Cor">
          <p className="mb-3 text-[13px] font-semibold">Base</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Cor nome="Fundo" valor="#f3f4f7" uso="Fundo da página" borda />
            <Cor nome="Texto" valor="#24262d" uso="Texto principal" />
            <Cor nome="Âmbar claro" valor="#ffdc7a" uso="Destaque da resposta e etiquetas" borda />
            <Cor nome="Âmbar" valor="#f5b52a" uso="Botão principal, etapa atual, marca" />
          </div>
          <p className="mb-3 mt-8 text-[13px] font-semibold">Identificação (sempre em ponto redondo)</p>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-[13px]">
            {([['Azul', 'var(--azul)'], ['Verde', 'var(--verde)'], ['Optante B', 'var(--optante)'], ['Ponta', 'var(--ponta)'], ['Fora ponta', 'var(--fponta)'], ['Demanda', 'var(--demanda)']] as const).map(([n, c]) => (
              <span key={n} className="flex items-center gap-2"><Amostra cor={c} />{n}</span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3 text-[13px]">
            {(['verde', 'amarela', 'vermelha1', 'vermelha2'] as const).map((b) => (
              <span key={b} className="flex items-center gap-2"><Amostra cor={COR_BANDEIRA[b]} />Bandeira {b === 'vermelha1' ? 'vermelha 1' : b === 'vermelha2' ? 'vermelha 2' : b}</span>
            ))}
          </div>
        </Bloco>

        <Bloco n="04" titulo="Tipografia">
          <p className="text-[13px] text-ink-3">Barlow, com algarismos tabulares para as colunas da fatura. Títulos em semibold, texto em regular.</p>
          <p className="mt-4 text-4xl font-semibold tracking-tight">Comparativo entre modalidades</p>
          <p className="mt-2 text-[17px] text-ink-2">Texto corrido em tamanho confortável, sempre em tinta.</p>
          <p className="num mt-4 text-3xl font-semibold">R$ 77.230,54 · 92.000 kWh · 312 kW</p>
          <p className="mt-4 eyebrow">Rótulo de bloco em caixa alta</p>
        </Bloco>

        <Bloco n="05" titulo="Elementos">
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[13px] font-semibold">Etiqueta: estados (pílula âmbar clara)</p>
              <div className="flex flex-wrap items-center gap-2"><Etiqueta>Vigente</Etiqueta><Etiqueta>Menor custo</Etiqueta><span className="num grid size-7 place-items-center rounded-full bg-tint-energia text-[12px] font-semibold text-brand-eyebrow">1</span><span className="text-[12px] text-ink-3">numeração de seção</span></div>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Destaque: a resposta</p>
              <p className="text-[17px]">Migrar para Verde economiza <span className="num marca font-semibold">R$ 74.249,64</span>.</p>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Escala: onde o valor cai</p>
              <Regua rotuloAcessivel="Exemplo de régua" marcador={{ pos: 0.3, rotulo: '' }}
                segmentos={(['verde', 'amarela', 'vermelha1', 'vermelha2'] as const).map((b) => ({ rotulo: b === 'vermelha1' ? 'Verm. 1' : b === 'vermelha2' ? 'Verm. 2' : b[0].toUpperCase() + b.slice(1), cor: COR_BANDEIRA[b], ativo: b === 'amarela' }))} />
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Linha de valor</p>
              <dl className="flex flex-col gap-2">
                <LinhaGuia rotulo="Média mensal" valor="R$ 69.764,17" />
                <LinhaGuia rotulo="Demanda sugerida" valor="290 kW" />
              </dl>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Botões</p>
              <div className="flex flex-wrap gap-2"><Button type="button">Calcular fatura</Button><Button type="button" variant="outline">Editar dados</Button></div>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold">Campo</p>
              <Input aria-label="Exemplo de campo" inputMode="decimal" unit="kWh" defaultValue="9.800" />
            </div>
          </div>
        </Bloco>

        <Bloco n="06" titulo="Não fazer">
          <ul className="grid gap-2 text-[14px] text-ink-2 sm:grid-cols-2">
            {['Bordas pretas grossas e sombras duras', 'Fundos amarelos fortes em áreas grandes', 'Cards inteiros tingidos com a cor da modalidade', 'Texto pequeno demais ou cinza claro demais', 'Mais de um destaque âmbar por bloco', 'Ícones decorativos sem função'].map((t) => (
              <li key={t} className="flex gap-2"><span aria-hidden className="text-bad">×</span>{t}</li>
            ))}
          </ul>
        </Bloco>
      </div>
    </div>
  )
}
