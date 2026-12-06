import { afterEach, describe, expect, it, vi } from 'vitest';
import { instalarApiFake } from './apiFake';
import { ApiError, PedidoFatura, TAMANHO_LOTE, postFaturasLote } from '../api';

afterEach(() => vi.unstubAllGlobals());

const pedido = (dc: number, distribuidora = 'DIST'): PedidoFatura => ({
  corpo: {
    distribuidora,
    consumo_ponta_kwh: 10_000,
    consumo_fora_ponta_kwh: 90_000,
    demanda_medida_unica_kw: 200,
    demanda_contratada_unica_kw: dc,
  },
  params: { modalidade: 'Verde', aplicar_tributos: 'true' },
});

describe('postFaturasLote', () => {
  it('mesma fatura da chamada avulsa, na ordem dos pedidos, em poucos lotes', async () => {
    const { chamadas, fatura } = instalarApiFake();
    const pedidos = Array.from({ length: 150 }, (_, k) => pedido(100 + k));
    const progresso: number[] = [];
    const rs = await postFaturasLote(pedidos, (f) => progresso.push(f));
    expect(chamadas.filter((c) => c.path === '/api/calculo/faturas/lote')).toHaveLength(Math.ceil(150 / TAMANHO_LOTE));
    rs.forEach((r, k) => {
      expect(r.ok).toBe(true);
      const esperado = fatura(pedidos[k].corpo as never, new URLSearchParams(pedidos[k].params));
      if (r.ok) expect(r.valor).toEqual(esperado);
    });
    expect(progresso[0]).toBe(0);
    expect(progresso.at(-1)).toBe(150);
  });

  it('erro de um item vira ApiError só naquela posição', async () => {
    instalarApiFake();
    const rs = await postFaturasLote([pedido(100), pedido(100, 'ERRO'), pedido(120)]);
    expect(rs.map((r) => r.ok)).toEqual([true, false, true]);
    const r = rs[1];
    if (!r.ok) {
      expect(r.erro).toBeInstanceOf(ApiError);
      expect((r.erro as ApiError).status).toBe(422);
      expect((r.erro as ApiError).detail).toBe('distribuidora sem tarifa vigente');
    }
  });

  it('API sem o lote (deploy antigo): cai para chamadas avulsas', async () => {
    const { chamadas } = instalarApiFake({ semLote: true });
    const progresso: number[] = [];
    const rs = await postFaturasLote([pedido(100), pedido(150), pedido(180)], (f) => progresso.push(f));
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(chamadas.filter((c) => c.path === '/api/calculo/fatura')).toHaveLength(3);
    expect(progresso.at(-1)).toBe(3);
  });
});
