/**
 * Adaptador: leva o formulário do protótipo (Entrada) à API FastAPI do projeto e devolve os
 * mesmos tipos que as telas já usam (Resultado). Nenhuma tarifa é calculada aqui: cada valor em
 * reais vem do motor (POST /api/calculo/fatura, /planejamento/comparar, /epi/calcular), com as
 * tarifas do banco. O que o front faz é montar pedidos, casar linhas e somar o que a API devolveu.
 *
 * Indicadores que derivam só da entrada (participação da ponta, fator de carga, demanda ociosa)
 * são calculados aqui, como previsto em IMPLEMENTACAO.md.
 */
import { DEFAULT_FORM } from '@/legacy/lib/formPadrao'
import { BandeiraOpcao, BandeirasApi, MesHistorico, PlanejamentoApi, listarBandeiras } from '@/legacy/lib/api'
import { Analise as AnaliseApi, calcularEpiAnalise, executarAnalise } from '@/legacy/lib/analise'
import { FaturaModalidade, LinhaDetalhada, ModApi, calcularFaturaModalidade, detalharLinhas, resumoTributos } from '@/legacy/lib/cenarios'
import { ResultadoSeries, calcularCurva, calcularSeries, mesesBase, pontosCurva } from '@/legacy/lib/series'
import { chaveLinha, rotuloLinha } from '@/legacy/lib/rotulos'
import { validarFormulario } from '@/legacy/lib/validacao'
import type { InvoiceFormData, TariffModalidade } from '@/legacy/types/energy'
import {
  type Analise, type Bandeira, type Composicao, type Entrada, type Fatura, type ItemFatura, type Mes, type MesPerfil, type Modalidade, type Resultado, type ResultadoModalidade,
  MODALIDADES, NOME_MODALIDADE,
} from './tipos'

const API_MOD: Record<Modalidade, ModApi> = { azul: 'Azul', verde: 'Verde', optante: 'Optante B' }
const PERDAS = 0.03
const F2 = (v: number) => Math.round(v * 100) / 100

/* ------------------------------------------------------------------ */
/* Bandeira tarifária (GET /api/bandeiras)                              */
/* ------------------------------------------------------------------ */

/** Nome da API ("Vermelha P1") → id do protótipo. */
export function bandeiraDaApi(nome: string): Bandeira {
  const n = nome.toLowerCase()
  if (n.includes('escassez')) return 'escassez'
  if (n.includes('vermelha') && n.includes('2')) return 'vermelha2'
  if (n.includes('vermelha')) return 'vermelha1'
  if (n.includes('amarela')) return 'amarela'
  return 'verde'
}

export interface DadosBandeira {
  ativa: Bandeira | null
  /** Adicional em R$/kWh por bandeira, como está no banco para a competência. */
  adicional: Partial<Record<Bandeira, number>>
  opcoes: BandeiraOpcao[]
}

const cacheBandeira = new Map<string, Promise<DadosBandeira>>()

/** Bandeira vigente e adicionais da competência (AAAA-MM-DD). Guarda o resultado por mês. */
export function carregarBandeiras(dataRef: string): Promise<DadosBandeira> {
  const chave = dataRef.slice(0, 7)
  let p = cacheBandeira.get(chave)
  if (!p) {
    p = listarBandeiras(`${chave}-15`).then((r: BandeirasApi) => {
      const adicional: Partial<Record<Bandeira, number>> = {}
      for (const o of r.opcoes) adicional[bandeiraDaApi(o.bandeira)] = o.valor_kwh
      return { ativa: r.ativa ? bandeiraDaApi(r.ativa) : null, adicional, opcoes: r.opcoes }
    })
    p.catch(() => cacheBandeira.delete(chave))
    cacheBandeira.set(chave, p)
  }
  return p
}

/* ------------------------------------------------------------------ */
/* Entrada (protótipo) → InvoiceFormData (motor)                        */
/* ------------------------------------------------------------------ */

const num = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? 0 : v)
const maxOuNulo = (a: number | null, b: number | null) => (a == null && b == null ? null : Math.max(a ?? 0, b ?? 0))
const vir = (v: number) => String(v).replace('.', ',')
const dataBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const ym = (ref: string) => ref.slice(0, 7)

/** Meses da entrada (histórico + mês de referência), do mais antigo ao mais recente. */
export function mesesDaEntrada(e: Entrada): Mes[] {
  const ref = ym(e.mesAtual.ref || e.dataRef)
  const lista = [...(e.usarHistorico ? e.historico : []).filter((m) => ym(m.ref) !== ref), { ...e.mesAtual, ref }]
  return lista.sort((a, b) => a.ref.localeCompare(b.ref))
}

