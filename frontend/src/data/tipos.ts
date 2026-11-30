/**
 * Tipos e constantes da interface (vindos do protótipo "Clareza").
 * O cálculo NÃO mora aqui: `adaptador.ts` chama a API FastAPI e devolve estes mesmos tipos.
 */

export type Modalidade = 'azul' | 'verde' | 'optante'
export const MODALIDADES: Modalidade[] = ['azul', 'verde', 'optante']
export const NOME_MODALIDADE: Record<Modalidade, string> = { azul: 'Azul', verde: 'Verde', optante: 'Optante Grupo B' }

export interface Mes {
  ref: string // AAAA-MM
  consumoP: number | null
  consumoFP: number | null
  demandaP: number | null // medida
  demandaFP: number | null // medida
  // Excedentes de reativo (só mês de referência)
  uferP?: number | null // kvarh
  uferFP?: number | null // kvarh
  dmcrP?: number | null // kvar
  dmcrFP?: number | null // kvar
}

export type Bandeira = 'verde' | 'amarela' | 'vermelha1' | 'vermelha2' | 'escassez'
export const NOME_BANDEIRA: Record<Bandeira, string> = {
  verde: 'Verde', amarela: 'Amarela', vermelha1: 'Vermelha patamar 1', vermelha2: 'Vermelha patamar 2', escassez: 'Escassez hídrica',
}
// Adicional por kWh (ilustrativo)
export const ADIC_BANDEIRA: Record<Bandeira, number> = { verde: 0, amarela: 0.01885, vermelha1: 0.04463, vermelha2: 0.07877, escassez: 0.142 }
export const COR_BANDEIRA: Record<Bandeira, string> = { verde: '#2f9e44', amarela: '#f2b705', vermelha1: '#e03131', vermelha2: '#a61e1e', escassez: '#5c1010' }
export const CLASSES = ['Comercial', 'Industrial', 'Poder público', 'Rural', 'Serviço público', 'Residencial'] as const

export interface Entrada {
  distribuidora: string
  subgrupo: string
  modalidadeAtual: Modalidade
  uc: string
  titular: string
  classe: string
  bandeira: Bandeira
  diasFaturamento: number | null
  cip: number | null
  multas: number | null
  outros: number | null // créditos/descontos negativos
  grupo: 'A' | 'B'
  dataRef: string // AAAA-MM-DD — define vigência das tarifas e bandeira
  demandaIsentaAtiva: boolean // fatura separa "Demanda isenta de ICMS"
  demandaIsenta: number | null // kW
  bandeiraModo: 'auto' | 'manual'
  bandeiraManual: number | null // R$/kWh (não usado na interface)
  bandeiraEscolhida: Bandeira // modo manual: o usuário escolhe a bandeira; o valor vem de ADIC_BANDEIRA (origem a definir: fixo ou banco)
  aplicarTributos: boolean
  tipoIcms: 'dentro' | 'fora'
  tributarReativo: boolean
  demandaContratadaP: number | null // Azul
  demandaContratadaFP: number | null // Azul fora ponta / Verde única
  pis: number | null
  cofins: number | null
  icms: number | null
  mesAtual: Mes
  usarHistorico: boolean
  historico: Mes[]
  epiModo: 'simplificado' | 'avancado'
  opex: number | null
  capex: number | null
  encargos: number | null
  /** Campos que o motor usa e o protótipo não tinha; todos opcionais (cartão 5 da etapa 1). */
  avancado: Avancado
}

