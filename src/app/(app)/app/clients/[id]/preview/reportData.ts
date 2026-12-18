import type { TransactionListItem } from '../../../records/transactions/actions'

export type TransactionReportHeaderData = {
  title: string
  logoUrl?: string | null
  referenceNumber?: string | null
  date?: string | null
  fromDate?: string | null
  toDate?: string | null
}

export type TransactionReportBarPoint = {
  date: string
  credit: number
  debit: number
}

export type TransactionReportTableRow = {
  referenceNumber: string
  transactionDate: string
  createdAt: string
  updatedAt: string
  sourceBank: string
  destinationBank: string
  client: string
  project: string
  status: string
  from: string
  to: string
  sender: string
  receiver: string
  amount: number | null
  fee: number | null
  type: string
  totalAmount: number | null
  allocatedFunds?: number | null
  description: string
  particulars: string
  receiptImageUrl?: string | null
  children?: TransactionReportTableRow[]
}

export type TransactionReportData = {
  header: TransactionReportHeaderData
  barChartData: TransactionReportBarPoint[]
  rows: TransactionReportTableRow[]
}

const formatDate = (value?: string): string => {
  if (!value) return '-'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '-'
  return parsed.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

const formatDateTime = (value?: string): string => {
  if (!value) return '-'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '-'
  return parsed.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const toDateKey = (value?: string): string | null => {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const toTimestamp = (value?: string): number => {
  if (!value) return Number.POSITIVE_INFINITY
  const parsed = new Date(value).getTime()
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed
}

const normalizeType = (value?: string): string => {
  const type = String(value || '')
    .toLowerCase()
    .trim()
  return type === 'credit' || type === 'debit' ? type : '-'
}

const normalizeString = (value?: string): string => String(value || '').trim() || '-'

const sortTransactions = (transactions: TransactionListItem[]): TransactionListItem[] =>
  [...transactions].sort((a, b) => {
    const byDate = toTimestamp(a.transactionDate) - toTimestamp(b.transactionDate)
    if (byDate !== 0) return byDate
    const byCreatedAt = toTimestamp(a.createdAt) - toTimestamp(b.createdAt)
    if (byCreatedAt !== 0) return byCreatedAt
    return a.id.localeCompare(b.id)
  })

export function buildTransactionReportData(args: {
  header: TransactionReportHeaderData
  transactions: TransactionListItem[]
}): TransactionReportData {
  const sortedTransactions = sortTransactions(args.transactions)
  const rows: TransactionReportTableRow[] = sortedTransactions.map((item) => ({
    referenceNumber: normalizeString(item.referenceNumber),
    transactionDate: formatDateTime(item.transactionDate),
    createdAt: formatDate(item.createdAt),
    updatedAt: formatDate(item.lastUpdated),
    sourceBank: normalizeString(item.sourceAccountName),
    destinationBank: normalizeString(item.destinationAccountName),
    client: normalizeString(item.clientName),
    project: normalizeString(item.projectName),
    status: normalizeString(item.transactionStatus),
    from: normalizeString(item.from),
    to: normalizeString(item.to),
    sender: normalizeString(item.sender),
    receiver: normalizeString(item.receiver),
    amount: typeof item.amount === 'number' ? item.amount : null,
    fee: typeof item.transactionFee === 'number' ? item.transactionFee : null,
    type: normalizeType(item.transactionType),
    totalAmount:
      typeof item.amount === 'number' || typeof item.transactionFee === 'number'
        ? (typeof item.amount === 'number' ? item.amount : 0) +
          (typeof item.transactionFee === 'number' ? item.transactionFee : 0)
        : null,
    allocatedFunds: typeof item.allocatedFunds === 'number' ? item.allocatedFunds : null,
    description: normalizeString(item.description),
    particulars: normalizeString(item.particulars),
    receiptImageUrl: item.receiptImage?.url ?? null,
  }))

  const barsByDate = new Map<string, { credit: number; debit: number }>()
  for (const item of sortedTransactions) {
    const date = toDateKey(item.transactionDate)
    if (!date) continue
    const totals = barsByDate.get(date) ?? { credit: 0, debit: 0 }
    const amount = typeof item.amount === 'number' ? item.amount : 0
    const type = normalizeType(item.transactionType)
    if (type === 'credit') totals.credit += amount
    if (type === 'debit') totals.debit += amount
    barsByDate.set(date, totals)
  }

  const barChartData = [...barsByDate.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, totals]) => ({ date, ...totals }))

  return { header: args.header, barChartData, rows }
}