/** Texto do histórico no formato do motor: "MM/AAAA; dem P; dem FP; cons P; cons FP". Mês sem leitura fica de fora. */
function historicoTexto(e: Entrada): string {
  if (!e.usarHistorico) return ''
  const ref = ym(e.mesAtual.ref || e.dataRef)
  return e.historico
    .filter((m) => ym(m.ref) !== ref && m.consumoP != null && m.consumoFP != null && (m.demandaP != null || m.demandaFP != null))
    .map((m) => {
      const mm = `${m.ref.slice(5, 7)}/${m.ref.slice(0, 4)}`
      const cons = [vir(m.consumoP as number), vir(m.consumoFP as number)]
      const dem = m.demandaP != null && m.demandaFP != null ? [vir(m.demandaP), vir(m.demandaFP)] : [vir((m.demandaFP ?? m.demandaP) as number)]
      return [mm, ...dem, ...cons].join('; ')
    })
    .join('\n')
}

/** Entrada → formulário do motor. CIP, multas e outros ficam fora do motor (são lançamentos). */
export function paraForm(e: Entrada, band: DadosBandeira | null): InvoiceFormData {
  const m = e.mesAtual
  const a = e.avancado
  const mod: TariffModalidade = e.grupo === 'B' ? 'convencional' : e.modalidadeAtual === 'optante' ? 'optante_b' : e.modalidadeAtual
  const dMed = maxOuNulo(m.demandaP, m.demandaFP)
  const f: InvoiceFormData = {
    ...DEFAULT_FORM,
    distribuidora: e.distribuidora,
    subgrupo: e.subgrupo,
    dataReferencia: dataBr(e.dataRef),
    modalidadeAtual: mod,
    bandeiraAutomatica: e.bandeiraModo === 'auto',
    bandeira: e.bandeiraEscolhida === 'escassez' ? 'vermelha2' : e.bandeiraEscolhida,
    // Escassez hídrica não existe no motor (vai como Vermelha P2); o valor em R$/kWh é o da própria Escassez (0,142 na base).
    bandeiraManualRkwh: e.bandeiraModo === 'manual' ? (band?.adicional[e.bandeiraEscolhida] ?? (e.bandeiraEscolhida === 'escassez' ? 0.142 : null)) : null,
    consumoPonta: m.consumoP,
    consumoForaPonta: m.consumoFP,
    consumoIntermediario: null,
    demandaMedida: mod === 'verde' || mod === 'optante_b' ? dMed : null,
    demandaContratada: mod === 'verde' || mod === 'optante_b' ? e.demandaContratadaFP : null,
    // Verde também guarda a medida por posto: o mês de referência entra no planejamento por posto.
    demandaPontaKw: mod === 'azul' || mod === 'verde' ? m.demandaP : null,
    demandaForaPontaKw: mod === 'azul' || mod === 'verde' ? m.demandaFP : null,
    demandaContratadaPontaKw: mod === 'azul' ? e.demandaContratadaP : null,
    demandaContratadaForaPontaKw: mod === 'azul' ? e.demandaContratadaFP : null,
    demandaIsentaIcmsAtiva: e.demandaIsentaAtiva && (mod === 'verde' || mod === 'azul'),
    demandaIsentaIcms: num(e.demandaIsenta),
    // CIP, multas e créditos entram só no total a pagar (adaptador), nunca na comparação.
    outrosValores: 0,
    cipCosip: 0,
    percentualConsumoMesAnterior: num(a.percentualMesAnterior) / 100,
    opexMensal: e.epiModo === 'avancado' ? num(e.opex) : 0,
    capex: e.epiModo === 'avancado' ? num(e.capex) : 0,
    horizonteMeses: a.horizonteMeses && a.horizonteMeses > 0 ? a.horizonteMeses : 60,
    encargosAcl: e.epiModo === 'avancado' ? e.encargos : null,
    totalFatura: a.totalFatura,
    retencoesCreditos: a.retencoes,
    historico12: historicoTexto(e),
    buscarReativoAuto: a.reativoAuto,
    tarifaReativoEnergia: num(a.tarifaReativoEnergia),
    tarifaReativoDemanda: num(a.tarifaReativoDemanda),
    consumoReativoPonta: num(m.uferP),
    consumoReativoForaPonta: num(m.uferFP),
    demandaReativaPonta: num(m.dmcrP),
    demandaReativaForaPonta: num(m.dmcrFP),
    reativoEnergiaCapacitiva: num(a.capEnergiaKvarh),
    reativoDemandaCapacitiva: num(a.capDemandaKvar),
    tributarReativos: e.tributarReativo,
    aplicarTributos: e.aplicarTributos,
    pis: e.pis,
    cofins: e.cofins,
    icms: e.icms,
    tipoIcms: e.tipoIcms,
    arredondarCentavos: a.arredondar,
    atividade: a.atividade,
    tipoLigacao: a.tipoLigacao,
    prePagamento: a.prePagamento,
    potenciaTransformadoresKva: demandaMaxima(e) != null && (demandaMaxima(e) as number) <= LIMITE_OPTANTE_KVA ? LIMITE_OPTANTE_KVA : null,
    cooperativaEletrificacaoRural: a.cooperativa,
    hotelariaTurismo: a.hotelaria,
    cargaRefletoresKw: num(a.refletoresKw),
    cargaInstaladaTotalKw: num(a.cargaInstaladaKw),
  }
  return f
}

