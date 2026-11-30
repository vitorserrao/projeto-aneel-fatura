/*
  Primeira versão dos gráficos de análise.
  - Na tela da fatura: perfil de consumo e contrato de demanda.
  - No comparativo: diferença mensal, ponto de equilíbrio Verde × Azul e EPI mês a mês.
  Todos usam o mesmo estilo: eixos discretos, grade leve, tooltip, legenda e cores da identidade.
*/
import type { ReactNode } from 'react'
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LinhaGuia } from '@/components/id'
import { MODALIDADES, NOME_MODALIDADE, type Analise, type Modalidade } from '@/data/simulador'
import { brl, int, kw, mesLabel, pct } from '@/lib/format'
import { COR } from '@/screens/shared'

const eixo = { fill: 'var(--ink-3)', fontSize: 11, fontFamily: 'var(--font-mono)' }
const grade = <CartesianGrid vertical={false} stroke="var(--line)" />
const mil = (v: number) => (Math.abs(v) >= 1000 ? `${int(v / 1000)} mil` : int(v))
const nf = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

function Caixa({ titulo, desc, children, legenda, nota, className }: { titulo: string; desc?: string; children: ReactNode; legenda?: ReactNode; nota?: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {desc && <CardDescription>{desc}</CardDescription>}
      </CardHeader>
      <CardContent>
        {legenda && <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]" aria-label="Legenda">{legenda}</ul>}
        {children}
        {nota && <p className="mt-3 text-[12px] leading-relaxed text-ink-3">{nota}</p>}
      </CardContent>
    </Card>
  )
}
const Leg = ({ cor, children, linha }: { cor: string; children: ReactNode; linha?: boolean }) => (
  <li className="flex items-center gap-1.5 text-ink-2">
    <span aria-hidden className={linha ? 'h-0.5 w-3.5 rounded' : 'size-2.5 rounded-sm'} style={{ background: cor }} />{children}
  </li>
)

