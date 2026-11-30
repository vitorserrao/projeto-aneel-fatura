import { Fragment } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { horasPonta, NOME_BANDEIRA, NOME_MODALIDADE, type Bandeira, type Entrada, type ItemFatura, type Resultado } from '@/data/simulador'
import { brl, int, kw, kwh, mesAno, pct, tarifaKw, tarifaKwh } from '@/lib/format'
import { ModalidadeTag } from '@/screens/shared'
import { ContratoDemanda, PerfilConsumo } from '@/screens/Analises'

const corItem = (i: ItemFatura) =>
  i.grupo === 'ultrapassagem' ? 'var(--bad)' : i.grupo === 'bandeira' ? 'var(--brand-eyebrow)' : i.grupo === 'reativo' ? 'var(--ink-2)' : i.grupo === 'demanda' ? 'var(--demanda)' : i.posto === 'ponta' ? 'var(--ponta)' : i.posto === 'fponta' ? 'var(--fponta)' : 'var(--ink-3)'
const COR_BANDEIRA: Record<Bandeira, string> = { verde: '#2f9e44', amarela: '#f2b705', vermelha1: '#e03131', vermelha2: '#a61e1e', escassez: '#5c1010' }
const porPotencia = (i: ItemFatura) => i.unidade === 'kW' || i.unidade === 'kvar'
const unidadeTarifa = (i: ItemFatura) => `R$/${i.unidade}`
const fmtTarifa = (i: ItemFatura, v: number) => (porPotencia(i) ? tarifaKw(v) : tarifaKwh(v))