/* ------------------------------------------------------------------ */
/* Fatura da etapa 2                                                    */
/* ------------------------------------------------------------------ */

const RE_TARIFA = /^(TE|TUSD) (ENERGIA|DEMANDA) (.+?)( ISENTA ICMS)?( \((mês anterior|mês atual)\))?$/
const nomePosto = (p: string) => (/FORA/i.test(p) ? 'fora ponta' : /INTERMEDI/i.test(p) ? 'intermediário' : 'ponta')
const postoDe = (chave: string): 'ponta' | 'fponta' | undefined => (/FORA.?PONTA/i.test(chave) ? 'fponta' : /PONTA/i.test(chave) ? 'ponta' : undefined)

type GrupoItem = ItemFatura['grupo']

/** Nome da linha no estilo do protótipo ("Consumo TUSD ponta", "Demanda ponta"…). */
function nomeItem(chave: string, modalidade: string, grupo: GrupoItem, rotulo: string): string {
  const m = RE_TARIFA.exec(chave)
  if (!m) return grupo === 'bandeira' ? 'Adicional de bandeira' : rotulo
  const [, comp, grandeza, posto, isenta, , rateio] = m
  const sufixo = rateio ? ` (${rateio})` : ''
  if (grandeza === 'ENERGIA') return `Consumo ${comp} ${nomePosto(posto)}${sufixo}`
  const base = modalidade.trim().toLowerCase() === 'verde' ? 'Demanda' : `Demanda ${nomePosto(posto)}`
  return `${base}${isenta ? ' isenta de ICMS' : ''}${sufixo}`
}

function grupoDe(rotuloGrupo: string, chave: string, categoria: string): GrupoItem | null {
  if (categoria.toUpperCase() === 'ULTRAPASSAGEM' || chave.startsWith('Ultrapassagem')) return 'ultrapassagem'
  if (rotuloGrupo === 'Demanda') return 'demanda'
  if (rotuloGrupo === 'Energia') return 'consumo'
  if (rotuloGrupo === 'Bandeira') return 'bandeira'
  if (rotuloGrupo === 'Reativos') return 'reativo'
  return null // CIP/outros: não são itens de tarifa
}

/** A API devolve energia em MWh e tarifa em R$/MWh; a tela mostra kWh e R$/kWh. */
function unidadeEscala(u: string): { unidade: ItemFatura['unidade']; k: number } {
  if (u === 'MWh') return { unidade: 'kWh', k: 1000 }
  if (u === 'MVArh') return { unidade: 'kvarh', k: 1000 }
  if (u === 'kVAr') return { unidade: 'kvar', k: 1 }
  if (u === 'kWh') return { unidade: 'kWh', k: 1 }
  return { unidade: 'kW', k: 1 }
}

