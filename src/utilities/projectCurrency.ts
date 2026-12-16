import type { Project } from '~/payload-types'

export type ProjectCurrency = Project['currency']

export const PROJECT_CURRENCY_OPTIONS: { value: ProjectCurrency; label: string }[] = [
  { value: 'PHP', label: 'PHP' },
  { value: 'USD', label: 'USD' },
  { value: 'CNY', label: 'CNY' },
]

export function isProjectCurrency(value: unknown): value is ProjectCurrency {
  return value === 'PHP' || value === 'USD' || value === 'CNY'
}

export function getProjectCurrency(value: unknown): ProjectCurrency {
  return isProjectCurrency(value) ? value : 'PHP'
}

export function getDefaultProjectSubCurrency(currency: ProjectCurrency): ProjectCurrency | null {
  return currency === 'PHP' ? null : 'PHP'
}

export function getProjectCurrencySymbol(currency: ProjectCurrency): string {
  if (currency === 'USD') return '$'
  if (currency === 'CNY') return '\u00a5'
  return '\u20b1'
}
