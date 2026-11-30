import { afterEach, describe, expect, it, vi } from 'vitest'
import { instalarApiFake } from '@/legacy/lib/__tests__/apiFake'
import type { PlanejamentoApi } from '@/legacy/lib/api'
import { EXEMPLO, VAZIO, type Entrada } from '../tipos'
import { paraForm, simular } from '../adaptador'

afterEach(() => vi.unstubAllGlobals())

const plano = (): PlanejamentoApi => ({
  melhor_contrato_atual: 'Verde',
  melhor_demanda_otimizada: 'Verde',
  ganho: { total: 0, demanda: 0, modalidade: 0 },
  modalidades: [
    { modalidade: 'Azul', custo_contrato_atual: 1, custo_demanda_otimizada: 1, dc_atual: [260, 260], dc_otima: [30, 201], pi: null },
    { modalidade: 'Verde', custo_contrato_atual: 1, custo_demanda_otimizada: 1, dc_atual: 260, dc_otima: 201, pi: { anual: 265, mensal: Array(12).fill(260) } },
  ],
  equilibrio: { dp_eq: 14.2, mensagem: 'Equilíbrio em 14,2 kW' },
  avisos: [],
})

describe('paraForm — Entrada do protótipo → motor', () => {
  it('Verde: demanda medida única = maior dos postos; CIP/outros ficam fora do motor', () => {
    const f = paraForm(EXEMPLO, null)
    expect(f.modalidadeAtual).toBe('verde')
    expect(f.demandaMedida).toBe(150.65)
    expect(f.demandaContratada).toBe(260)
    expect(f.dataReferencia).toBe('15/03/2023')
    expect(f.outrosValores).toBe(0)
    expect(f.cipCosip).toBe(0)
    expect(f.consumoReativoForaPonta).toBe(9)
    expect(f.historico12.split('\n')).toHaveLength(11)
    expect(f.historico12.split('\n')[0]).toBe('04/2022; 1,37; 206,44; 12; 6914')
  })
  it('Azul usa as demandas por posto; campo vazio continua vazio', () => {
    const e: Entrada = { ...EXEMPLO, modalidadeAtual: 'azul', demandaContratadaP: 30, mesAtual: { ...EXEMPLO.mesAtual, demandaP: null } }
    const f = paraForm(e, null)
    expect(f.demandaPontaKw).toBeNull()
    expect(f.demandaContratadaPontaKw).toBe(30)
    expect(f.demandaMedida).toBeNull()
  })
  it('bandeira manual usa o adicional do banco', () => {
    const e: Entrada = { ...EXEMPLO, bandeiraModo: 'manual', bandeiraEscolhida: 'amarela' }
    const f = paraForm(e, { ativa: 'verde', adicional: { amarela: 0.01874 }, opcoes: [] })
    expect(f.bandeiraAutomatica).toBe(false)
    expect(f.bandeiraManualRkwh).toBe(0.01874)
  })
})

describe('simular — resultado montado com a resposta da API', () => {
  it('fatura, modalidades, EPI e análises', async () => {
    instalarApiFake({ planejamento: plano() })
    const r = await simular(EXEMPLO)
    expect(r.fatura.itens.length).toBeGreaterThan(5)
    // energia em kWh e tarifa em R$/kWh (a API devolve MWh)
    const te = r.fatura.itens.find((i) => i.descricao === 'Consumo TE fora ponta')!
    expect(te.unidade).toBe('kWh')
    expect(te.quantidade).toBeCloseTo(9094, 3)
    expect(te.tarifa).toBeCloseTo(0.3, 6)
    expect(r.fatura.totalAPagar).toBeCloseTo(r.fatura.total + 115.01, 6)
    expect(r.modalidades.map((m) => m.modalidade)).toEqual(['azul', 'verde', 'optante'])
    expect(r.modalidades.find((m) => m.modalidade === 'optante')!.estado).toBe('nao_avaliado')
    expect(r.modalidades.find((m) => m.modalidade === 'verde')!.mesesConsiderados).toBe(12)
    expect(r.modalidades.find((m) => m.modalidade === 'verde')!.demandaSugerida.fp).toBe(201)
    expect(['azul', 'verde']).toContain(r.melhor)
    expect(r.epi.valor).toBe(265)
    expect(r.analise.curva.length).toBeGreaterThan(5)
    expect(r.analise.otimo?.d).toBe(201)
    expect(r.analise.perfil).toHaveLength(12)
    expect(r.analise.epiMensal).toHaveLength(12)
    expect(r.conferencia?.totalFatura).toBe(9854.93)
    // histórico por posto: não há aviso de demanda única
    expect(r.avisos?.some((a) => a.includes('demanda única'))).toBe(false)
  })
  it('lista o que falta em vez de calcular', async () => {
    instalarApiFake({ planejamento: plano() })
    await expect(simular({ ...VAZIO })).rejects.toThrow(/Falta preencher/)
  })
})
