import { cn } from '@/lib/utils'
export function Switch({ checked, onCheckedChange, id, label }: { checked: boolean; onCheckedChange: (v: boolean) => void; id: string; label: string }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onCheckedChange(!checked)}
      className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors', checked ? 'border-step bg-step' : 'border-line-strong bg-sunken')}>
      <span className={cn('inline-block size-4 rounded-full transition-transform', checked ? 'translate-x-6 bg-step-ink' : 'translate-x-1 bg-ink-3')} />
    </button>
  )
}
