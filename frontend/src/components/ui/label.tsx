import * as React from 'react'
import { cn } from '@/lib/utils'
export const Label = ({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn('text-[13px] font-medium text-ink', className)} {...p} />
)
