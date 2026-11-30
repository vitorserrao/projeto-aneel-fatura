import { useEffect, useId, useState } from 'react'
import { ArrowRight, Eraser, Info, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Segmented } from '@/components/ui/tabs'
import { COR_BANDEIRA, EXEMPLO, horasPonta, mesesAnteriores, NOME_BANDEIRA, useBandeiras, useDistribuidoras, VAZIO, type Bandeira, type Entrada, type Mes, type Modalidade } from '@/data/simulador'
import { mesAno, mesLabel, parseNum } from '@/lib/format'
import { CabecalhoSecao, Etiqueta, Regua } from '@/components/id'
import { cn } from '@/lib/utils'
import { ModalidadeTag } from '@/screens/shared'

const toStr = (v: number | null) => (v == null ? '' : String(v).replace('.', ','))

function NumField({ label, value, onChange, unit, help, required, error }: {
  label: string; value: number | null; onChange: (v: number | null) => void; unit?: string; help?: string; required?: boolean; error?: string
}) {
  const id = useId()
  const [txt, setTxt] = useState(toStr(value))
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}{required && <span className="text-ink-3"> *</span>}</Label>
      <Input id={id} inputMode="decimal" unit={unit} value={txt} invalid={!!error}
        aria-describedby={help || error ? `${id}-h` : undefined}
        onChange={(e) => { setTxt(e.target.value); onChange(parseNum(e.target.value)) }} />
      {(error || help) && <p id={`${id}-h`} className={error ? 'text-[12px] text-bad' : 'text-[12px] text-ink-3'}>{error ?? help}</p>}
    </div>
  )
}

const SUBGRUPOS_A: [string, string][] = [['A1', 'A1 (≥ 230 kV)'], ['A2', 'A2 (88 kV a 138 kV)'], ['A3', 'A3 (69 kV)'], ['A3a', 'A3a (30 kV a 44 kV)'], ['A4', 'A4 (2,3 kV a 25 kV)'], ['A4a', 'A4a'], ['A4b', 'A4b'], ['AS', 'AS (Subterrâneo)']]
const SUBGRUPOS_B: [string, string][] = [['B1', 'B1 (Residencial)'], ['B2', 'B2 (Rural)'], ['B3', 'B3 (Demais classes)'], ['B4', 'B4 (Iluminação pública)']]
const MODS: { id: Modalidade; nome: string; desc: string }[] = [
  { id: 'verde', nome: 'Horária Verde', desc: 'Uma demanda contratada; energia na ponta mais cara' },
  { id: 'azul', nome: 'Horária Azul', desc: 'Demanda contratada na ponta e fora dela' },
  { id: 'optante', nome: 'Optante B', desc: 'Grupo A faturado como B' },
]

const LINHAS = [
  { nome: 'Consumo', unit: 'kWh', p: 'consumoP', fp: 'consumoFP', obrig: true },
  { nome: 'Demanda medida', unit: 'kW', p: 'demandaP', fp: 'demandaFP' },
  { nome: 'Reativo excedente (UFER)', unit: 'kvarh', p: 'uferP', fp: 'uferFP', reativo: true, ajuda: 'Opcional' },
  { nome: 'Demanda reativa (DMCR)', unit: 'kvar', p: 'dmcrP', fp: 'dmcrFP', reativo: true, ajuda: 'Opcional' },
] as { nome: string; unit: string; p: keyof Mes; fp: keyof Mes; obrig?: boolean; reativo?: boolean; ajuda?: string }[]

function CellField({ rotulo, unit, value, onChange, invalid }: { rotulo: string; unit: string; value: number | null; onChange: (v: number | null) => void; invalid?: boolean }) {
  const [txt, setTxt] = useState(toStr(value))
  return <Input aria-label={rotulo} inputMode="decimal" unit={unit} value={txt} invalid={invalid} placeholder="—"
    onChange={(e) => { setTxt(e.target.value); onChange(parseNum(e.target.value)) }} />
}