function itensDe(fm: FaturaModalidade): ItemFatura[] {
  const out: ItemFatura[] = []
  const vistos = new Map<string, number>()
  fm.linhas.forEach((l, i) => {
    const cat = fm.com.linhas[i]?.categoria ?? ''
    const r = rotuloLinha(l.descricao, fm.com.modalidade, cat)
    const grupo = grupoDe(r.grupo, r.chave, cat)
    if (!grupo || Math.abs(l.valor) < 0.005) return
    const { unidade, k } = unidadeEscala(r.unidade)
    let descricao = nomeItem(chaveLinha(l.descricao), fm.com.modalidade, grupo, r.rotulo)
    if (grupo === 'ultrapassagem') descricao = r.rotulo.replace('Ultrapassagem de demanda', 'Ultrapassagem')
    const n = (vistos.get(descricao) ?? 0) + 1
    vistos.set(descricao, n)
    if (n > 1) descricao = `${descricao} (${n})`
    out.push({
      descricao,
      posto: grupo === 'demanda' && fm.com.modalidade.trim().toLowerCase() === 'verde' ? undefined : postoDe(r.chave),
      quantidade: l.quantidade * k,
      unidade,
      tarifa: (l.tarifaSem ?? l.tarifaCom) / k,
      tarifaComTributos: l.tarifaCom / k,
      valor: l.valor,
      grupo,
    })
  })
  return out
}

function faturaDe(fm: FaturaModalidade, form: InvoiceFormData, e: Entrada): Fatura {
  const itens = itensDe(fm)
  const trib = resumoTributos(fm.linhas, form)
  const total = itens.reduce((s, i) => s + i.valor, 0)
  const lanc = ([['Contribuição de iluminação pública (CIP)', e.cip], ['Multas e juros', e.multas], ['Outros (créditos/descontos)', e.outros]] as const)
    .filter(([, v]) => v != null && v !== 0)
    .map(([descricao, v]) => ({ descricao, valor: v as number }))
  const subtotal = fm.linhas.filter((l) => Math.abs(l.valor) >= 0.005).reduce((s, l) => s + (l.valorSem ?? l.valor), 0)
  return {
    modalidade: e.modalidadeAtual,
    ref: ym(e.mesAtual.ref || e.dataRef),
    itens,
    subtotalSemTributos: subtotal,
    pis: trib.pis,
    cofins: trib.cofins,
    icms: trib.icms,
    total,
    lancamentos: lanc,
    totalAPagar: total + lanc.reduce((s, l) => s + l.valor, 0),
  }
}

/* ------------------------------------------------------------------ */
/* Composição (TUSD demanda / TUSD consumo / TE / bandeira / reativo / tributos) */
/* ------------------------------------------------------------------ */

const compVazia = (): Composicao => ({ tusdDem: 0, tusdCons: 0, te: 0, bandeira: 0, reativo: 0, tributos: 0 })

function somaComposicao(acc: Composicao, linhas: LinhaDetalhada[], modalidadeApi: string) {
  for (const l of linhas) {
    const r = rotuloLinha(l.descricao, modalidadeApi, '')
    const liquido = l.valorSem ?? l.valor
    if (r.grupo === 'Demanda') acc.tusdDem += liquido
    else if (r.grupo === 'Energia') { if (r.componente === 'TE') acc.te += liquido; else acc.tusdCons += liquido }
    else if (r.grupo === 'Bandeira') acc.bandeira += liquido
    else if (r.grupo === 'Reativos') acc.reativo += liquido
    else continue
    acc.tributos += l.valor - liquido
  }
}

/* ------------------------------------------------------------------ */
/* Indicadores que derivam só da entrada                               */
/* ------------------------------------------------------------------ */

const horasDoMes = (ref: string) => { const [a, m] = ref.split('-').map(Number); return new Date(a, m, 0).getDate() * 24 }
const mediaDe = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }

function perfilDe(meses: Mes[]): MesPerfil[] {
  return meses.map((m) => {
    const ok = m.consumoP != null && m.consumoFP != null
    const tot = ok ? (m.consumoP as number) + (m.consumoFP as number) : null
    const dmax = maxOuNulo(m.demandaP, m.demandaFP)
    return {
      ref: m.ref, consumoP: m.consumoP, consumoFP: m.consumoFP,
      pontaPct: tot ? ((m.consumoP as number) / tot) * 100 : null,
      fc: tot != null && dmax ? tot / (dmax * horasDoMes(m.ref)) : null,
      demMed: dmax,
    }
  })
}

/* ------------------------------------------------------------------ */
/* Resultado                                                            */
/* ------------------------------------------------------------------ */

interface Mensal { ref: string; total: number | null; linhas: LinhaDetalhada[] | null }

const tarifaSemDe = (linhas: LinhaDetalhada[] | undefined, chave: string): number | null => {
  const l = linhas?.find((x) => chaveLinha(x.descricao) === chave)
  return l ? (l.tarifaSem ?? l.tarifaCom) : null
}