export type Atividade = 'Comercial ou Industrial' | 'Rural' | 'Residencial' | 'Esportivo ou Parque Agropecuário'
export interface Avancado {
  // Optante B (art. 292 da REN 1.000/2021)
  potenciaKva: number | null
  atividade: Atividade
  tipoLigacao: 'Trifásico' | 'Bifásico' | 'Monofásico'
  prePagamento: boolean
  cooperativa: boolean
  hotelaria: boolean
  refletoresKw: number | null
  cargaInstaladaKw: number | null
  // Reativos
  reativoAuto: boolean // true: tarifa VRERE/VRDRE do banco; false: a impressa na fatura
  tarifaReativoEnergia: number | null // R$/kvarh
  tarifaReativoDemanda: number | null // R$/kvar
  capEnergiaKvarh: number | null // capacitivo 0h–6h
  capDemandaKvar: number | null
  // Outros
  percentualMesAnterior: number | null // % do consumo faturado no mês anterior
  arredondar: boolean // arredonda cada linha a centavos, como a fatura impressa
  totalFatura: number | null // total impresso, só para conferir
  retencoes: number | null // retenções/créditos impressos, só para conferir
  horizonteMeses: number | null // amortização do CAPEX no EPI (padrão 60)
}
export const AVANCADO_VAZIO: Avancado = {
  potenciaKva: null, atividade: 'Comercial ou Industrial', tipoLigacao: 'Trifásico', prePagamento: false, cooperativa: false, hotelaria: false,
  refletoresKw: null, cargaInstaladaKw: null,
  reativoAuto: true, tarifaReativoEnergia: null, tarifaReativoDemanda: null, capEnergiaKvarh: null, capDemandaKvar: null,
  percentualMesAnterior: null, arredondar: true, totalFatura: null, retencoes: null, horizonteMeses: null,
}

export interface ItemFatura {
  descricao: string
  posto?: 'ponta' | 'fponta'
  quantidade: number
  unidade: 'kWh' | 'kW' | 'kvarh' | 'kvar'
  tarifa: number // sem tributos
  tarifaComTributos: number
  valor: number // com tributos
  grupo: 'demanda' | 'consumo' | 'ultrapassagem' | 'bandeira' | 'reativo'
}

export interface Fatura {
  modalidade: Modalidade
  ref: string
  itens: ItemFatura[]
  subtotalSemTributos: number
  pis: number
  cofins: number
  icms: number
  total: number // itens com tributos
  lancamentos: { descricao: string; valor: number }[] // fora da base de tributos
  totalAPagar: number
}

export interface ResultadoModalidade {
  modalidade: Modalidade
  meses: { ref: string; total: number | null }[]
  total: number // soma dos meses existentes
  mesesConsiderados: number
  demandaSugerida: { p: number | null; fp: number | null }
  tusdSemTributos: number
  energiaSemTributos: number
  /** Ausente = 'ok'. Modalidade que a API não calculou: mostra o motivo no lugar dos valores. */
  estado?: 'ok' | 'indisponivel' | 'nao_avaliado'
  motivo?: string | null
  /** Simulada sem contrato real (ex.: Azul para unidade Verde). */
  hipotetica?: boolean
}

export interface Resultado {
  analise: Analise
  fatura: Fatura
  modalidades: ResultadoModalidade[]
  melhor: Modalidade
  economiaVsAtual: number
  epi: { valor: number | null; consumoMWh: number; perdas: number; modo: 'simplificado' | 'avancado'; aviso?: string | null }
  /** Bandeira aplicada no mês de referência (da API) e adicional em R$/kWh. */
  bandeiraAtiva?: Bandeira | null
  /** Avisos da API e premissas da análise (notas, planejamento, modalidades não avaliadas). */
  avisos?: string[]
  /** Conferência com a conta (total impresso), quando informado. */
  conferencia?: { totalFatura: number; calculado: number; retencoes: number | null; diferenca: number } | null
}

export const avaliadas = (r: Resultado) => r.modalidades.filter((m) => (m.estado ?? 'ok') === 'ok')

// ---------------- Análises (perfil, contrato, comparações, EPI mensal) ----------------
export interface MesPerfil {
  ref: string
  consumoP: number | null
  consumoFP: number | null
  pontaPct: number | null
  fc: number | null // fator de carga
  demMed: number | null // maior demanda medida do mês
}
export interface Composicao { tusdDem: number; tusdCons: number; te: number; bandeira: number; reativo: number; tributos: number }
export interface Analise {
  perfil: MesPerfil[]
  fcMedio: number | null
  pontaMedia: number | null
  contratada: number | null
  modalidadeContrato: Modalidade
  ociosaMediaKW: number | null
  ociosaR$: number
  mesesUltrapassagem: number
  mesesComDemanda: number
  curva: { d: number; custo: number }[]
  custoAtual: number | null
  otimo: { d: number; custo: number } | null
  difMensal: ({ ref: string; base?: number | null } & Partial<Record<Modalidade, number | null>>)[]
  custoKwh: Record<Modalidade, number | null>
  equilibrio: { pontos: { h: number; verde: number; azul: number }[]; hEq: number; hUnidade: number | null; dp: number | null; dpEqApi?: number | null; mensagemApi?: string | null }
  composicao: Record<Modalidade, Composicao>
  epiMensal: { ref: string; epi: number | null }[]
}

