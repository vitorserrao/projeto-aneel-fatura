import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/tabs'
import { Amostra, Etiqueta, LinhaGuia, Regua } from '@/components/id'
import { CustoKwh, DiferencaMensal, EpiMensal, EquilibrioVerdeAzul } from '@/screens/Analises'
import { avaliadas, MODALIDADES, NOME_MODALIDADE, type Entrada, type Modalidade, type Resultado } from '@/data/simulador'
import { brl, int, kw, mesLabel, mwh, parseNum, pct } from '@/lib/format'
import { cn } from '@/lib/utils'
import { COR, ModalidadeTag } from '@/screens/shared'

function TooltipMes({ active, payload, label, atual }: TooltipProps<number, string> & { atual: Modalidade }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded border border-line-strong bg-surface px-3 py-2 text-[12px] shadow-sm">
      <p className="num mb-1 text-ink-2">{mesLabel(String(label))}</p>
      {MODALIDADES.map((m) => {
        const p = payload.find((x) => x.dataKey === m)
        const base = payload.find((x) => x.dataKey === atual)?.value as number | undefined
        const v = p?.value as number | undefined
        const por = m === atual ? 'atual' : v != null && base ? `${v - base >= 0 ? '+' : '−'}${pct(Math.abs((v / base - 1) * 100))}` : null
        return (
          <p key={m} className="flex items-center justify-between gap-4">
            <ModalidadeTag m={m} className="font-normal" />
            <span className="num">{brl(p?.value as number | null)}{por && <span className="text-ink-3"> · {por}</span>}</span>
          </p>
        )
      })}
    </div>
  )
}