function equilibrioDe(e: Entrada, a: AnaliseApi, plano: PlanejamentoApi | null): Analise['equilibrio'] {
  const verde = a.modalidades.find((m) => m.modalidade === 'Verde')?.atual?.linhas
  const azul = a.modalidades.find((m) => m.modalidade === 'Azul')?.atual?.linhas
  const dAzul = tarifaSemDe(azul, 'TUSD DEMANDA PONTA')
  const eV = [tarifaSemDe(verde, 'TUSD ENERGIA PONTA'), tarifaSemDe(verde, 'TE ENERGIA PONTA')]
  const eA = [tarifaSemDe(azul, 'TUSD ENERGIA PONTA'), tarifaSemDe(azul, 'TE ENERGIA PONTA')]
  const dp = e.mesAtual.demandaP
  const base = { dpEqApi: plano?.equilibrio?.dp_eq ?? null, mensagemApi: plano?.equilibrio?.mensagem ?? null }
  if (dAzul == null || eV.includes(null) || eA.includes(null)) return { pontos: [], hEq: 0, hUnidade: null, dp, ...base }
  // R$/MWh → R$/kWh; parcela de ponta, sem tributos (tarifas devolvidas pela API)
  const cV = ((eV[0] as number) + (eV[1] as number)) / 1000
  const cA = ((eA[0] as number) + (eA[1] as number)) / 1000
  const hEq = cV > cA ? dAzul / (cV - cA) : 0
  const pontos = dp && hEq > 0 ? Array.from({ length: 33 }, (_, i) => { const h = i * 5; const ep = h * dp; return { h, verde: ep * cV, azul: dp * dAzul + ep * cA } }) : []
  const hUnidade = dp && e.mesAtual.consumoP != null ? e.mesAtual.consumoP / dp : null
  return { pontos, hEq, hUnidade, dp, ...base }
}

/** Preço de indiferença: série mensal e valor do período, da API. */
async function epiDe(form: InvoiceFormData, e: Entrada, plano: PlanejamentoApi | null, melhor: Modalidade, refs: string[], consumoMWh: number) {
  const nome = API_MOD[melhor]
  const pi = plano?.modalidades.find((m) => m.modalidade === nome)?.pi ?? null
  if (pi && pi.anual != null) {
    return {
      valor: pi.anual,
      aviso: null as string | null,
      mensal: refs.map((ref, i) => ({ ref, epi: pi.mensal[i] ?? null })),
    }
  }
  const ep = await calcularEpiAnalise(form, nome)
  const r = e.epiModo === 'avancado' ? (ep.comCustos ?? ep.simplificado) : ep.simplificado
  return { valor: r?.pi ?? null, aviso: ep.erro ?? r?.aviso ?? null, mensal: [] as { ref: string; epi: number | null }[], consumoMWh }
}

function montarMensal(
  e: Entrada, form: InvoiceFormData, a: AnaliseApi, series: ResultadoSeries | null, refs: string[], optante: Map<string, FaturaModalidade | null>,
): Record<Modalidade, Mensal[]> {
  const out = {} as Record<Modalidade, Mensal[]>
  for (const mod of MODALIDADES) {
    const api = API_MOD[mod]
    const mm = a.modalidades.find((x) => x.modalidade === api)
    out[mod] = refs.map((ref) => {
      if (!mm || mm.estado !== 'ok') return { ref, total: null, linhas: null }
      if (mod === 'optante') {
        const f = optante.get(ref)
        if (f) return { ref, total: f.total, linhas: f.linhas }
        if (!series && ref === ym(e.mesAtual.ref) && mm.atual) return { ref, total: mm.atual.total, linhas: mm.atual.linhas }
        return { ref, total: null, linhas: null }
      }
      const s = series?.series.find((x) => x.modalidade === api)
      if (s) {
        const j = series!.base.findIndex((b) => ym(b.data) === ref)
        if (j < 0 || s.otima[j] == null || !s.otimaFaturas[j]) return { ref, total: null, linhas: null }
        return { ref, total: s.otima[j], linhas: detalharLinhas(s.otimaFaturas[j]!, s.otimaSem[j], form) }
      }
      // Sem planejamento: só o mês de referência, com o contrato informado.
      if (ref === ym(e.mesAtual.ref) && mm.atual) return { ref, total: mm.atual.total, linhas: mm.atual.linhas }
      return { ref, total: null, linhas: null }
    })
  }
  return out
}

