'use server'

import { getPayload } from 'payload'
import config from '~/payload.config'
import {
  DEFAULT_TRANSACTION_REPORT_COLUMNS,
  TRANSACTION_REPORT_COLUMN_OPTIONS,
  type TransactionReportColumnKey,
} from '@/app/(app)/app/clients/[id]/preview/columns'
import { buildTransactionReportData } from '@/app/(app)/app/clients/[id]/preview/reportData'
import {
  parseReportSections,
  type ReportSectionKey,
} from '@/app/(app)/app/clients/[id]/preview/reportSections'
import type { TransactionTypeFilterValue } from '@/app/(app)/app/clients/[id]/preview/TransactionTypeFilter'
import type {
  TransactionListItem,
  TransactionStatus,
} from '@/app/(app)/app/records/transactions/actions'

const REPORT_COLUMN_KEY_SET = new Set<TransactionReportColumnKey>(
  TRANSACTION_REPORT_COLUMN_OPTIONS.map((option) => option.value),
)

const parseReportColumnKeys = (value?: string | null): TransactionReportColumnKey[] => {
  const normalized = String(value || '').trim()
  if (!normalized) return DEFAULT_TRANSACTION_REPORT_COLUMNS

  const parsed = normalized
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is TransactionReportColumnKey =>
      REPORT_COLUMN_KEY_SET.has(item as TransactionReportColumnKey),
    )

  const unique = Array.from(new Set(parsed))
  return unique.length > 0 ? unique : DEFAULT_TRANSACTION_REPORT_COLUMNS
}

const parseCsvParam = (value?: string | null): string[] =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

const parseTransactionTypeFilter = (value?: string): TransactionTypeFilterValue => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  if (normalized === 'debit' || normalized === 'credit') return normalized
  return 'all'
}

const parseDateInput = (value?: string, mode: 'start' | 'end' = 'start'): Date | null => {
  const normalized = String(value || '').trim()
  if (!normalized) return null

  const date = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
    ? new Date(`${normalized}T00:00:00`)
    : new Date(normalized)
  if (Number.isNaN(date.getTime())) return null
  if (mode === 'end' && /^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    date.setHours(23, 59, 59, 999)
  }
  return date
}

const parseTransactionDate = (value?: string): Date | null => {
  const date = new Date(String(value || '').trim())
  return Number.isNaN(date.getTime()) ? null : date
}

const toLocalDateOnly = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const normalizeTransactionType = (value: unknown): 'debit' | 'credit' | undefined => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  return normalized === 'debit' || normalized === 'credit' ? normalized : undefined
}

const normalizeTransactionStatus = (value: unknown): TransactionStatus | undefined => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  return normalized === 'completed' || normalized === 'failed' ? normalized : undefined
}