export function TelaComparativo({ entrada, resultado, onVoltar, onRecalcular }: {
  entrada: Entrada; resultado: Resultado; onVoltar: () => void; onRecalcular: (e: Entrada) => void
}) {
  const [verTabela, setVerTabela] = useState(false)
  const r = resultado
  const atual = r.modalidades.find((m) => m.modalidade === entrada.modalidadeAtual)!
  const melhor = r.modalidades.find((m) => m.modalidade === r.melhor)!
  const nMeses = melhor.mesesConsiderados
  const jaNaMelhor = r.melhor === entrada.modalidadeAtual
  const segunda = [...avaliadas(r)].sort((a, b) => a.total - b.total)[1] ?? melhor
  const destaque = jaNaMelhor ? segunda.total - melhor.total : r.economiaVsAtual
  const baseDestaque = jaNaMelhor ? segunda.total : atual.total

  const dados = r.modalidades[0].meses.map((m, i) => ({
    ref: m.ref,
    ...Object.fromEntries(r.modalidades.map((mod) => [mod.modalidade, mod.meses[i].total])),
  }))
  const temHistorico = dados.length > 1

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">Etapa 3 de 3</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Comparativo entre modalidades</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">
          Mesmo perfil de consumo simulado em Azul, Verde e Optante pelo Grupo B, com a demanda contratada otimizada.
          {' '}{nMeses === 1 ? 'Análise do mês informado.' : `Análise de ${nMeses} meses com leitura.`}
        </p>
      </div>

      {/* Resultado: parecer + quadro comparativo, no formato de relatório */}
      <Card className="overflow-hidden">
        <div className="grid gap-4 border-b border-line px-5 py-5 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <p className="eyebrow">Parecer</p>
            <p className="mt-2 max-w-2xl text-[17px] leading-snug">
              {jaNaMelhor
                ? <><strong className="font-semibold">Manter {NOME_MODALIDADE[r.melhor]}.</strong> É a modalidade de menor custo {nMeses === 1 ? 'no mês analisado' : `nos ${nMeses} meses analisados`}; a segunda opção é {NOME_MODALIDADE[segunda.modalidade]}.</>
                : <><strong className="font-semibold">Migrar para {NOME_MODALIDADE[r.melhor]}.</strong> Custa menos que {NOME_MODALIDADE[entrada.modalidadeAtual]} (atual) {nMeses === 1 ? 'no mês analisado' : `nos ${nMeses} meses analisados`}.</>}
            </p>
          </div>
          <div className="sm:border-l sm:border-line sm:pl-6 sm:text-right">
            <p className="text-[12px] text-ink-3">{jaNaMelhor ? `Diferença para ${NOME_MODALIDADE[segunda.modalidade]}` : 'Economia no período'}</p>
            <p className="num text-3xl font-semibold leading-tight"><span className="marca">{brl(destaque)}</span></p>
            <p className="num text-[12px] text-ink-3">{pct(baseDestaque ? (destaque / baseDestaque) * 100 : null)} {jaNaMelhor ? `do custo em ${NOME_MODALIDADE[segunda.modalidade]}` : 'do custo atual'}</p>
          </div>
        </div>

      </Card>

      {/* Fichas por modalidade — ordem fixa */}
      <ul className="grid gap-4 pt-2 md:grid-cols-3">
        {(() => {
          const max = Math.max(...avaliadas(r).map((x) => x.total))
          return r.modalidades.map((m) => {
            const ehMelhor = m.modalidade === r.melhor
            const ehAtual = m.modalidade === entrada.modalidadeAtual
            const dif = m.total - atual.total
            const naoCalculada = (m.estado ?? 'ok') !== 'ok'
            const linha = (rot: string, val: React.ReactNode, cls?: string) => <LinhaGuia rotulo={rot} valor={val} valorClass={cls} />
            return (
              <li key={m.modalidade} className="relative">
                {ehMelhor && (
                  <Etiqueta className="absolute -top-3 left-4 z-10 bg-step text-step-ink shadow-sm">Menor custo</Etiqueta>
                )}
                <div className={cn('sombra flex h-full flex-col rounded-lg bg-surface px-5 pb-5 pt-5', ehMelhor ? 'border-2 border-step' : 'border border-line')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <Amostra cor={COR[m.modalidade]} />
                      <span className="text-[12px] font-semibold uppercase tracking-[0.12em]">{NOME_MODALIDADE[m.modalidade]}</span>
                    </span>
                    {ehAtual && <span className="text-[11px] uppercase tracking-[0.12em] text-ink-3">atual</span>}
                  </div>

                  {naoCalculada ? (
                    <p className="mt-4 text-sm text-ink-2">{m.motivo ?? 'Não foi possível calcular esta modalidade.'}</p>
                  ) : <>
                  <p className="num mt-4 text-[28px] font-semibold leading-none tracking-tight">{ehMelhor ? <span className="marca">{brl(m.total)}</span> : brl(m.total)}</p>
                  <p className="mt-1.5 text-[12px] text-ink-3">custo {nMeses === 1 ? 'no mês' : `em ${m.mesesConsiderados} meses`}</p>

                  <span aria-hidden className="mt-4 block h-1.5 w-full overflow-hidden rounded-full bg-sunken">
                    <span className="block h-full rounded-full" style={{ width: `${(m.total / max) * 100}%`, background: COR[m.modalidade] }} />
                  </span>

                  <dl className="mt-4 flex flex-col gap-2">
                    {linha('Média mensal', brl(m.mesesConsiderados ? m.total / m.mesesConsiderados : null))}
                    <CustoKwh a={r.analise} m={m.modalidade} />
                    {linha('Diferença vs atual', ehAtual ? '—' : `${dif < 0 ? '−' : '+'} ${brl(Math.abs(dif))}`, ehAtual ? 'text-ink-3' : dif < 0 ? 'text-good' : 'text-bad')}
                    {linha('Demanda sugerida',
                      m.modalidade === 'azul' ? `${int(m.demandaSugerida.p)} P / ${int(m.demandaSugerida.fp)} FP kW` : m.modalidade === 'verde' ? kw(m.demandaSugerida.fp) : 'não se aplica',
                      m.modalidade === 'optante' ? 'text-ink-3' : undefined)}
                  </dl>
                  </>}
                </div>
              </li>
            )
          })
        })()}
      </ul>

      <TusdTe resultado={r} nMeses={nMeses} />

      <div className="grid gap-4 lg:grid-cols-2">
        <DiferencaMensal a={r.analise} atual={entrada.modalidadeAtual} />
        <EquilibrioVerdeAzul a={r.analise} />
      </div>

      {/* Evolução mensal */}
      {temHistorico && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Custo mensal por modalidade</CardTitle>
              <CardDescription>Meses sem leitura ficam em branco, sem ligar a linha.</CardDescription>
            </div>
            <Segmented label="Visualização" value={verTabela ? 'tabela' : 'grafico'} onChange={(v) => setVerTabela(v === 'tabela')}
              options={[{ value: 'grafico', label: 'Gráfico' }, { value: 'tabela', label: 'Tabela' }]} />
          </CardHeader>
          <CardContent>
            <ul className="mb-3 flex flex-wrap gap-4 text-[13px]" aria-label="Legenda">
              {MODALIDADES.map((m) => <li key={m}><ModalidadeTag m={m} className="font-normal" /></li>)}
            </ul>
            {verTabela ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <thead className="text-left text-[12px] text-ink-3">
                    <tr><th scope="col" className="py-2 font-medium">Mês</th>{MODALIDADES.map((m) => <th key={m} scope="col" className="py-2 text-right font-medium">{NOME_MODALIDADE[m]}</th>)}</tr>
                  </thead>
                  <tbody>
                    {dados.map((d) => (
                      <tr key={d.ref} className="border-t border-line">
                        <th scope="row" className="num py-2 text-left font-normal text-ink-2">{mesLabel(d.ref)}</th>
                        {MODALIDADES.map((m) => <td key={m} className="num py-2 text-right">{brl((d as Record<string, unknown>)[m] as number | null)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="h-[280px] w-full">
                <ResponsiveContainer>
                  <LineChart data={dados} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                    <CartesianGrid vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="ref" minTickGap={16} tickFormatter={mesLabel} tick={{ fill: 'var(--ink-3)', fontSize: 11, fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} />
                    <YAxis width={64} tickFormatter={(v: number) => `${int(v / 1000)} mil`} tick={{ fill: 'var(--ink-3)', fontSize: 11, fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                    <Tooltip content={<TooltipMes atual={entrada.modalidadeAtual} />} cursor={{ stroke: 'var(--line-strong)' }} />
                    {MODALIDADES.map((m) => (
                      <Line key={m} dataKey={m} name={NOME_MODALIDADE[m]} stroke={COR[m]} strokeWidth={2} connectNulls={false} isAnimationActive={false}
                        dot={{ r: 3, fill: COR[m], stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <EpiCard entrada={entrada} resultado={r} onRecalcular={onRecalcular} />

      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <Button variant="outline" onClick={onVoltar}><ArrowLeft /> Voltar à fatura</Button>
      </div>
    </div>
  )
}

function EpiCard({ entrada, resultado, onRecalcular }: { entrada: Entrada; resultado: Resultado; onRecalcular: (e: Entrada) => void }) {
  const [modo, setModo] = useState(entrada.epiModo)
  const [extras, setExtras] = useState({ opex: entrada.opex, capex: entrada.capex, encargos: entrada.encargos })
  const epi = resultado.epi.valor
  const ref: Modalidade = resultado.melhor


  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Preço de indiferença (EPI)</CardTitle>
          <CardDescription className="max-w-xl">Preço da energia no mercado livre que iguala o custo atual no ACR. Use como referência para avaliar propostas.</CardDescription>
        </div>
        <Segmented label="Modo de cálculo do EPI" value={modo}
          onChange={(v) => { setModo(v); if (v === 'simplificado') onRecalcular({ ...entrada, epiModo: v }) }}
          options={[{ value: 'simplificado', label: 'Simplificado' }, { value: 'avancado', label: 'Avançado' }]} />
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-5">
          <div>
            <p className="eyebrow">EPI estimado</p>
            <p className="num mt-1 text-3xl font-semibold"><span className="marca">{mwh(epi)}</span></p>
          </div>

          {epi != null && epi > 0 && (
            <div>
              <Regua rotuloAcessivel="Escala do preço de energia no ACL em relação ao EPI" marcador={{ pos: 0.5, rotulo: 'EPI' }}
                segmentos={[{ rotulo: 'Oferta abaixo: avaliar o ACL', cor: 'var(--good)' }, { rotulo: 'Oferta acima: ficar no ACR', cor: 'var(--bad)' }]} />
            </div>
          )}
          <EpiMensal a={resultado.analise} media={epi} />

          {modo === 'avancado' && (
            <form className="grid gap-4 border-t border-line pt-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); onRecalcular({ ...entrada, epiModo: 'avancado', ...extras }) }}>
              {([['opex', 'OPEX', 'R$/mês'], ['capex', 'CAPEX (investimento)', 'R$'], ['encargos', 'Encargos ACL', 'R$/MWh']] as const).map(([k, rot, un]) => (
                <div key={k} className="flex flex-col gap-1.5">
                  <Label htmlFor={`epi-${k}`}>{rot}</Label>
                  <Input id={`epi-${k}`} inputMode="decimal" unit={un} defaultValue={extras[k] ?? ''} onChange={(ev) => setExtras((s) => ({ ...s, [k]: parseNum(ev.target.value) }))} />
                </div>
              ))}
              <div className="sm:col-span-3"><Button type="submit" variant="outline" size="sm">Recalcular EPI</Button></div>
            </form>
          )}
        </div>

        <dl className="tint-energia grid h-fit grid-cols-[1fr_auto] gap-y-2 rounded p-4 text-[13px]">
          <dt className="text-ink-2">Base de comparação</dt><dd className="text-right"><ModalidadeTag m={ref} /></dd>
          <dt className="text-ink-2">Consumo no período</dt><dd className="num text-right">{int(resultado.epi.consumoMWh)} MWh</dd>
          <dt className="text-ink-2">Perdas assumidas (k)</dt><dd className="num text-right">{pct(resultado.epi.perdas * 100)}</dd>
          <dt className="text-ink-2">Tributos</dt><dd className="text-right">informados na etapa 1</dd>
          <dt className="text-ink-2">Modo</dt><dd className="text-right">{resultado.epi.modo === 'avancado' ? 'Avançado' : 'Simplificado'}</dd>
        </dl>
      </CardContent>
    </Card>
  )
}

/** Comparativo TUSD (fio: demanda + consumo) × TE (energia + bandeira) por modalidade, sem tributos. */
function TusdTe({ resultado, nMeses }: { resultado: Resultado; nMeses: number }) {
  const [verTabela, setVerTabela] = useState(false)
  const [detalhe, setDetalhe] = useState(false)
  const linhas = avaliadas(resultado).map((m) => ({ mod: m.modalidade, tusd: m.tusdSemTributos, te: m.energiaSemTributos, total: m.tusdSemTributos + m.energiaSemTributos }))
  const max = Math.max(...linhas.map((l) => l.total))
  const COR_TUSD = 'var(--ink-2)', COR_TE = 'var(--step)'
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>TUSD × TE por modalidade</CardTitle>
          <CardDescription className="max-w-xl">
            Quanto do custo vai para o uso da rede (TUSD: demanda e consumo) e quanto é energia (TE, com bandeira).
            Valores sem tributos, {nMeses === 1 ? 'no mês analisado' : `somando ${nMeses} meses`}.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Detalhe" value={detalhe ? 'det' : 'res'} onChange={(v) => setDetalhe(v === 'det')}
            options={[{ value: 'res', label: 'TUSD × TE' }, { value: 'det', label: 'Detalhado' }]} />
          <Segmented label="Visualização" value={verTabela ? 'tabela' : 'grafico'} onChange={(v) => setVerTabela(v === 'tabela')}
            options={[{ value: 'grafico', label: 'Gráfico' }, { value: 'tabela', label: 'Tabela' }]} />
        </div>
      </CardHeader>
      <CardContent>
        {detalhe ? <ComposicaoDetalhada resultado={resultado} verTabela={verTabela} /> : <>
        <ul className="mb-4 flex flex-wrap gap-4 text-[13px]" aria-label="Legenda">
          <li className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: COR_TUSD }} />TUSD (uso da rede)</li>
          <li className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: COR_TE }} />TE (energia)</li>
        </ul>
        {verTabela ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-[12px] text-ink-3">
                <tr><th scope="col" className="py-2 font-medium">Modalidade</th><th scope="col" className="py-2 text-right font-medium">TUSD</th><th scope="col" className="py-2 text-right font-medium">TE</th><th scope="col" className="py-2 text-right font-medium">Total sem tributos</th><th scope="col" className="py-2 text-right font-medium">TUSD / TE</th></tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.mod} className="border-t border-line">
                    <th scope="row" className="py-2.5 text-left font-normal"><ModalidadeTag m={l.mod} className="font-normal" /></th>
                    <td className="num py-2.5 text-right">{brl(l.tusd)}</td>
                    <td className="num py-2.5 text-right">{brl(l.te)}</td>
                    <td className="num py-2.5 text-right font-medium">{brl(l.total)}</td>
                    <td className="num py-2.5 text-right text-ink-2">{pct((l.tusd / l.total) * 100)} / {pct((l.te / l.total) * 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="flex flex-col gap-5">
            {linhas.map((l) => {
              const largura = (l.total / max) * 100
              const pTusd = (l.tusd / l.total) * 100
              return (
                <li key={l.mod} className="grid gap-2 sm:grid-cols-[150px_1fr] sm:items-center">
                  <div className="flex items-center justify-between gap-2 sm:block">
                    <ModalidadeTag m={l.mod} />
                    <p className="num text-[12px] text-ink-3 sm:mt-0.5">{brl(l.total)}</p>
                  </div>
                  <div style={{ width: `${largura}%` }} className="min-w-[160px]">
                    <div className="flex h-11 gap-[2px] overflow-hidden rounded-md">
                      <div className="flex items-center justify-start overflow-hidden px-2 text-[11px] font-medium text-white" style={{ width: `${pTusd}%`, background: COR_TUSD }}
                        title={`TUSD: ${brl(l.tusd)} (${pct(pTusd)})`}>
                        <span className="num flex min-w-0 flex-col leading-tight"><span className="truncate">{brl(l.tusd)}</span><span className="truncate opacity-75">{pct(pTusd)}</span></span>
                      </div>
                      <div className="flex flex-1 items-center justify-end overflow-hidden px-2 text-[11px] font-medium text-step-ink" style={{ background: COR_TE }}
                        title={`TE: ${brl(l.te)} (${pct(100 - pTusd)})`}>
                        <span className="num flex min-w-0 flex-col items-end leading-tight"><span className="truncate">{brl(l.te)}</span><span className="truncate opacity-75">{pct(100 - pTusd)}</span></span>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        </>}
        <p className="mt-4 text-[12px] text-ink-3">
          Na Verde a ponta pesa na TUSD de consumo; na Azul o peso vai para a TUSD de demanda na ponta. O Optante paga tudo por kWh, sem demanda.
        </p>
      </CardContent>
    </Card>
  )
}

const PARTES = [
  { k: 'tusdDem', nome: 'TUSD demanda', cor: '#3f4a5c', txt: '#fff' },
  { k: 'tusdCons', nome: 'TUSD consumo', cor: '#8a94a6', txt: '#fff' },
  { k: 'te', nome: 'TE', cor: 'var(--step)', txt: 'var(--step-ink)' },
  { k: 'bandeira', nome: 'Bandeira', cor: '#c2410c', txt: '#fff' },
  { k: 'reativo', nome: 'Reativo', cor: '#7c5cd6', txt: '#fff' },
  { k: 'tributos', nome: 'Tributos', cor: '#d5d9e0', txt: 'var(--ink)' },
] as const

function ComposicaoDetalhada({ resultado, verTabela }: { resultado: Resultado; verTabela: boolean }) {
  const c = resultado.analise.composicao
  const MODS = avaliadas(resultado).map((m) => m.modalidade)
  const tot = (m: Modalidade) => PARTES.reduce((s, p) => s + c[m][p.k], 0)
  const max = Math.max(...MODS.map(tot))
  return (
    <>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px]" aria-label="Legenda">
        {PARTES.map((p) => <li key={p.k} className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: p.cor }} />{p.nome}</li>)}
      </ul>
      {verTabela ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-[12px] text-ink-3">
              <tr><th scope="col" className="py-2 font-medium">Modalidade</th>{PARTES.map((p) => <th key={p.k} scope="col" className="py-2 text-right font-medium">{p.nome}</th>)}<th scope="col" className="py-2 text-right font-medium">Total</th></tr>
            </thead>
            <tbody>
              {MODS.map((m) => (
                <tr key={m} className="border-t border-line">
                  <th scope="row" className="py-2.5 text-left font-normal"><ModalidadeTag m={m} className="font-normal" /></th>
                  {PARTES.map((p) => <td key={p.k} className="num py-2.5 text-right">{brl(c[m][p.k])}</td>)}
                  <td className="num py-2.5 text-right font-medium">{brl(tot(m))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="flex flex-col gap-5">
          {MODS.map((m) => {
            const t = tot(m)
            return (
              <li key={m} className="grid gap-2 sm:grid-cols-[150px_1fr] sm:items-center">
                <div className="flex items-center justify-between gap-2 sm:block">
                  <ModalidadeTag m={m} />
                  <p className="num text-[12px] text-ink-3 sm:mt-0.5">{brl(t)}</p>
                </div>
                <div style={{ width: `${(t / max) * 100}%` }} className="min-w-[160px]">
                  <div className="flex h-11 gap-[2px] overflow-hidden rounded-md">
                    {PARTES.filter((p) => c[m][p.k] > 0).map((p) => {
                      const v = c[m][p.k], w = (v / t) * 100
                      return (
                        <div key={p.k} title={`${p.nome}: ${brl(v)} (${pct(w)})`} className="flex items-center overflow-hidden px-1.5 text-[11px] font-medium"
                          style={{ width: `${w}%`, background: p.cor, color: p.txt }}>
                          {w >= 11 && <span className="num flex min-w-0 flex-col leading-tight"><span className="truncate">{brl(v)}</span><span className="truncate opacity-75">{pct(w)}</span></span>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-4 text-[12px] text-ink-3">Valores com tributos separados. Partes muito pequenas mostram o valor só ao passar o mouse; a tabela tem tudo.</p>
    </>
  )
}