export function TelaFatura({ entrada, resultado, onVoltar, onAvancar }: { entrada: Entrada; resultado: Resultado; onVoltar: () => void; onAvancar: () => void }) {
  const f = resultado.fatura
  const m = entrada.mesAtual
  const hp = horasPonta(f.ref)
  const consumoTotal = (m.consumoP ?? 0) + (m.consumoFP ?? 0)
  const ultrap = f.itens.filter((i) => i.grupo === 'ultrapassagem')

  const comp = [
    { nome: 'Demanda', valor: f.itens.filter((i) => i.grupo === 'demanda').reduce((s, i) => s + i.valor, 0), cor: 'var(--demanda)' },
    { nome: 'Consumo ponta', valor: f.itens.filter((i) => i.grupo === 'consumo' && i.posto === 'ponta').reduce((s, i) => s + i.valor, 0), cor: 'var(--ponta)' },
    { nome: 'Consumo fora ponta', valor: f.itens.filter((i) => i.grupo === 'consumo' && i.posto !== 'ponta').reduce((s, i) => s + i.valor, 0), cor: 'var(--fponta)' },
    { nome: 'Ultrapassagem', valor: ultrap.reduce((s, i) => s + i.valor, 0), cor: 'var(--bad)' },
    { nome: 'Bandeira', valor: f.itens.filter((i) => i.grupo === 'bandeira').reduce((s, i) => s + i.valor, 0), cor: 'var(--brand-eyebrow)' },
    { nome: 'Reativo excedente', valor: f.itens.filter((i) => i.grupo === 'reativo').reduce((s, i) => s + i.valor, 0), cor: 'var(--ink-2)' },
  ].filter((c) => c.valor > 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Etapa 2 de 3</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Fatura calculada</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-2">Recalculada item a item na modalidade atual, para conferir com a fatura real antes de comparar.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        {/* Documento */}
        <Card className="min-w-0 overflow-hidden">
          <div className="grid gap-4 border-b border-line p-5 sm:grid-cols-[1fr_auto]">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <div><dt className="eyebrow">Distribuidora</dt><dd className="mt-1 font-medium">{entrada.distribuidora}</dd></div>
              <div><dt className="eyebrow">Subgrupo</dt><dd className="mt-1 font-medium">{entrada.subgrupo}</dd></div>
              <div><dt className="eyebrow">Modalidade</dt><dd className="mt-1"><ModalidadeTag m={f.modalidade} /></dd></div>
              <div><dt className="eyebrow">Referência</dt><dd className="num mt-1 font-medium">{mesAno(f.ref)}</dd></div>
              <div><dt className="eyebrow">Grupo</dt><dd className="mt-1 font-medium">{entrada.grupo}</dd></div>
              <div className="sm:col-span-3"><dt className="eyebrow">Bandeira</dt><dd className="mt-1 flex items-center gap-2 font-medium">{entrada.bandeiraModo === 'manual'
                ? <><span aria-hidden className="size-2.5 rounded-full" style={{ background: COR_BANDEIRA[entrada.bandeiraEscolhida ?? 'verde'] }} />{NOME_BANDEIRA[entrada.bandeiraEscolhida ?? 'verde']} <span className="font-normal text-ink-3">(escolhida)</span></>
                : <><span aria-hidden className="size-2.5 rounded-full" style={{ background: COR_BANDEIRA[resultado.bandeiraAtiva ?? 'verde'] }} />{NOME_BANDEIRA[resultado.bandeiraAtiva ?? 'verde']} <span className="font-normal text-ink-3">(automática)</span></>}</dd></div>
            </dl>
            <div className="self-start rounded-lg bg-tint-energia px-5 py-3.5 text-ink sm:min-w-[220px] sm:text-right">
              <p className="eyebrow !text-brand-eyebrow">Total a pagar</p>
              <p className="num mt-1 text-2xl font-semibold">{brl(f.totalAPagar)}</p>
            </div>
          </div>

          {/* Celular: lista empilhada, sem rolagem lateral */}
          <ul className="divide-y divide-line text-sm sm:hidden">
            {f.itens.map((i) => (
              <li key={i.descricao} className="flex items-start justify-between gap-3 px-5 py-3">
                <div>
                  <p className="flex items-center gap-2">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: corItem(i) }} />
                    {i.grupo === 'ultrapassagem' && <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-bad" />}
                    {i.descricao}
                  </p>
                  <p className="num mt-0.5 text-[12px] text-ink-3">{int(i.quantidade)} {i.unidade} × {fmtTarifa(i, i.tarifaComTributos)} {unidadeTarifa(i)}</p>
                </div>
                <p className="num shrink-0 font-medium">{brl(i.valor)}</p>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t-2 border-ink px-5 py-3 text-[13px] sm:hidden">
            <dt className="text-ink-2">Subtotal sem tributos</dt><dd className="num text-right">{brl(f.subtotalSemTributos)}</dd>
            <dt className="text-ink-2">PIS ({pct(entrada.pis)})</dt><dd className="num text-right">{brl(f.pis)}</dd>
            <dt className="text-ink-2">COFINS ({pct(entrada.cofins)})</dt><dd className="num text-right">{brl(f.cofins)}</dd>
            <dt className="text-ink-2">ICMS ({pct(entrada.icms)})</dt><dd className="num text-right">{brl(f.icms)}</dd>
            <dt className="pt-1.5 font-medium">Total da energia</dt><dd className="num pt-1.5 text-right font-medium">{brl(f.total)}</dd>
            {f.lancamentos.map((l) => <Fragment key={l.descricao}><dt className="text-ink-2">{l.descricao}</dt><dd className="num text-right">{brl(l.valor)}</dd></Fragment>)}
            <dt className="pt-1.5 font-semibold">Total a pagar</dt><dd className="num pt-1.5 text-right text-base font-semibold">{brl(f.totalAPagar)}</dd>
          </dl>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[720px] text-sm">
              <caption className="sr-only">Itens da fatura</caption>
              <thead>
                <tr className="text-left text-[12px] text-ink-3">
                  <th scope="col" className="px-5 py-2.5 font-medium">Item</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Quantidade</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Tarifa s/ tributos</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-right font-medium">Tarifa c/ tributos</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody>
                {f.itens.map((i) => (
                  <tr key={i.descricao} className="border-t border-line">
                    <th scope="row" className="px-5 py-2.5 text-left font-normal">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: corItem(i) }} />
                        {i.grupo === 'ultrapassagem' && <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-bad" />}
                        {i.descricao}
                      </span>
                    </th>
                    <td className="num whitespace-nowrap px-3 py-2.5 text-right">{int(i.quantidade)} <span className="text-ink-3">{i.unidade}</span></td>
                    <td className="num whitespace-nowrap px-3 py-2.5 text-right text-ink-2">{fmtTarifa(i, i.tarifa)} <span className="text-[11px] text-ink-3">{unidadeTarifa(i)}</span></td>
                    <td className="num whitespace-nowrap px-3 py-2.5 text-right text-ink-2">{fmtTarifa(i, i.tarifaComTributos)}</td>
                    <td className="num whitespace-nowrap px-5 py-2.5 text-right font-medium">{brl(i.valor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-ink text-[13px]">
                <tr><th scope="row" colSpan={4} className="px-5 pt-3 text-left font-normal text-ink-2">Subtotal sem tributos</th><td className="num px-5 pt-3 text-right">{brl(f.subtotalSemTributos)}</td></tr>
                <tr><th scope="row" colSpan={4} className="px-5 pt-1.5 text-left font-normal text-ink-2">PIS ({pct(entrada.pis)})</th><td className="num px-5 pt-1.5 text-right">{brl(f.pis)}</td></tr>
                <tr><th scope="row" colSpan={4} className="px-5 pt-1.5 text-left font-normal text-ink-2">COFINS ({pct(entrada.cofins)})</th><td className="num px-5 pt-1.5 text-right">{brl(f.cofins)}</td></tr>
                <tr><th scope="row" colSpan={4} className="px-5 pt-1.5 text-left font-normal text-ink-2">ICMS ({pct(entrada.icms)})</th><td className="num px-5 pt-1.5 text-right">{brl(f.icms)}</td></tr>
                <tr><th scope="row" colSpan={4} className="px-5 pt-3 text-left font-medium">Total da energia</th><td className="num px-5 pt-3 text-right font-medium">{brl(f.total)}</td></tr>
                {f.lancamentos.map((l) => (
                  <tr key={l.descricao}><th scope="row" colSpan={4} className="px-5 pt-1.5 text-left font-normal text-ink-2">{l.descricao}</th><td className="num px-5 pt-1.5 text-right">{brl(l.valor)}</td></tr>
                ))}
                <tr><th scope="row" colSpan={4} className="px-5 py-3 text-left font-semibold">Total a pagar</th><td className="num whitespace-nowrap px-5 py-3 text-right text-base font-semibold">{brl(f.totalAPagar)}</td></tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <aside className="flex flex-col gap-4">
          {ultrap.length > 0 && (
            <div role="status" className="flex gap-3 rounded-lg border border-bad/40 bg-surface p-4 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden />
              <div>
                <p className="font-semibold">Ultrapassagem de demanda</p>
                <p className="mt-1 text-ink-2">Medida acima de 105% da contratada: {ultrap.map((u) => `${int(u.quantidade)} kW`).join(' e ')} cobrados em dobro ({brl(ultrap.reduce((s, u) => s + u.valor, 0))}).</p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader><p className="eyebrow">Composição do total</p></CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded" role="img" aria-label={comp.map((c) => `${c.nome} ${pct((c.valor / f.total) * 100)}`).join(', ')}>
                {comp.map((c) => <div key={c.nome} style={{ width: `${(c.valor / f.total) * 100}%`, background: c.cor }} title={`${c.nome}: ${brl(c.valor)}`} />)}
              </div>
              <ul className="flex flex-col gap-1.5 text-[13px]">
                {comp.map((c) => (
                  <li key={c.nome} className="flex items-center gap-2">
                    <span aria-hidden className="size-2.5 rounded-sm" style={{ background: c.cor }} />
                    <span className="flex-1 text-ink-2">{c.nome}</span>
                    <span className="num">{pct((c.valor / f.total) * 100)}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><p className="eyebrow">Indicadores do mês</p></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
                <dt className="text-ink-2">Consumo total</dt><dd className="num text-right">{kwh(consumoTotal)}</dd>
                <dt className="text-ink-2">Participação da ponta</dt><dd className="num text-right">{pct(consumoTotal ? ((m.consumoP ?? 0) / consumoTotal) * 100 : null)}</dd>
                <dt className="text-ink-2">Custo médio</dt><dd className="num text-right">{consumoTotal ? `R$ ${tarifaKwh(f.total / consumoTotal)}/kWh` : '—'}</dd>
                <dt className="text-ink-2">Horas de ponta</dt><dd className="num text-right">{hp ? `${hp.hp} h` : '—'}</dd>
                <dt className="text-ink-2">Demanda média na ponta (Ep/hp)</dt><dd className="num text-right">{hp && m.consumoP != null ? kw(m.consumoP / hp.hp) : '—'}</dd>
              </dl>
            </CardContent>
          </Card>
        </aside>
      </div>


      <PerfilConsumo a={resultado.analise} />
      {entrada.grupo === 'A' && entrada.modalidadeAtual !== 'optante' && resultado.analise.contratada != null && resultado.analise.curva.length > 0 && <ContratoDemanda a={resultado.analise} />}

      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <Button variant="outline" onClick={onVoltar}><ArrowLeft /> Editar dados</Button>
        {resultado.modalidades.length > 0 && <Button onClick={onAvancar}>Comparar modalidades <ArrowRight /></Button>}
      </div>
      <p className="sr-only">Modalidade {NOME_MODALIDADE[f.modalidade]}</p>
    </div>
  )
}
