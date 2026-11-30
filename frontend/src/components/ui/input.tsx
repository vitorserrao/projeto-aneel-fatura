import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { unit?: string; invalid?: boolean }
export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, unit, invalid, ...props }, ref) => (
  <div className={cn('flex h-10 items-center rounded border bg-surface focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-azul',
    invalid ? 'border-bad' : 'border-line-strong', className)}>
    <input ref={ref} aria-invalid={invalid || undefined}
      className={cn('h-full w-full min-w-0 bg-transparent px-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none', props.inputMode === 'decimal' && 'num text-right')}
      {...props} />
    {unit && <span className="num shrink-0 pr-3 text-xs text-ink-3">{unit}</span>}
  </div>
))
Input.displayName = 'Input'