// ---- Exemplo: fatura real Copel A4 Verde 03/2023 (total impresso R$ 9.854,93) ----
// Mesma conta usada na validação do motor (docs/validacao_conta_real_copel_verde_2023.md).
const hist: Mes[] = [
  ['2022-04', 12, 6914, 1.37, 206.44],
  ['2022-05', 25, 10600, 7.97, 208.11],
  ['2022-06', 15, 2258, 0.78, 207.13],
  ['2022-07', 14, 7463, 0.39, 210.47],
  ['2022-08', 16, 10289, 0.59, 206.44],
  ['2022-09', 16, 12832, 0.88, 203.39],
  ['2022-10', 14, 9336, 1.08, 193.25],
  ['2022-11', 16, 6903, 0.78, 191.68],
  ['2022-12', 27, 6616, 6.69, 168.16],
  ['2023-01', 49, 6846, 4.82, 156.55],
  ['2023-02', 34, 7518, 6.78, 139.82],
].map(([ref, consumoP, consumoFP, demandaP, demandaFP]) => ({ ref, consumoP, consumoFP, demandaP, demandaFP }) as Mes)

export const EXEMPLO: Entrada = {
  distribuidora: 'COPEL-DIS',
  subgrupo: 'A4',
  modalidadeAtual: 'verde',
  uc: '',
  titular: '',
  classe: 'Industrial',
  bandeira: 'verde',
  grupo: 'A',
  dataRef: '2023-03-15',
  demandaIsentaAtiva: true,
  demandaIsenta: 109.35,
  bandeiraModo: 'auto',
  bandeiraManual: null,
  bandeiraEscolhida: 'verde',
  aplicarTributos: true,
  tipoIcms: 'fora',
  tributarReativo: true,
  diasFaturamento: null,
  cip: null,
  multas: null,
  outros: 115.01,
  demandaContratadaP: null,
  demandaContratadaFP: 260,
  pis: 0.95,
  cofins: 4.38,
  icms: 18,
  mesAtual: { ref: '2023-03', consumoP: 55, consumoFP: 9094, demandaP: 6.88, demandaFP: 150.65, uferP: null, uferFP: 9, dmcrP: null, dmcrFP: null },
  usarHistorico: true,
  historico: hist,
  epiModo: 'simplificado',
  opex: null,
  capex: null,
  encargos: null,
  avancado: { ...AVANCADO_VAZIO, totalFatura: 9854.93 },
}