const mapTransactionDocToListItem = (doc: any): TransactionListItem => ({
  id: String(doc.id),
  description: String(doc.description || ''),
  transactionPurposeId:
    doc.transactionPurpose && typeof doc.transactionPurpose === 'object'
      ? String(doc.transactionPurpose.id)
      : doc.transactionPurpose
        ? String(doc.transactionPurpose)
        : undefined,
  transactionPurposeName:
    doc.transactionPurpose &&
    typeof doc.transactionPurpose === 'object' &&
    doc.transactionPurpose.name
      ? String(doc.transactionPurpose.name)
      : undefined,
  clientId: doc.client?.id ? String(doc.client.id) : undefined,
  clientName:
    typeof doc.client === 'object' && doc.client?.name ? String(doc.client.name) : undefined,
  projectId: doc.project?.id ? String(doc.project.id) : undefined,
  projectName:
    typeof doc.project === 'object' && doc.project?.name ? String(doc.project.name) : undefined,
  particulars: doc.particulars ? String(doc.particulars) : undefined,
  transactionType: normalizeTransactionType(doc.transactionType),
  sourceAccountId: doc.sourceAccount?.id ? String(doc.sourceAccount.id) : undefined,
  sourceAccountName:
    typeof doc.sourceAccount === 'object' && doc.sourceAccount?.name
      ? String(doc.sourceAccount.name)
      : undefined,
  sourceAccountCode:
    typeof doc.sourceAccount === 'object' && doc.sourceAccount?.code
      ? String(doc.sourceAccount.code)
      : undefined,
  destinationAccountId: doc.destinationAccount?.id ? String(doc.destinationAccount.id) : undefined,
  destinationAccountName:
    typeof doc.destinationAccount === 'object' && doc.destinationAccount?.name
      ? String(doc.destinationAccount.name)
      : undefined,
  destinationAccountCode:
    typeof doc.destinationAccount === 'object' && doc.destinationAccount?.code
      ? String(doc.destinationAccount.code)
      : undefined,
  from: doc.from ? String(doc.from) : undefined,
  to: doc.to ? String(doc.to) : undefined,
  sender: doc.sender ? String(doc.sender) : undefined,
  receiver: doc.receiver ? String(doc.receiver) : undefined,
  referenceNumber: doc.referenceNumber ? String(doc.referenceNumber) : undefined,
  isAutoGenerated: doc.isAutoGenerated === true,
  allocatedFunds: typeof doc.allocatedFunds === 'number' ? doc.allocatedFunds : 0,
  allocatedFundType:
    doc.allocatedFundType === 'completed' || doc.allocatedFundType === 'returned'
      ? doc.allocatedFundType
      : null,
  parentTransaction: doc.parentTransaction?.id
    ? String(doc.parentTransaction.id)
    : doc.parentTransaction
      ? String(doc.parentTransaction)
      : null,
  transactionDate: doc.transactionDate ? String(doc.transactionDate) : undefined,
  amount: typeof doc.amount === 'number' ? doc.amount : undefined,
  transactionFee: typeof doc.transactionFee === 'number' ? doc.transactionFee : 0,
  transactionStatus: normalizeTransactionStatus(doc.transactionStatus),
  createdAt: String(doc.createdAt || ''),
  lastUpdated: String(doc.lastUpdated || doc.createdAt || ''),
  receiptImage:
    typeof doc.receiptImage === 'object' && doc.receiptImage?.url
      ? { url: String(doc.receiptImage.url) }
      : undefined,
})

const matchesSearchQuery = (
  transaction: Pick<
    TransactionListItem,
    'referenceNumber' | 'description' | 'particulars' | 'from' | 'to'
  >,
  searchQuery: string,
): boolean => {
  const normalizedSearch = searchQuery.trim().toLowerCase()
  if (!normalizedSearch) return true
  return [
    transaction.referenceNumber,
    transaction.description,
    transaction.particulars,
    transaction.from,
    transaction.to,
  ].some((value) =>
    String(value || '')
      .trim()
      .toLowerCase()
      .includes(normalizedSearch),
  )
}