function Status({ ok, opcional }: { ok?: boolean; opcional?: boolean }) {
  if (opcional) return <span className="rounded-full bg-sunken px-2.5 py-0.5 text-[11px] font-medium text-ink-3">Opcional</span>
  return ok
    ? <span className="rounded-full bg-[color-mix(in_srgb,var(--good)_14%,transparent)] px-2.5 py-0.5 text-[11px] font-medium text-good">Preenchido</span>
    : <span className="rounded-full bg-hl px-2.5 py-0.5 text-[11px] font-medium text-ink">Falta preencher</span>
}

function Secao({ n, titulo, desc, onde, status, acoes, children }: { n: number; titulo: string; desc?: React.ReactNode; onde?: string; status?: React.ReactNode; acoes?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className={acoes ? 'relative mt-9 rounded-tr-none' : undefined}>
      {acoes && <div className="absolute bottom-full right-[-1px] z-10 flex items-end gap-1">{acoes}</div>}
      <CardHeader><CabecalhoSecao n={n} titulo={titulo} desc={desc} onde={onde} status={status} /></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export function TelaEntrada({ inicial, carregando, erro, onSubmit }: { inicial: Entrada; carregando: boolean; erro: string | null; onSubmit: (e: Entrada) => void }) {
  const [e, setE] = useState<Entrada>(inicial)
  const [tentou, setTentou] = useState(false)
  const [chave, setChave] = useState(0) // remonta os campos ao restaurar o exemplo
  const dist = useDistribuidoras()
  const set = <K extends keyof Entrada>(k: K, v: Entrada[K]) => setE((s) => ({ ...s, [k]: v }))
  const setMes = (k: keyof Mes, v: number | null) => setE((s) => ({ ...s, mesAtual: { ...s.mesAtual, [k]: v } }))
  const setHist = (i: number, k: keyof Mes, v: number | null) =>
    setE((s) => ({ ...s, historico: s.historico.map((m, j) => (j === i ? { ...m, [k]: v } : m)) }))

  const optante = e.modalidadeAtual === 'optante'
  const faltaConsumo = e.mesAtual.consumoP == null || e.mesAtual.consumoFP == null
  const ok1 = !!e.distribuidora && !!e.subgrupo && !!e.dataRef
  const faltaIsenta = e.grupo === 'A' && !optante && e.demandaIsentaAtiva && e.demandaIsenta == null
  const ok3 = (!e.aplicarTributos || (e.pis != null && e.cofins != null && e.icms != null)) && !faltaIsenta
  const faltaObrig = !e.distribuidora || !e.subgrupo || !e.dataRef || (e.aplicarTributos && (e.pis == null || e.cofins == null || e.icms == null)) || faltaIsenta
  const mesesHist = e.historico.filter((m) => m.consumoP != null && m.consumoFP != null).length
  // O sistema sempre abre vazio: remove o que versões antigas guardaram neste navegador.
  useEffect(() => { try { localStorage.removeItem('entrada') } catch { /* sem storage */ } }, [])
  const reiniciar = (nova: Entrada) => { setE(nova); setTentou(false); setChave((c) => c + 1) }
  const band = useBandeiras(e.dataRef)
  const temEscassez = band.ativa === 'escassez'
  // Trocou a data para uma competência sem Escassez hídrica: volta a bandeira escolhida para Verde.
  useEffect(() => { if (e.bandeiraEscolhida === 'escassez' && !band.carregando && !temEscassez) setE((s) => ({ ...s, bandeiraEscolhida: 'verde' })) }, [e.bandeiraEscolhida, band.carregando, temEscassez])

  return (
    <form key={chave} noValidate onSubmit={(ev) => { ev.preventDefault(); setTentou(true); if (!faltaConsumo && !faltaObrig) onSubmit(e) }}
      className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Etapa 1 de 3</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Dados da fatura</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-2">
              Esta é a primeira parte da simulação: aqui você informa os dados da unidade que o sistema usa para recalcular a fatura
              e comparar as modalidades tarifárias (Azul, Verde e Optante B). Todos os dados estão na sua fatura de energia, então tenha
              uma conta recente em mãos e copie os valores como aparecem nela.
            </p>
          </div>
        </div>

        <Secao n={1} titulo="Sua unidade consumidora" status={<Status ok={ok1} />}
          acoes={<>
            <Button type="button" size="sm" className="h-8 rounded-b-none rounded-t-lg px-3.5" onClick={() => reiniciar(EXEMPLO)}><RotateCcw /> Usar exemplo</Button>
            <Button type="button" variant="outline" size="sm" className="h-8 rounded-b-none rounded-t-lg border-b-0 border-line px-3.5" onClick={() => reiniciar(VAZIO)}><Eraser /> Limpar dados</Button>
          </>}
          onde="distribuidora, subgrupo (ex.: A4), modalidade tarifária e demanda contratada, geralmente no topo.">
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="dist">Distribuidora<span className="text-ink-3"> *</span></Label>
              <Select id="dist" value={e.distribuidora} onChange={(ev) => set('distribuidora', ev.target.value)} aria-invalid={tentou && !e.distribuidora || undefined}
                className={tentou && !e.distribuidora ? 'border-bad' : undefined}>
                <option value="">Selecione…</option>
                {dist.lista.map((d) => <option key={d}>{d}</option>)}
              </Select>
              <p className="text-[12px] text-ink-3">{dist.daApi ? `${dist.lista.length} distribuidoras da base ANEEL.` : 'Lista local: não foi possível carregar a base.'}</p>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[13px] font-medium">Grupo<span className="text-ink-3"> *</span></span>
              <Segmented<'A' | 'B'> label="Grupo" value={e.grupo} onChange={(v) => setE((s) => ({ ...s, grupo: v, subgrupo: '' }))}
                options={[{ value: 'A', label: 'A · média/alta tensão' }, { value: 'B', label: 'B · baixa tensão' }]} />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="sub">Subgrupo<span className="text-ink-3"> *</span></Label>
              <Select id="sub" value={e.subgrupo} onChange={(ev) => set('subgrupo', ev.target.value)} className={tentou && !e.subgrupo ? 'border-bad' : undefined}>
                <option value="">Selecione…</option>
                {(e.grupo === 'A' ? SUBGRUPOS_A : SUBGRUPOS_B).map(([v, rot]) => <option key={v} value={v}>{rot}</option>)}
              </Select>
              <p className="text-[12px] text-ink-3">{e.grupo === 'A' ? 'A1 a AS, com a tensão de fornecimento.' : 'B1 a B4, conforme a classe.'}</p>
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="dref">Data de referência<span className="text-ink-3"> *</span></Label>
              <Input id="dref" type="date" value={e.dataRef} invalid={tentou && !e.dataRef}
                onChange={(ev) => {
                  const v = ev.target.value
                  setE((s) => {
                    // Os meses do histórico seguem a data: os n meses anteriores. Valores já digitados ficam com o mês deles; meses novos entram em branco.
                    const novos = /^\d{4}-\d{2}/.test(v) ? mesesAnteriores(v.slice(0, 7), s.historico.length) : null
                    const historico = novos
                      ? novos.map((ref) => s.historico.find((h) => h.ref === ref) ?? { ref, consumoP: null, consumoFP: null, demandaP: null, demandaFP: null })
                      : s.historico
                    return { ...s, dataRef: v, mesAtual: { ...s.mesAtual, ref: v.slice(0, 7) || s.mesAtual.ref }, historico }
                  })
                }} />
              <p className="text-[12px] text-ink-3">
                {(() => { const h = horasPonta(e.dataRef.slice(0, 7)); return h ? `Define a vigência das tarifas · ${h.hp} h de ponta no mês (${h.diasUteis} dias úteis)` : 'Define a vigência das tarifas e a bandeira.' })()}
              </p>
            </div>
          </div>

          {e.grupo === 'A' ? (
            <fieldset className="mt-5">
              <legend className="mb-1.5 text-[13px] font-medium">Modalidade faturada na conta<span className="text-ink-3"> *</span></legend>
              <div role="radiogroup" className="grid gap-2 sm:grid-cols-3">
                {MODS.map((o) => {
                  const on = e.modalidadeAtual === o.id
                  return (
                    <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => set('modalidadeAtual', o.id)}
                      className={cn('flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left transition-colors', on ? 'border-step bg-tint-energia shadow-[inset_0_0_0_1px_var(--step)]' : 'border-line hover:bg-sunken')}>
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <span aria-hidden className={cn('grid size-4 place-items-center rounded-full border', on ? 'border-step' : 'border-line-strong')}>{on && <span className="size-2 rounded-full bg-step" />}</span>
                        {o.nome}
                      </span>
                      <span className="pl-6 text-[12px] leading-snug text-ink-3">{o.desc}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ) : (
            <p className="mt-4 rounded bg-sunken px-3 py-2.5 text-[13px] text-ink-2">Grupo B é faturado na tarifa convencional, só por energia. A comparação Azul × Verde × Optante vale para unidades do Grupo A.</p>
          )}

          {e.grupo === 'A' && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="eyebrow mb-3">Contrato de demanda</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {optante ? (
                  <>
                    <p className="text-[13px] text-ink-3 sm:col-span-3">Optante B não contrata demanda. Para comparar com Verde e Azul, informe a demanda medida (etapa 2) e a contratada abaixo.</p>
                    <NumField key={`opt-dc-${chave}`} label="Demanda contratada (opcional)" unit="kW" value={e.demandaContratadaFP} onChange={(v) => set('demandaContratadaFP', v)} help="Só para comparar com o Grupo A." />
                  </>
                ) : (
                  <>
                    <NumField key={`dfp-${chave}-${e.modalidadeAtual}`} label={e.modalidadeAtual === 'azul' ? 'Demanda contratada fora ponta' : 'Demanda contratada'} unit="kW" value={e.demandaContratadaFP} onChange={(v) => set('demandaContratadaFP', v)} />
                    {e.modalidadeAtual === 'azul' && <NumField key={`dp-${chave}`} label="Demanda contratada ponta" unit="kW" value={e.demandaContratadaP} onChange={(v) => set('demandaContratadaP', v)} />}
                  </>
                )}
              </div>
            </div>
          )}
        </Secao>

        <Secao n={2} titulo="Medições do mês" status={<Status ok={!faltaConsumo} />}
          desc="Copie o que foi medido no mês de referência, separando ponta e fora ponta. Só o consumo é obrigatório; demanda medida e reativo deixam o cálculo mais próximo da conta real."
          onde="quadro de leituras ou medições, com as colunas ponta (P) e fora ponta (FP), em kWh, kW, kvarh e kvar.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[340px] text-sm">
              <caption className="sr-only">Medições do mês por posto tarifário</caption>
              <thead>
                <tr className="text-left text-[12px] text-ink-3">
                  <th scope="col" className="pb-2 font-medium">Grandeza</th>
                  <th scope="col" className="pb-2 pl-2 font-medium"><span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: 'var(--ponta)' }} />Ponta</span></th>
                  <th scope="col" className="pb-2 pl-2 font-medium"><span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: 'var(--fponta)' }} />Fora ponta</span></th>
                </tr>
              </thead>
              <tbody>
                {LINHAS.filter((l) => !(optante && l.reativo)).map((l, i, arr) => (
                  <tr key={l.nome} className={l.reativo && !arr[i - 1]?.reativo ? 'border-t border-line' : ''}>
                    <th scope="row" className="py-1.5 pr-2 text-left align-top font-normal">
                      <span className="block pt-2.5 text-[13px] font-medium">{l.nome}{l.obrig && <span className="text-ink-3"> *</span>}</span>
                      {l.ajuda && <span className="block text-[11px] text-ink-3">{l.ajuda}</span>}
                    </th>
                    {([l.p, l.fp] as const).map((k, j) => (
                      <td key={k} className="py-1.5 pl-2 align-top">
                        <CellField key={`${k}-${chave}`} rotulo={`${l.nome} ${j === 0 ? 'ponta' : 'fora ponta'}`} unit={l.unit}
                          value={(e.mesAtual[k] as number | null | undefined) ?? null} onChange={(v) => setMes(k, v)}
                          invalid={!!(l.obrig && tentou && e.mesAtual[k] == null)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {tentou && faltaConsumo && <p className="mt-2 text-[12px] text-bad">Consumo de ponta e fora ponta são obrigatórios para calcular a fatura.</p>}
          {optante && <p className="mt-2 text-[12px] text-ink-3">Optante pelo Grupo B não paga reativo excedente (UFER/DMCR).</p>}
        </Secao>

        <Secao n={3} titulo="Tributos e Bandeira Tarifária" status={<Status ok={ok3} />}
          desc="Bandeira, tributos e outros valores da fatura."
          onde="quadro de tributos (PIS/PASEP, COFINS e ICMS em %) e lançamentos como iluminação pública e multas.">
          <p className="eyebrow mb-2">Bandeira tarifária</p>
          <div className="flex flex-wrap items-start gap-4">
            <Segmented<'auto' | 'manual'> label="Bandeira tarifária" value={e.bandeiraModo} onChange={(v) => set('bandeiraModo', v)}
              options={[{ value: 'auto', label: 'Automática' }, { value: 'manual', label: 'Manual' }]} />
            <p className="max-w-sm pt-2 text-[12px] text-ink-3">
              {e.bandeiraModo === 'auto' ? 'Aplica a bandeira vigente no mês da data de referência.' : 'Escolha a bandeira que aparece na sua fatura.'}
            </p>
          </div>
          {(() => {
            // Escassez hídrica só aparece nas competências em que ela foi a bandeira vigente.
            const ordem = (Object.keys(NOME_BANDEIRA) as Bandeira[]).filter((b) => b !== 'escassez' || temEscassez)
            const auto = e.bandeiraModo === 'auto'
            const sel = auto ? (e.dataRef ? band.ativa : null) : e.bandeiraEscolhida
            const curto = (b: Bandeira) => (b === 'vermelha1' ? 'Vermelha 1' : b === 'vermelha2' ? 'Vermelha 2' : b === 'escassez' ? 'Escassez' : NOME_BANDEIRA[b])
            return (
              <div className="mt-4 grid items-end gap-x-6 gap-y-4 sm:grid-cols-[1fr_auto]">
                {auto ? (
                  <Regua rotuloAcessivel={sel ? `Bandeira vigente: ${NOME_BANDEIRA[sel]}` : 'Sem data de referência'}
                    segmentos={ordem.map((b) => ({ rotulo: curto(b), cor: COR_BANDEIRA[b], ativo: b === sel }))}
                    marcador={sel ? { pos: (ordem.indexOf(sel) + 0.5) / ordem.length, rotulo: '' } : undefined} />
                ) : (
                  <div role="radiogroup" aria-label="Bandeira da fatura" className="flex items-end gap-[3px] pt-5">
                    {ordem.map((b) => {
                      const on = b === sel
                      return (
                        <button key={b} type="button" role="radio" aria-checked={on} onClick={() => set('bandeiraEscolhida', b)}
                          className="group flex min-w-0 flex-1 flex-col rounded-md pb-1 pt-1.5 text-left hover:bg-sunken">
                          <span className={cn('block w-full rounded-full transition-all', on ? 'h-2.5' : 'h-1.5 opacity-25 group-hover:opacity-60')} style={{ background: COR_BANDEIRA[b] }} />
                          <span className={cn('mt-1.5 flex items-center gap-1 truncate px-0.5 text-[11px]', on ? 'font-semibold text-ink' : 'text-ink-3')}>
                            <span aria-hidden className={cn('grid size-3 shrink-0 place-items-center rounded-full border', on ? 'border-step' : 'border-line-strong')}>{on && <span className="size-1.5 rounded-full bg-step" />}</span>
                            {curto(b)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
                <div className="flex flex-col items-start gap-1 sm:items-end">
                  <Etiqueta>{auto ? (sel ? `Vigente · ${mesAno(e.dataRef.slice(0, 7))}` : 'Sem data') : 'Escolhida na fatura'}</Etiqueta>
                  <p className="text-[15px] font-semibold"><span className="marca">{sel ? NOME_BANDEIRA[sel] : '—'}</span></p>
                  <p className="num text-[12px] text-ink-2">{sel ? (band.adicional[sel] ? `+ R$ ${(band.adicional[sel] as number).toLocaleString('pt-BR', { minimumFractionDigits: 5 })}/kWh` : band.carregando ? 'consultando a base…' : 'sem adicional') : band.carregando ? 'consultando a base…' : band.erro ? 'API sem resposta' : ''}</p>
                  {!auto && <p className="text-[11px] text-ink-3">Valor do banco para a competência.</p>}
                </div>
              </div>
            )
          })()}

          <div className="mt-6 border-t border-line pt-4">
            <div className="flex items-start gap-3">
              <Switch id="trib" label="Aplicar PIS/COFINS/ICMS" checked={e.aplicarTributos} onCheckedChange={(v) => set('aplicarTributos', v)} />
              <label htmlFor="trib" className="text-sm">
                <span className="font-medium">Aplicar PIS/COFINS/ICMS</span>
                <span className="block text-[12px] text-ink-3">Desligue para ver os valores líquidos, sem tributos.</span>
              </label>
            </div>
            {e.aplicarTributos && (
              <>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <NumField label="PIS/PASEP" required unit="%" value={e.pis} onChange={(v) => set('pis', v)} error={tentou && e.pis == null ? 'Obrigatório.' : undefined} />
                  <NumField label="COFINS" required unit="%" value={e.cofins} onChange={(v) => set('cofins', v)} error={tentou && e.cofins == null ? 'Obrigatório.' : undefined} />
                  <NumField label="ICMS" required unit="%" value={e.icms} onChange={(v) => set('icms', v)} error={tentou && e.icms == null ? 'Obrigatório.' : undefined} />
                </div>
                <p className="mt-1.5 text-[12px] text-ink-3">Digite 0 se a unidade é isenta.</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-[13px] font-medium">Tipo de ICMS</span>
                  <Segmented<'fora' | 'dentro'> label="Tipo de ICMS" value={e.tipoIcms} onChange={(v) => set('tipoIcms', v)}
                    options={[{ value: 'fora', label: 'Por fora' }, { value: 'dentro', label: 'Por dentro' }]} />
                  <code className="num rounded bg-sunken px-2 py-1 text-[12px] text-ink-2">
                    {e.tipoIcms === 'fora' ? 'preço = tarifa ÷ [(1 − PIS − COFINS) × (1 − ICMS)]' : 'preço = tarifa ÷ (1 − PIS − COFINS − ICMS)'}
                  </code>
                </div>
                {!optante && (
                  <div className="mt-4 flex items-start gap-3">
                    <Switch id="tribreat" label="Tributar o reativo excedente" checked={e.tributarReativo} onCheckedChange={(v) => set('tributarReativo', v)} />
                    <label htmlFor="tribreat" className="text-sm font-medium">Tributar o reativo excedente (PIS/COFINS/ICMS)</label>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-6 border-t border-line pt-4">
            <p className="eyebrow mb-2">Outros valores da fatura</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <NumField label="Iluminação pública (CIP)" unit="R$" value={e.cip} onChange={(v) => set('cip', v)} />
              <NumField label="Multas e juros" unit="R$" value={e.multas} onChange={(v) => set('multas', v)} />
              <NumField label="Outros" unit="R$" value={e.outros} onChange={(v) => set('outros', v)} />
            </div>
            {e.grupo === 'A' && !optante && (
              <div className="mt-4 flex flex-col gap-3 rounded border border-line p-3">
                <div className="flex items-start gap-3">
                  <Switch id="isenta" label="Parte da demanda isenta de ICMS" checked={e.demandaIsentaAtiva} onCheckedChange={(v) => set('demandaIsentaAtiva', v)} />
                  <label htmlFor="isenta" className="text-sm">
                    <span className="font-medium">Parte da demanda isenta de ICMS</span>
                    <span className="block text-[12px] text-ink-3">Use se a fatura traz uma linha “Demanda isenta de ICMS”. Ligado: a demanda é dividida entre a parte com ICMS e a parte isenta.</span>
                  </label>
                </div>
                {e.demandaIsentaAtiva && (
                  <div className="sm:max-w-[calc(33.33%-11px)] sm:pl-14">
                    <NumField label="Demanda isenta de ICMS" required unit="kW" value={e.demandaIsenta} onChange={(v) => set('demandaIsenta', v)} error={tentou && e.demandaIsenta == null ? 'Obrigatório.' : undefined} />
                  </div>
                )}
              </div>
            )}
            <p className="mt-3 text-[12px] text-ink-3">Iluminação pública, multas e outros valores entram no total a pagar, mas não na comparação entre modalidades.</p>
          </div>
        </Secao>

        <Secao n={4} titulo="Histórico de consumo" status={<Status opcional />}
          desc="Opcional, mas recomendado: com vários meses a comparação entre modalidades fica mais confiável, porque considera a variação do consumo ao longo do ano. Meses em branco ficam de fora."
          onde="gráfico ou tabela de histórico, normalmente com os últimos 12 meses de consumo e demanda.">
          <div className="flex items-center gap-3">
            <Switch id="hist" label="Incluir histórico" checked={e.usarHistorico} onCheckedChange={(v) => set('usarHistorico', v)} />
            <label htmlFor="hist" className="text-sm">Incluir histórico dos meses anteriores</label>
          </div>
          {e.usarHistorico && !e.dataRef && (
            <p className="mt-4 rounded bg-sunken px-3 py-2.5 text-[13px] text-ink-2">Informe a data de referência (etapa 1) para listar os meses do histórico.</p>
          )}
          {e.usarHistorico && !!e.dataRef && (
            <div className="mt-4 overflow-x-auto rounded border border-line">
              <table className="w-full min-w-[560px] text-sm">
                <caption className="sr-only">Histórico mensal</caption>
                <thead className="bg-sunken text-left text-[12px] text-ink-2">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Mês</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Consumo P (kWh)</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Consumo FP (kWh)</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Dem. P (kW)</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Dem. FP (kW)</th>
                  </tr>
                </thead>
                <tbody>
                  {e.historico.map((m, i) => ({ m, i })).reverse().map(({ m, i }) => (
                    <tr key={m.ref} className="border-t border-line">
                      <th scope="row" className="num px-3 py-1.5 text-left font-normal text-ink-2">{mesLabel(m.ref)}</th>
                      {(['consumoP', 'consumoFP', 'demandaP', 'demandaFP'] as const).map((k) => (
                        <td key={k} className="px-1.5 py-1">
                          <input aria-label={`${k} ${mesLabel(m.ref)}`} inputMode="decimal" placeholder="—" defaultValue={toStr(m[k])}
                            onChange={(ev) => setHist(i, k, parseNum(ev.target.value))}
                            className="num h-9 w-full rounded bg-transparent px-2 text-right placeholder:text-ink-3 hover:bg-sunken focus:bg-sunken" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Secao>
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <Card>
          <CardHeader className="rounded-t-lg bg-tint-energia"><p className="eyebrow !text-brand-eyebrow">Resumo</p></CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              <dt className="text-ink-3">Distribuidora</dt><dd className="text-right">{e.distribuidora}</dd>
              <dt className="text-ink-3">Subgrupo</dt><dd className="text-right">{e.subgrupo}</dd>
              <dt className="text-ink-3">Modalidade</dt><dd className="flex justify-end"><ModalidadeTag m={e.modalidadeAtual} className="font-normal" /></dd>
              <dt className="text-ink-3">Referência</dt><dd className="num text-right">{e.mesAtual.ref ? mesAno(e.mesAtual.ref) : '—'}</dd>
              <dt className="text-ink-3">Meses na análise</dt><dd className="num text-right">{1 + (e.usarHistorico ? mesesHist : 0)}</dd>
            </dl>
            <div className="tint-energia flex gap-2 rounded p-3 text-[12px] text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>Meses sem leitura aparecem como “—” e ficam fora das somas e médias.</p>
            </div>
            {erro && <p role="alert" className="text-[13px] text-bad">{erro}</p>}
            {tentou && (faltaConsumo || faltaObrig) && <p role="alert" className="text-[13px] text-bad">Preencha os campos marcados com *.</p>}
            <Button type="submit" disabled={carregando} className="w-full">
              {carregando ? <><Loader2 className="animate-spin" /> Calculando…</> : <>Calcular fatura <ArrowRight /></>}
            </Button>
            <p className="text-[12px] leading-relaxed text-ink-3">Depois de calcular, você confere a fatura recalculada item a item com a sua conta e, em seguida, vê a comparação entre modalidades.</p>
          </CardContent>
        </Card>
      </aside>
    </form>
  )
}