const LIMITE_OPTANTE_KVA = 112.5

/** Maior demanda medida (kW, ponta ou fora ponta) entre o mês de referência e o histórico informado. */
function demandaMaxima(e: Entrada): number | null {
  const v = [e.mesAtual, ...e.historico].flatMap((m) => [m.demandaP, m.demandaFP]).filter((x): x is number => x != null)
  return v.length ? Math.max(...v) : null
}

/** Texto do card do Optante B quando a modalidade não entra na comparação . */
function motivoOptante(e: Entrada, daApi: string | null): string {
  const dem = demandaMaxima(e)
  if (dem == null) return 'Sem a demanda medida (etapa 2 e histórico), não dá para verificar se a unidade pode optar pelo Grupo B. Por isso o Optante B não entra na comparação.'
  if (dem > LIMITE_OPTANTE_KVA) {
    const n = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
    return `A maior demanda medida (${n(dem)} kW) passa de ${n(LIMITE_OPTANTE_KVA)} kW, limite do Optante B. Por isso essa modalidade não se aplica.`
  }
  return daApi ?? 'Não foi possível avaliar o Optante B.'
}

/** Chama o motor e monta o Resultado que as telas esperam. */
export async function simular(e: Entrada): Promise<Resultado> {
  const band = await carregarBandeiras(e.dataRef).catch(() => null)
  const form = paraForm(e, band)
  const pend = validarFormulario(form)
  if (pend.length) throw new Error(`Falta preencher: ${pend.join('; ')}.`)

  const a = await executarAnalise(form, band?.opcoes ?? null)
  const fatura = faturaDe(a.faturaAtual, form, e)
  const avisos: string[] = []
  for (const n of a.notas) if (!avisos.includes(n.mensagem)) avisos.push(n.mensagem)
  if (a.planejamentoErro) avisos.push(`Planejamento anual indisponível: ${a.planejamentoErro}`)
  avisos.push(...a.avisosPlanejamento)

  const mesesEnt = mesesDaEntrada(e)
  const refs = mesesEnt.map((m) => ym(m.ref))
  const grupoB = e.grupo === 'B'
  const consumoRef = (e.mesAtual.consumoP ?? 0) + (e.mesAtual.consumoFP ?? 0)

  // Grupo B: só a fatura (a comparação Azul × Verde × Optante vale para o Grupo A).
  if (grupoB) {
    return {
      fatura, modalidades: [], melhor: e.modalidadeAtual, economiaVsAtual: 0,
      epi: { valor: null, consumoMWh: consumoRef / 1000, perdas: PERDAS, modo: e.epiModo },
      analise: analiseVazia(e, mesesEnt), bandeiraAtiva: band?.ativa ?? null, avisos, conferencia: conferenciaDe(e, a),
    }
  }

  // Séries mês a mês (Verde e Azul) a partir do planejamento da API
  let series: ResultadoSeries | null = null
  if (a.planejamento && a.mesesPlanejamento.length > 0) {
    series = await calcularSeries(form, a.planejamento, a.mesesPlanejamento)
    for (const c of series.conferencias) if (!c.ok) avisos.push(`${c.modalidade}: soma dos meses difere do planejamento em R$ ${c.diferenca.toFixed(2)} (${c.cenario === 'otima' ? 'demanda ótima' : 'contrato atual'}).`)
    for (const er of series.erros) avisos.push(er)
  }

  // Optante B mês a mês (mesmo pedido do planejamento: só consumo, bandeira da competência)
  const optante = new Map<string, FaturaModalidade | null>()
  const optA = a.modalidades.find((m) => m.modalidade === 'Optante B')
  if (optA?.estado === 'ok' && a.mesesPlanejamento.length > 1) {
    const rs = await Promise.all(a.mesesPlanejamento.map(async (mh: MesHistorico) => {
      const f: InvoiceFormData = {
        ...form, dataReferencia: dataBr(mh.data_referencia), consumoPonta: mh.e_ponta_kwh, consumoForaPonta: mh.e_fora_ponta_kwh,
        bandeiraAutomatica: true, bandeiraManualRkwh: null, consumoReativoPonta: 0, consumoReativoForaPonta: 0, demandaReativaPonta: 0, demandaReativaForaPonta: 0,
        reativoEnergiaCapacitiva: 0, reativoDemandaCapacitiva: 0, percentualConsumoMesAnterior: 0, arredondarCentavos: false,
      }
      try { return [ym(mh.data_referencia), await calcularFaturaModalidade(f, 'Optante B', 'atual', null, band?.opcoes ?? null)] as const } catch { return [ym(mh.data_referencia), null] as const }
    }))
    for (const [r, f] of rs) optante.set(r, f)
  }

  const mensal = montarMensal(e, form, a, series, refs, optante)
  const modalidades: ResultadoModalidade[] = MODALIDADES.map((mod) => {
    const mm = a.modalidades.find((x) => x.modalidade === API_MOD[mod])
    const ms = mensal[mod]
    const validos = ms.filter((x) => x.total != null)
    const comp = compVazia()
    for (const x of ms) if (x.linhas) somaComposicao(comp, x.linhas, API_MOD[mod])
    const c = mm?.contratoOtimo ?? null
    return {
      modalidade: mod,
      meses: ms.map((x) => ({ ref: x.ref, total: x.total })),
      total: validos.reduce((s, x) => s + (x.total as number), 0),
      mesesConsiderados: validos.length,
      demandaSugerida: c && 'unica' in c ? { p: null, fp: c.unica } : c ? { p: c.ponta, fp: c.fora } : { p: null, fp: null },
      tusdSemTributos: comp.tusdDem + comp.tusdCons,
      energiaSemTributos: comp.te + comp.bandeira,
      estado: mm?.estado ?? 'indisponivel',
      motivo: mod === 'optante' && (mm?.estado ?? 'indisponivel') !== 'ok' ? motivoOptante(e, mm?.motivo ?? null) : (mm?.motivo ?? null),
      hipotetica: mm?.hipotetica ?? false,
    }
  })
  for (const m of modalidades) if (m.estado !== 'ok' && m.motivo) avisos.push(`${NOME_MODALIDADE[m.modalidade]}: ${m.motivo}`)

  const ok = modalidades.filter((m) => m.estado === 'ok' && m.mesesConsiderados > 0)
  const atualM = ok.find((m) => m.modalidade === e.modalidadeAtual) ?? ok[0]
  const melhorM = ok.reduce((x, y) => (y.total < x.total ? y : x), atualM)
  const melhor = melhorM.modalidade

  // Análises
  const perfil = perfilDe(mesesEnt)
  const modC: Modalidade = e.modalidadeAtual === 'optante' ? 'verde' : e.modalidadeAtual
  const contratada = e.demandaContratadaFP
  const comDem = perfil.filter((p) => p.demMed != null && p.consumoP != null)
  const ocios = contratada != null ? comDem.map((p) => Math.max(contratada - (p.demMed ?? 0), 0)) : []
  const linhaDem = fatura.itens.filter((i) => i.grupo === 'demanda')
  const tDem = (e.demandaIsentaAtiva ? linhaDem.find((i) => /isenta/.test(i.descricao)) : null)?.tarifaComTributos ?? linhaDem.find((i) => !/isenta/.test(i.descricao))?.tarifaComTributos ?? 0

  let curva: Analise['curva'] = []
  let custoAtual: number | null = null
  let otimo: Analise['otimo'] = null
  if (series && (e.modalidadeAtual === 'verde' || e.modalidadeAtual === 'azul')) {
    const s = series.series.find((x) => x.modalidade === API_MOD[modC])
    const pm = a.planejamento?.modalidades.find((x) => x.modalidade === API_MOD[modC])
    if (s) {
      const oc = s.contratoOtimo, ac = s.contratoAtual
      const dcOtima = oc ? ('unica' in oc ? oc.unica : oc.fora) : 0
      const dcAtual = ac ? ('unica' in ac ? ac.unica : ac.fora) : null
      const base = mesesBase(a.mesesPlanejamento)
      const dMax = Math.max(0, ...base.map((b) => Math.max(b.dVerde, b.dPonta, b.dFora)))
      const pts = await calcularCurva(form, base, API_MOD[modC] as 'Verde' | 'Azul', pontosCurva(dMax, dcOtima, dcAtual), oc && 'ponta' in oc ? oc.ponta : null, new Map())
      curva = pts.filter((p): p is { dc: number; custo: number } => p.custo != null).map((p) => ({ d: p.dc, custo: p.custo }))
      otimo = pm && dcOtima ? { d: dcOtima, custo: pm.custo_demanda_otimizada } : curva.length ? curva.reduce((x, y) => (y.custo < x.custo ? y : x)) : null
      custoAtual = pm ? pm.custo_contrato_atual : null
    }
  }

  const refsMes = mensal[atualM.modalidade].map((x) => x.ref)
  const difMensal = refs.map((ref, i) => {
    const base = mensal[e.modalidadeAtual][i]?.total
    const row: { ref: string; base?: number | null } & Partial<Record<Modalidade, number | null>> = { ref, base: base ?? null }
    for (const mod of MODALIDADES) if (mod !== e.modalidadeAtual) { const v = mensal[mod][i]?.total; row[mod] = v != null && base != null ? v - base : null }
    return row
  })
  const consumoPor = (mod: Modalidade) => refs.reduce((s, _r, i) => s + (mensal[mod][i].total != null ? (mesesEnt[i].consumoP ?? 0) + (mesesEnt[i].consumoFP ?? 0) : 0), 0)
  const custoKwh = Object.fromEntries(modalidades.map((m) => { const c = consumoPor(m.modalidade); return [m.modalidade, m.estado === 'ok' && c > 0 ? m.total / c : null] })) as Record<Modalidade, number | null>
  const composicao = Object.fromEntries(MODALIDADES.map((mod) => { const c = compVazia(); for (const x of mensal[mod]) if (x.linhas) somaComposicao(c, x.linhas, API_MOD[mod]); return [mod, c] })) as Record<Modalidade, Composicao>

  const consumoMWh = refsMes.reduce((s, r) => { const m = mesesEnt.find((x) => ym(x.ref) === r); return s + (mensal[melhor].find((x) => x.ref === r)?.total != null && m ? ((m.consumoP ?? 0) + (m.consumoFP ?? 0)) : 0) }, 0) / 1000
  const ep = await epiDe(form, e, a.planejamento, melhor, a.mesesPlanejamento.map((m) => ym(m.data_referencia)), consumoMWh)
  if (ep.aviso) avisos.push(`EPI: ${ep.aviso}`)

  const analise: Analise = {
    perfil, fcMedio: mediaDe(perfil.map((p) => p.fc)), pontaMedia: mediaDe(perfil.map((p) => p.pontaPct)),
    contratada, modalidadeContrato: modC,
    ociosaMediaKW: ocios.length ? ocios.reduce((x, y) => x + y, 0) / ocios.length : null,
    ociosaR$: ocios.reduce((s, x) => s + x * tDem, 0),
    mesesUltrapassagem: contratada != null ? comDem.filter((p) => (p.demMed ?? 0) > contratada * 1.05).length : 0,
    mesesComDemanda: comDem.length,
    curva, custoAtual, otimo, difMensal, custoKwh,
    equilibrio: equilibrioDe(e, a, a.planejamento),
    composicao, epiMensal: ep.mensal,
  }

  return {
    fatura, modalidades, melhor, economiaVsAtual: atualM.total - melhorM.total,
    epi: { valor: ep.valor, consumoMWh, perdas: PERDAS, modo: e.epiModo, aviso: ep.aviso },
    analise, bandeiraAtiva: band?.ativa ?? null, avisos, conferencia: conferenciaDe(e, a),
  }
}