export async function getPublicClientReport(token: string): Promise<{
  success: boolean
  error?: string
  data?: {
    clientName: string
    report: ReturnType<typeof buildTransactionReportData>
    visibleColumns: TransactionReportColumnKey[]
    transactionTypeFilter: TransactionTypeFilterValue
    visibleReportSections: ReportSectionKey[]
  }
}> {
  try {
    const normalizedToken = String(token || '').trim()
    if (!normalizedToken) return { success: false, error: 'Invalid token.' }

    const payload = (await getPayload({ config })) as any
    const linkResult = await payload.find({
      collection: 'shared-report-links',
      where: {
        and: [{ token: { equals: normalizedToken } }, { isRevoked: { not_equals: true } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    const link = linkResult.docs?.[0]
    if (!link?.client) return { success: false, error: 'Shared report not found.' }

    const expiresAt = link.expiresAt ? new Date(String(link.expiresAt)) : null
    if (expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() <= Date.now()) {
      return { success: false, error: 'This share link has expired.' }
    }

    const clientId = typeof link.client === 'object' ? String(link.client.id) : String(link.client)
    const client = await payload.findByID({
      collection: 'clients',
      id: clientId,
      depth: 1,
      overrideAccess: true,
    })

    const queryParams = new URLSearchParams(String(link.snapshotQuery || ''))
    const logoUrl = queryParams.get('logoUrl') || undefined
    const from = queryParams.get('from') || undefined
    const to = queryParams.get('to') || undefined
    const cols = queryParams.get('cols') || undefined
    const tt = queryParams.get('tt') || undefined
    const search = queryParams.get('search') || undefined
    const sections = queryParams.get('sections') || undefined
    const statuses = queryParams.get('statuses') || undefined
    const transactionPurposes = queryParams.get('transactionPurposes') || undefined
    const sourceAccounts = queryParams.get('sourceAccounts') || undefined
    const destinationAccounts = queryParams.get('destinationAccounts') || undefined

    const visibleColumns = parseReportColumnKeys(cols)
    let fromDate = parseDateInput(from, 'start')
    let toDate = parseDateInput(to, 'end')
    if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
      ;[fromDate, toDate] = [toDate, fromDate]
    }

    const transactionTypeFilter = parseTransactionTypeFilter(tt)
    const searchQuery = String(search || '').trim()
    const visibleReportSections = parseReportSections(sections)
    const initialFilterStatuses = parseCsvParam(statuses).filter(
      (value): value is TransactionStatus => value === 'completed' || value === 'failed',
    )
    const initialFilterTransactionPurposes = parseCsvParam(transactionPurposes)
    const initialFilterSourceAccounts = parseCsvParam(sourceAccounts)
    const initialFilterDestinationAccounts = parseCsvParam(destinationAccounts)

    const docs: any[] = []
    let page = 1
    while (true) {
      const result = await payload.find({
        collection: 'transactions',
        where: { client: { equals: clientId } },
        sort: 'transactionDate',
        limit: 200,
        page,
        depth: 1,
        overrideAccess: true,
      })
      docs.push(...(result.docs as any[]))
      if (Number(result.page || 1) >= Number(result.totalPages || 1)) break
      page += 1
    }

    const allTransactions = docs.map((doc) => ({
      ...mapTransactionDocToListItem(doc),
      clientId,
      clientName: String(client.name || ''),
    }))
    const searchedTransactions = searchQuery
      ? allTransactions.filter((item) => matchesSearchQuery(item, searchQuery))
      : allTransactions
    const dateFilteredTransactions = searchedTransactions.filter((item) => {
      const transactionDate = parseTransactionDate(item.transactionDate)
      if (!fromDate && !toDate) return true
      if (!transactionDate) return false
      if (fromDate && transactionDate.getTime() < fromDate.getTime()) return false
      if (toDate && transactionDate.getTime() > toDate.getTime()) return false
      return true
    })
    const transactions = dateFilteredTransactions.filter((item) => {
      if (
        initialFilterStatuses.length > 0 &&
        !initialFilterStatuses.includes(item.transactionStatus || 'failed')
      )
        return false
      if (
        initialFilterTransactionPurposes.length > 0 &&
        !initialFilterTransactionPurposes.includes(item.transactionPurposeId || '')
      )
        return false
      if (
        initialFilterSourceAccounts.length > 0 &&
        !initialFilterSourceAccounts.includes(item.sourceAccountId || '')
      )
        return false
      if (
        initialFilterDestinationAccounts.length > 0 &&
        !initialFilterDestinationAccounts.includes(item.destinationAccountId || '')
      )
        return false
      return true
    })

    const report = buildTransactionReportData({
      header: {
        title: String(client.name || ''),
        logoUrl: logoUrl || null,
        referenceNumber: String(client.id || ''),
        date: new Date().toISOString(),
        fromDate: fromDate ? toLocalDateOnly(fromDate) : null,
        toDate: toDate ? toLocalDateOnly(toDate) : null,
      },
      transactions,
    })

    return {
      success: true,
      data: {
        clientName: String(client.name || 'Transaction Report'),
        report,
        visibleColumns,
        transactionTypeFilter,
        visibleReportSections,
      },
    }
  } catch (error) {
    console.error('Failed to fetch shared client report:', error)
    return { success: false, error: 'Shared report not found.' }
  }
}
