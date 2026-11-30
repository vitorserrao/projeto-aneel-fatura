/**
 * Ponto único de importação das telas: tipos e constantes (tipos.ts), cálculo via API (adaptador.ts)
 * e hooks que carregam do banco a lista de distribuidoras e a bandeira da competência.
 */
import { useEffect, useState } from 'react'
import { listarDistribuidoras } from '@/legacy/lib/api'
import { carregarBandeiras, type DadosBandeira } from './adaptador'
import { DISTRIBUIDORAS } from './tipos'

export * from './tipos'
export { simular, paraForm, mesesDaEntrada, carregarBandeiras, bandeiraDaApi, type DadosBandeira } from './adaptador'

let cacheDistribuidoras: string[] | null = null

/** Distribuidoras da base ANEEL (GET /api/distribuidoras); lista local só se a API não responder. */
export function useDistribuidoras(): { lista: string[]; daApi: boolean } {
  const [lista, setLista] = useState<string[] | null>(cacheDistribuidoras)
  useEffect(() => {
    if (cacheDistribuidoras) return
    let vivo = true
    listarDistribuidoras()
      .then((r) => {
        const nomes = [...new Set(r.map((d) => d.sig_agente).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
        if (nomes.length) cacheDistribuidoras = nomes
        if (vivo && nomes.length) setLista(nomes)
      })
      .catch(() => { /* usa a lista local */ })
    return () => { vivo = false }
  }, [])
  return lista ? { lista, daApi: true } : { lista: DISTRIBUIDORAS, daApi: false }
}

/** Bandeira vigente e adicionais (R$/kWh) da competência da data de referência. */
export function useBandeiras(dataRef: string): DadosBandeira & { carregando: boolean; erro: boolean } {
  const [d, setD] = useState<DadosBandeira | null>(null)
  const [erro, setErro] = useState(false)
  const chave = dataRef.slice(0, 7)
  useEffect(() => {
    setErro(false)
    if (!/^\d{4}-\d{2}$/.test(chave)) { setD(null); return }
    let vivo = true
    carregarBandeiras(chave).then((r) => { if (vivo) setD(r) }).catch(() => { if (vivo) { setD(null); setErro(true) } })
    return () => { vivo = false }
  }, [chave])
  return { ativa: d?.ativa ?? null, adicional: d?.adicional ?? {}, opcoes: d?.opcoes ?? [], carregando: !d && !erro && /^\d{4}-\d{2}$/.test(chave), erro }
}