type Pl = { name?: string; value?: number; color?: string; dataKey?: string; payload?: Record<string, unknown> }
/** Tooltip: sempre o valor e, quando há base de comparação, a porcentagem (pctDe) e uma linha de apoio (rodape). */
function Dica({ active, payload, label, fmt, rotulo, pctDe, rodape }: {
  active?: boolean; payload?: Pl[]; label?: string | number; fmt: (v: number) => string; rotulo?: (l: string | number) => string
  pctDe?: (p: Pl, linha: Record<string, unknown>) => string | null; rodape?: (linha: Record<string, unknown>) => string | null
}) {
  if (!active || !payload?.length) return null
  const linha = payload[0].payload ?? {}
  const extra = rodape?.(linha)
  return (
    <div className="sombra rounded-md border border-line bg-surface px-3 py-2 text-[12px]">
      <p className="num mb-1 text-ink-3">{rotulo ? rotulo(label ?? '') : label}</p>
      {payload.map((p) => {
        const por = p.value == null ? null : pctDe?.(p, linha) ?? null
        return (
          <p key={String(p.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: p.color }} />{p.name}</span>
            <span className="num">{p.value == null ? '—' : fmt(p.value)}{por && <span className="text-ink-3"> · {por}</span>}</span>
          </p>
        )
      })}
      {extra && <p className="num mt-1 border-t border-line pt-1 text-ink-3">{extra}</p>}
    </div>
  )
}
const sinal = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${pct(Math.abs(v))}`
const num = (x: unknown) => (typeof x === 'number' ? x : null)

/* ============ Tela da fatura ============ */

export function PerfilConsumo({ a }: { a: Analise }) {
  const dados = a.perfil.map((p) => ({ ...p, fcPct: p.fc != null ? p.fc * 100 : null }))
  const poucos = dados.filter((d) => d.consumoP != null).length < 2
  const c = a.contratada
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Perfil de consumo</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">Como a unidade usa a energia ao longo dos meses. É isso que decide qual modalidade compensa.
          {poucos && ' Com histórico de meses na etapa 1, os gráficos ficam completos.'}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Caixa titulo="Consumo ponta × fora ponta" desc="kWh por mês. Meses sem leitura ficam em branco."
          legenda={<><Leg cor="var(--fponta)">Fora ponta</Leg><Leg cor="var(--ponta)">Ponta</Leg></>}>
          <div className="h-[220px]">
            <ResponsiveContainer>
              <BarChart data={dados} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                {grade}
                <XAxis dataKey="ref" tickFormatter={mesLabel} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} minTickGap={12} />
                <YAxis width={52} tickFormatter={mil} tick={eixo} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: 'var(--sunken)' }} content={<Dica fmt={(v) => `${int(v)} kWh`} rotulo={(l) => mesLabel(String(l))} pctDe={(p, r) => { const t = (num(r.consumoP) ?? 0) + (num(r.consumoFP) ?? 0); return t > 0 && p.value != null ? `${pct((p.value / t) * 100)} do mês` : null }} rodape={(r) => num(r.consumoP) != null && num(r.consumoFP) != null ? `Total ${int((num(r.consumoP) ?? 0) + (num(r.consumoFP) ?? 0))} kWh` : null} />} />
                <Bar dataKey="consumoFP" name="Fora ponta" stackId="c" fill="var(--fponta)" isAnimationActive={false} />
                <Bar dataKey="consumoP" name="Ponta" stackId="c" fill="var(--ponta)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Caixa>

        <Caixa titulo="Participação da ponta" desc="% do consumo do mês que cai no horário de ponta."
          legenda={<><Leg cor="var(--ponta)" linha>Participação</Leg><Leg cor="var(--ink-3)" linha>Média {a.pontaMedia != null ? pct(a.pontaMedia) : '—'}</Leg></>}
          nota="Quanto maior a ponta, mais cara fica a Verde, que cobra a energia de ponta com TUSD alta.">
          <div className="h-[220px]">
            <ResponsiveContainer>
              <LineChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {grade}
                <XAxis dataKey="ref" tickFormatter={mesLabel} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} minTickGap={12} />
                <YAxis width={44} tickFormatter={(v: number) => `${nf(v, v > 0 && v < 5 ? 1 : 0)}%`} tick={eixo} tickLine={false} axisLine={false} domain={[0, 'auto']} />
                <Tooltip content={<Dica fmt={(v) => pct(v)} rotulo={(l) => mesLabel(String(l))} rodape={(r) => num(r.consumoP) != null && num(r.consumoFP) != null ? `${int(num(r.consumoP))} kWh de ${int((num(r.consumoP) ?? 0) + (num(r.consumoFP) ?? 0))} kWh` : null} />} />
                {a.pontaMedia != null && <ReferenceLine y={a.pontaMedia} stroke="var(--ink-3)" strokeDasharray="4 4" />}
                <Line dataKey="pontaPct" name="Ponta" stroke="var(--ponta)" strokeWidth={2} connectNulls={false} isAnimationActive={false} dot={{ r: 3, fill: 'var(--ponta)', stroke: 'var(--surface)', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Caixa>

        <Caixa titulo="Fator de carga" desc="Consumo do mês ÷ (maior demanda × horas do mês)."
          legenda={<><Leg cor="var(--ink)" linha>Fator de carga</Leg><Leg cor="var(--ink-3)" linha>Média {a.fcMedio != null ? pct(a.fcMedio * 100) : '—'}</Leg><Leg cor="var(--hl)">Faixa alta (≥ 60%)</Leg></>}
          nota="Fator de carga alto significa demanda bem aproveitada, o que tende a favorecer a Azul. Faixa de referência ilustrativa.">
          <div className="h-[220px]">
            <ResponsiveContainer>
              <LineChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {grade}
                <ReferenceArea y1={60} y2={100} fill="var(--hl)" fillOpacity={0.35} ifOverflow="hidden" />
                <XAxis dataKey="ref" tickFormatter={mesLabel} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} minTickGap={12} />
                <YAxis width={44} tickFormatter={(v: number) => `${nf(v, 0)}%`} tick={eixo} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip content={<Dica fmt={(v) => pct(v)} rotulo={(l) => mesLabel(String(l))} rodape={(r) => num(r.demMed) != null ? `${int((num(r.consumoP) ?? 0) + (num(r.consumoFP) ?? 0))} kWh · demanda máx. ${kw(num(r.demMed))}` : null} />} />
                {a.fcMedio != null && <ReferenceLine y={a.fcMedio * 100} stroke="var(--ink-3)" strokeDasharray="4 4" />}
                <Line dataKey="fcPct" name="Fator de carga" stroke="var(--ink)" strokeWidth={2} connectNulls={false} isAnimationActive={false} dot={{ r: 3, fill: 'var(--ink)', stroke: 'var(--surface)', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Caixa>

        <Caixa titulo="Demanda medida × contratada" desc="Maior demanda medida no mês contra o contrato, com a tolerância de 5%."
          legenda={<><Leg cor="var(--demanda)">Medida</Leg><Leg cor="var(--bad)">Ultrapassou</Leg><Leg cor="var(--ink)" linha>Contratada {c != null ? kw(c) : '—'}</Leg><Leg cor="var(--hl)">Tolerância 5%</Leg></>}>
          <div className="h-[220px]">
            <ResponsiveContainer>
              <BarChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {grade}
                {c != null && <ReferenceArea y1={c} y2={c * 1.05} fill="var(--hl)" fillOpacity={0.6} ifOverflow="extendDomain" />}
                <XAxis dataKey="ref" tickFormatter={mesLabel} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} minTickGap={12} />
                <YAxis width={44} tick={eixo} tickLine={false} axisLine={false} domain={[0, 'auto']} />
                <Tooltip cursor={{ fill: 'var(--sunken)' }} content={<Dica fmt={(v) => kw(v)} rotulo={(l) => mesLabel(String(l))} pctDe={(p) => (c != null && c > 0 && p.value != null ? `${pct((p.value / c) * 100)} da contratada` : null)} />} />
                <Bar dataKey="demMed" name="Medida" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {dados.map((d) => <Cell key={d.ref} fill={c != null && (d.demMed ?? 0) > c * 1.05 ? 'var(--bad)' : 'var(--demanda)'} />)}
                </Bar>
                {c != null && <ReferenceLine y={c} stroke="var(--ink)" strokeWidth={1.5} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Caixa>
      </div>
    </section>
  )
}

export function ContratoDemanda({ a }: { a: Analise }) {
  const atual = a.contratada
  const economia = a.custoAtual != null && a.otimo ? a.custoAtual - a.otimo.custo : null
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Contrato de demanda</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">Quanto custa contratar demanda a mais ou a menos{a.modalidadeContrato !== 'verde' ? ` (${NOME_MODALIDADE[a.modalidadeContrato]}, fora ponta)` : ''}.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Caixa titulo="Custo no período × demanda contratada" desc="Cada ponto recalcula as faturas com outra demanda contratada."
          legenda={<><Leg cor="var(--ink)" linha>Custo total</Leg><Leg cor="var(--ink-3)">Contrato atual</Leg><Leg cor="var(--step)">Ótimo</Leg></>}>
          <div className="h-[260px]">
            <ResponsiveContainer>
              <LineChart data={a.curva} margin={{ top: 16, right: 16, bottom: 4, left: 0 }}>
                {grade}
                <XAxis dataKey="d" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(v: number) => `${v}`} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }}
                  label={{ value: 'kW contratados', position: 'insideBottomRight', offset: -2, fill: 'var(--ink-3)', fontSize: 11 }} />
                <YAxis width={64} tickFormatter={mil} tick={eixo} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                <Tooltip content={<Dica fmt={(v) => brl(v)} rotulo={(l) => `${l} kW`} pctDe={(p) => (a.custoAtual ? (p.value != null && Math.abs(p.value - a.custoAtual) > 0.005 ? `${sinal(((p.value / a.custoAtual) - 1) * 100)} vs atual` : 'contrato atual') : null)} />} />
                <Line dataKey="custo" name="Custo" stroke="var(--ink)" strokeWidth={2} dot={false} isAnimationActive={false} />
                {atual != null && a.custoAtual != null && <ReferenceDot x={atual} y={a.custoAtual} r={6} fill="var(--ink-3)" stroke="var(--surface)" strokeWidth={2} />}
                {a.otimo && <ReferenceDot x={a.otimo.d} y={a.otimo.custo} r={7} fill="var(--step)" stroke="var(--surface)" strokeWidth={2} />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Caixa>
        <Card>
          <CardHeader><CardTitle>Indicadores</CardTitle></CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-2.5">
              <LinhaGuia rotulo="Contratada hoje" valor={kw(atual)} />
              <LinhaGuia rotulo="Contratação ótima" valor={a.otimo ? kw(a.otimo.d) : '—'} />
              <LinhaGuia rotulo="Economia ajustando" valor={economia != null ? <span className={economia > 0 ? 'marca' : ''}>{brl(economia)}</span> : '—'} />
              <div className="my-1 border-t border-line" />
              <LinhaGuia rotulo="Demanda ociosa média" valor={a.ociosaMediaKW != null ? kw(a.ociosaMediaKW) : '—'} />
              <LinhaGuia rotulo="Pago sem usar" valor={brl(a.ociosaR$)} />
              <LinhaGuia rotulo="Meses com ultrapassagem" valor={`${a.mesesUltrapassagem} de ${a.mesesComDemanda}`} valorClass={a.mesesUltrapassagem ? 'text-bad' : undefined} />
            </dl>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

/* ============ Comparativo ============ */

export function DiferencaMensal({ a, atual }: { a: Analise; atual: Modalidade }) {
  const outras = MODALIDADES.filter((m) => m !== atual)
  if (a.difMensal.length < 2) return null
  return (
    <Caixa titulo={`Diferença mês a mês em relação à ${NOME_MODALIDADE[atual]}`}
      desc="Acima de zero: a modalidade custaria mais que a atual naquele mês. Abaixo: economizaria."
      legenda={<>{outras.map((m) => <Leg key={m} cor={COR[m]}>{NOME_MODALIDADE[m]}</Leg>)}</>}>
      <div className="h-[260px]">
        <ResponsiveContainer>
          <BarChart data={a.difMensal} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
            {grade}
            <XAxis dataKey="ref" tickFormatter={mesLabel} tick={eixo} tickLine={false} axisLine={false} minTickGap={12} />
            <YAxis width={60} tickFormatter={mil} tick={eixo} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: 'var(--sunken)' }} content={<Dica fmt={(v) => `${v > 0 ? '+' : v < 0 ? '−' : ''} ${brl(Math.abs(v))}`} rotulo={(l) => mesLabel(String(l))} pctDe={(p, r) => { const b = num(r.base); return b && p.value != null ? `${sinal((p.value / b) * 100)} vs ${NOME_MODALIDADE[atual]}` : null }} rodape={(r) => num(r.base) != null ? `${NOME_MODALIDADE[atual]} no mês: ${brl(num(r.base))}` : null} />} />
            <ReferenceLine y={0} stroke="var(--ink)" />
            {outras.map((m) => <Bar key={m} dataKey={m} name={NOME_MODALIDADE[m]} fill={COR[m]} radius={[3, 3, 3, 3]} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Caixa>
  )
}

export function EquilibrioVerdeAzul({ a }: { a: Analise }) {
  const eq = a.equilibrio
  if (!eq.pontos.length) return null
  const favorece = eq.hUnidade != null ? (eq.hUnidade > eq.hEq ? 'azul' : 'verde') : null
  return (
    <Caixa titulo="Ponto de equilíbrio Verde × Azul"
      desc="Custo da parcela de ponta conforme as horas de uso da demanda na ponta (consumo na ponta ÷ demanda na ponta), sem tributos."
      legenda={<><Leg cor={COR.verde} linha>Verde</Leg><Leg cor={COR.azul} linha>Azul</Leg><Leg cor="var(--ink)" linha>Equilíbrio</Leg><Leg cor="var(--step)" linha>Sua unidade</Leg></>}
      nota={<>Abaixo de <strong className="font-semibold text-ink">{nf(eq.hEq, 0)} h</strong> no mês, a Verde sai mais barata; acima, a Azul compensa.
        {eq.hUnidade != null && <> Sua unidade usa a demanda de ponta por <span className="marca font-semibold text-ink">{nf(eq.hUnidade, 0)} h</span>, o que favorece a {favorece === 'azul' ? 'Azul' : 'Verde'}.</>}{eq.dpEqApi != null && <> A demanda de ponta de equilíbrio é de {nf(eq.dpEqApi, 0)} kW.</>}</>}>
      <div className="h-[260px]">
        <ResponsiveContainer>
          <LineChart data={eq.pontos} margin={{ top: 16, right: 16, bottom: 4, left: 0 }}>
            {grade}
            <XAxis dataKey="h" type="number" domain={[0, 'dataMax']} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }}
              label={{ value: 'horas na ponta', position: 'insideBottomRight', offset: -2, fill: 'var(--ink-3)', fontSize: 11 }} />
            <YAxis width={60} tickFormatter={mil} tick={eixo} tickLine={false} axisLine={false} />
            <Tooltip content={<Dica fmt={(v) => brl(v)} rotulo={(l) => `${l} h`} pctDe={(p, r) => { const o = p.dataKey === 'verde' ? num(r.azul) : num(r.verde); return o && p.value != null ? `${sinal((p.value / o - 1) * 100)} vs ${p.dataKey === 'verde' ? 'Azul' : 'Verde'}` : null }} />} />
            <ReferenceLine x={eq.hEq} stroke="var(--ink)" strokeDasharray="4 4" label={{ value: 'equilíbrio', position: 'top', fill: 'var(--ink-2)', fontSize: 11 }} />
            {eq.hUnidade != null && <ReferenceLine x={Math.min(eq.hUnidade, 160)} stroke="var(--step)" strokeWidth={2} label={{ value: 'sua unidade', position: 'insideTopRight', fill: 'var(--ink-2)', fontSize: 11 }} />}
            <Line dataKey="verde" name="Verde" stroke={COR.verde} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="azul" name="Azul" stroke={COR.azul} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Caixa>
  )
}

export function EpiMensal({ a, media }: { a: Analise; media: number | null }) {
  if (a.epiMensal.length < 2) return null
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium">EPI mês a mês</p>
      <div className="h-[180px]">
        <ResponsiveContainer>
          <BarChart data={a.epiMensal} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            {grade}
            <XAxis dataKey="ref" tickFormatter={mesLabel} tick={eixo} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} minTickGap={12} />
            <YAxis width={44} tick={eixo} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: 'var(--sunken)' }} content={<Dica fmt={(v) => `R$ ${nf(v)}/MWh`} rotulo={(l) => mesLabel(String(l))} pctDe={(p) => (media ? (p.value != null ? `${sinal((p.value / media - 1) * 100)} vs período` : null) : null)} />} />
            {media != null && <ReferenceLine y={media} stroke="var(--ink)" strokeDasharray="4 4" label={{ value: 'período', position: 'insideTopRight', fill: 'var(--ink-3)', fontSize: 11 }} />}
            <Bar dataKey="epi" name="EPI" fill="var(--step)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] text-ink-3">Mostra em quais meses uma oferta fixa no ACL ficaria acima ou abaixo do ponto de indiferença.</p>
    </div>
  )
}

export function CustoKwh({ a, m }: { a: Analise; m: Modalidade }) {
  const v = a.custoKwh[m]
  return <LinhaGuia rotulo="Custo médio" valor={v != null ? `R$ ${nf(v, 4)}/kWh` : '—'} />
}