function conferenciaDe(e: Entrada, a: AnaliseApi): Resultado['conferencia'] {
  const total = e.avancado.totalFatura
  if (total == null || !(total > 0)) return null
  const lanc = [e.cip, e.multas, e.outros].reduce<number>((s, v) => s + (v ?? 0), 0)
  const calculado = a.faturaAtual.total + lanc
  const ret = e.avancado.retencoes != null && e.avancado.retencoes > 0 ? e.avancado.retencoes : null
  return { totalFatura: total, calculado, retencoes: ret, diferenca: F2(calculado - (ret ?? 0) - total) }
}

function analiseVazia(e: Entrada, meses: Mes[]): Analise {
  const perfil = perfilDe(meses)
  return {
    perfil, fcMedio: mediaDe(perfil.map((p) => p.fc)), pontaMedia: mediaDe(perfil.map((p) => p.pontaPct)),
    contratada: null, modalidadeContrato: 'verde', ociosaMediaKW: null, ociosaR$: 0, mesesUltrapassagem: 0, mesesComDemanda: 0,
    curva: [], custoAtual: null, otimo: null, difMensal: [], custoKwh: { azul: null, verde: null, optante: null },
    equilibrio: { pontos: [], hEq: 0, hUnidade: null, dp: e.mesAtual.demandaP },
    composicao: { azul: compVazia(), verde: compVazia(), optante: compVazia() }, epiMensal: [],
  }
}
