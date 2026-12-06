import { useEffect, useState } from 'react'
import { Check, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LogoCompleta } from '@/components/Logo'
import { cn } from '@/lib/utils'
import { simular, VAZIO, type Entrada, type Resultado } from '@/data/simulador'
import { TelaEntrada } from '@/screens/Entrada'
import { TelaFatura } from '@/screens/Fatura'
import { TelaComparativo } from '@/screens/Comparativo'

const ETAPAS = ['Dados da fatura', 'Fatura calculada', 'Comparativo e EPI'] as const

// Tema claro é o padrão. Só vale outro tema se a pessoa escolheu no botão
// (guardado em "tema-escolhido"). A chave antiga "tema" era gravada sozinha a
// partir do tema do sistema operacional, por isso não é mais lida.
function useTema() {
  const [tema, setTemaEstado] = useState<'light' | 'dark'>(() => {
    try {
      const s = localStorage.getItem('tema-escolhido')
      if (s === 'light' || s === 'dark') return s
    } catch { /* sem storage */ }
    return 'light'
  })
  useEffect(() => {
    document.documentElement.dataset.theme = tema
  }, [tema])
  const setTema = (t: 'light' | 'dark') => {
    setTemaEstado(t)
    try {
      localStorage.setItem('tema-escolhido', t)
      localStorage.removeItem('tema')
    } catch { /* sem storage */ }
  }
  return [tema, setTema] as const
}

export default function App() {
  const [tema, setTema] = useTema()
  const [etapa, setEtapa] = useState(0)
  const logo = 'indiferenca' as const
  const [entrada, setEntrada] = useState<Entrada>(VAZIO)
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function calcular(e: Entrada) {
    setCarregando(true)
    setErro(null)
    try {
      setResultado(await simular(e))
      setEtapa(1)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível calcular.')
    } finally {
      setCarregando(false)
    }
  }

  async function recalcular(e: Entrada) {
    setEntrada(e)
    try { setResultado(await simular(e)) } catch { /* mantém o anterior */ }
  }

  const ir = (i: number) => { setEtapa(i); window.scrollTo({ top: 0 }) }

  return (
    <div className="min-h-screen">
      <header className="bg-brand text-brand-ink" style={{ ['--logo-acc' as string]: 'var(--logo-header-acc)' }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <a href="#" onClick={(e) => { e.preventDefault(); ir(0) }} aria-label="Simulador ACR × ACL, início">
            <LogoCompleta id={logo} />
          </a>
          <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" className="text-brand-ink-2 hover:bg-brand-2 hover:text-brand-ink" aria-label={tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'} onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')}>
            {tema === 'dark' ? <Sun /> : <Moon />}
          </Button>
          </div>
        </div>
      </header>

      <nav aria-label="Etapas" className="sombra border-b border-brand-line bg-brand-2">
        <ol className="mx-auto flex max-w-6xl px-4 sm:px-6">
          {ETAPAS.map((nome, i) => {
            const liberada = i === 0 || (resultado != null && (i === 1 || resultado.modalidades.length > 0))
            const atual = i === etapa
            const feita = i < etapa
            return (
              <li key={nome} className="flex-1">
                <button type="button" disabled={!liberada} onClick={() => ir(i)} aria-current={atual ? 'step' : undefined}
                  className={cn('flex h-12 w-full items-center gap-2 border-b-2 text-left text-[13px] transition-colors disabled:cursor-not-allowed',
                    atual ? 'border-step font-semibold text-brand-ink' : 'border-transparent text-brand-ink-2 hover:text-brand-ink')}>
                  <span className={cn('num grid size-5 shrink-0 place-items-center rounded-full border text-[11px]',
                    atual ? 'border-step bg-step text-step-ink' : feita ? 'border-good bg-good text-white' : 'border-brand-ink-2')}>
                    {feita ? <Check className="size-3" aria-hidden /> : i + 1}
                  </span>
                  <span className={cn(!atual && 'hidden sm:inline')}>{nome}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {etapa === 0 && <TelaEntrada inicial={entrada} carregando={carregando} erro={erro} onSubmit={(e) => { setEntrada(e); calcular(e) }} />}
        {etapa === 1 && resultado && <TelaFatura entrada={entrada} resultado={resultado} onVoltar={() => ir(0)} onAvancar={() => ir(2)} />}
        {etapa === 2 && resultado && <TelaComparativo entrada={entrada} resultado={resultado} onVoltar={() => ir(1)} onRecalcular={recalcular} />}
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-line px-4 pb-24 pt-4 text-[12px] text-ink-3 sm:px-6">
        <span>Tarifas e cálculos com base nos dados da ANEEL.</span>
      </footer>
    </div>
  )
}