// Distribuidoras como aparecem na base (nomes do front atual).
export const DISTRIBUIDORAS = ["CASTRO-DIS", "CEA", "CEDRAP", "CEDRI", "CEEE-D", "CEGERO", "CEJAMA", "CELESC", "CELETRO", "CEMIG-D", "CEMIRIM", "CEPRAG", "CERAL ANITÁPOLIS", "CERAL ARARUAMA", "CERAL-DIS", "CERBRANORTE", "CERCI", "CERCOS", "CEREJ", "CERES", "CERFOX", "CERGAL", "CERGAPA", "CERGRAL", "CERILUZ", "CERIM", "CERIPa", "CERIS", "CERMC", "CERMISSÕES", "CERMOFUL", "CERNHE", "CERPALO", "CERPRO", "CERR", "CERRP", "CERSAD DISTRIBUI", "CERSUL", "CERTAJA", "CERTEL ENERGIA", "CERTHIL", "CERTREL", "CERVAM", "CETRIL", "CFLO", "CHESP", "CNEE", "COCEL", "CODESAM", "COELBA", "COOPERA", "COOPERALIANÇA", "COOPERCOCAL", "COOPERLUZ", "COOPERMILA", "COOPERNORTE", "COOPERSUL", "COOPERZEM", "COORSEL", "COPEL-DIS", "COPREL", "COSERN", "CPFL JAGUARI", "CPFL LESTE PAULI", "CPFL MOCOCA", "CPFL SANTA CRUZ", "CPFL SUL PAULIST", "CPFL-PAULISTA", "CPFL-PIRATININGA", "CRELUZ-D", "Ceraçá", "Creral", "DCELT", "DEMEI", "DMED", "EAC", "EBO", "EDEVP", "EDP ES", "EDP SP", "EEB", "EFLJC", "EFLUL", "ELEKTRO", "ELETROCAR", "ELETROPAULO", "ELFSM", "EMR", "EMS", "EMT", "ENEL CE", "ENEL RJ", "ENF", "EPB", "EQUATORIAL AL", "EQUATORIAL GO", "EQUATORIAL MA", "EQUATORIAL PA", "EQUATORIAL PI", "ERO", "ESE", "ESS", "ETO", "HIDROPAN", "LIGHT SESA", "MUXENERGIA", "Neoenergia Brasília", "Neoenergia PE", "Nova Palma", "Pacto Energia", "RGE", "RGE SUL", "SULGIPE", "ÂMBAR ENERGIA RR", "Âmbar Amazonas"]

/** Formulário em branco (mantém a estrutura do histórico, sem valores). */
export const VAZIO: Entrada = {
  ...EXEMPLO,
  uc: '', titular: '', bandeira: 'verde', diasFaturamento: null, cip: null, multas: null, outros: null,
  avancado: { ...AVANCADO_VAZIO }, distribuidora: '', subgrupo: '', demandaIsentaAtiva: false, demandaIsenta: null, bandeiraModo: 'auto', bandeiraManual: null, bandeiraEscolhida: 'verde',
  demandaContratadaP: null, demandaContratadaFP: null, pis: null, cofins: null, icms: null,
  dataRef: '',
  mesAtual: { ref: '', consumoP: null, consumoFP: null, demandaP: null, demandaFP: null, uferP: null, uferFP: null, dmcrP: null, dmcrFP: null },
  usarHistorico: false,
  historico: EXEMPLO.historico.map((m) => ({ ref: m.ref, consumoP: null, consumoFP: null, demandaP: null, demandaFP: null })),
}

/** Os 11 meses anteriores a `ref` (AAAA-MM), do mais antigo ao mais recente. */
export function mesesAnteriores(ref: string, n = 11): string[] {
  const [a, m] = ref.split('-').map(Number)
  if (!a || !m) return []
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(a, m - 1 - (n - i), 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
}

// ---- Horas de ponta do mês (hp) ----
// Posto de ponta: 3 h por dia útil. Fora da ponta: sábados, domingos e feriados nacionais
// (lista da REN ANEEL 1.000 — confirmar a vigente e o posto de cada distribuidora).
function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(ano, mes - 1, dia)
}
const somaDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const chave = (d: Date) => `${d.getMonth() + 1}-${d.getDate()}`

export function feriadosNacionais(ano: number): Set<string> {
  const p = pascoa(ano)
  const fixos = ['1-1', '4-21', '5-1', '9-7', '10-12', '11-2', '11-15', '12-25']
  const moveis = [somaDias(p, -47), somaDias(p, -2), somaDias(p, 60)].map(chave) // carnaval (terça), Sexta-feira Santa, Corpus Christi
  return new Set([...fixos, ...moveis])
}

/** Dias úteis e horas de ponta de um mês AAAA-MM. */
export function horasPonta(ref: string, horasPorDia = 3): { diasUteis: number; hp: number } | null {
  const [ano, mes] = ref.split('-').map(Number)
  if (!ano || !mes) return null
  const fer = feriadosNacionais(ano)
  let uteis = 0
  for (let d = new Date(ano, mes - 1, 1); d.getMonth() === mes - 1; d = somaDias(d, 1)) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6 && !fer.has(chave(d))) uteis++
  }
  return { diasUteis: uteis, hp: uteis * horasPorDia }
}
