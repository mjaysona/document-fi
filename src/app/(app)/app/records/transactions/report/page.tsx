import Link from 'next/link'
import { ActionIcon, Alert, Flex, Stack, Title } from '@mantine/core'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import {
  getAllTransactions,
  getBanks,
  getClients,
  getProjects,
  getTransactionPurposes,
  getUserTransactionPreviewTableColumnsConfig,
  type TransactionStatus,
} from '../actions'
import { buildTransactionReportData } from '@/app/(app)/app/clients/[id]/preview/reportData'
import { type TransactionTypeFilterValue } from '@/app/(app)/app/clients/[id]/preview/TransactionTypeFilter'
import {
  DEFAULT_TRANSACTION_REPORT_COLUMNS,
  TRANSACTION_REPORT_COLUMN_OPTIONS,
  type TransactionReportColumnKey,
} from '@/app/(app)/app/clients/[id]/preview/columns'
import { parseReportSections } from '@/app/(app)/app/clients/[id]/preview/reportSections'
import styles from '@/app/(app)/app/clients/[id]/preview/page.module.scss'
import { StaticTransactionReportDocument } from '@/app/(app)/app/clients/[id]/preview/components/StaticTransactionReportDocument'
import { PreviewControlPanels } from '@/app/(app)/app/clients/[id]/preview/PreviewControlPanels'
import { PreviewSearchInput } from '@/app/(app)/app/clients/[id]/preview/SearchInput'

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

type Props = {
  searchParams: Promise<{
    logoUrl?: string
    from?: string
    to?: string
    cols?: string
    tt?: string
    search?: string
    sections?: string
    statuses?: string
    transactionPurposes?: string
    sourceAccounts?: string
    destinationAccounts?: string
    clients?: string
    projects?: string
  }>
}

const parseCsvParam = (value?: string | null): string[] => {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const parseTransactionTypeFilter = (value?: string): TransactionTypeFilterValue => {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  if (normalized === 'debit') return 'debit'
  if (normalized === 'credit') return 'credit'
  return 'all'
}

const parseDateInput = (value?: string, mode: 'start' | 'end' = 'start'): Date | null => {
  const normalized = String(value || '').trim()
  if (!normalized) return null

  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
  const date = isDateOnly ? new Date(`${normalized}T00:00:00`) : new Date(normalized)
  if (Number.isNaN(date.getTime())) return null

  if (mode === 'end' && isDateOnly) {
    date.setHours(23, 59, 59, 999)
  }

  return date
}

const parseTransactionDate = (value?: string): Date | null => {
  const date = new Date(String(value || '').trim())
  if (Number.isNaN(date.getTime())) return null
  return date
}

const toLocalDateOnly = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const matchesSearchQuery = (
  transaction: {
    referenceNumber?: string | null
    description?: string | null
    particulars?: string | null
    from?: string | null
    to?: string | null
  },
  searchQuery: string,
): boolean => {
  const normalizedSearch = searchQuery.trim().toLowerCase()
  if (!normalizedSearch) return true

  const haystacks = [
    transaction.referenceNumber,
    transaction.description,
    transaction.particulars,
    transaction.from,
    transaction.to,
  ]

  return haystacks.some((value) =>
    String(value || '')
      .trim()
      .toLowerCase()
      .includes(normalizedSearch),
  )
}

export default async function TransactionsReportPage({ searchParams }: Props) {
  const {
    logoUrl,
    from,
    to,
    cols,
    tt,
    search,
    sections,
    statuses,
    transactionPurposes,
    sourceAccounts,
    destinationAccounts,
    clients,
    projects,
  } = await searchParams

  let fromDate = parseDateInput(from, 'start')
  let toDate = parseDateInput(to, 'end')
  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    ;[fromDate, toDate] = [toDate, fromDate]
  }
  const hasDateRange = Boolean(fromDate || toDate)

  const [
    transactionsResult,
    previewColumnsResult,
    banksResult,
    purposesResult,
    clientsResult,
    projectsResult,
  ] = await Promise.all([
    hasDateRange
      ? getAllTransactions({ fromDate, toDate })
      : Promise.resolve({ success: true as const, data: [] }),
    getUserTransactionPreviewTableColumnsConfig(),
    getBanks(),
    getTransactionPurposes(),
    getClients(),
    getProjects(),
  ])

  const normalizedColsParam = String(cols || '').trim()
  const visibleColumns = normalizedColsParam
    ? parseReportColumnKeys(normalizedColsParam)
    : parseReportColumnKeys(previewColumnsResult.columns?.join(','))

  const allTransactions = transactionsResult.success ? transactionsResult.data : []

  const transactionTypeFilter = parseTransactionTypeFilter(tt)
  const searchQuery = String(search || '').trim()
  const visibleReportSections = parseReportSections(sections)
  const initialFilterStatuses = parseCsvParam(statuses).filter(
    (value): value is TransactionStatus => value === 'completed' || value === 'failed',
  )
  const initialFilterTransactionPurposes = parseCsvParam(transactionPurposes)
  const initialFilterSourceAccounts = parseCsvParam(sourceAccounts)
  const initialFilterDestinationAccounts = parseCsvParam(destinationAccounts)
  const initialFilterClients = parseCsvParam(clients)
  const initialFilterProjects = parseCsvParam(projects)

  const transactionPurposeOptions = purposesResult.success
    ? purposesResult.data
        .map((purpose) => ({ value: purpose.id, label: purpose.name }))
        .sort((a, b) => a.label.localeCompare(b.label))
    : []

  const bankOptions = banksResult.success
    ? banksResult.data
        .map((bank) => ({
          value: bank.id,
          label:
            bank.name && bank.shortName
              ? `${bank.name} (${bank.shortName})`
              : bank.name || bank.shortName || bank.code || bank.id,
        }))
        .sort((a, b) => a.label.localeCompare(b.label))
    : []

  const clientOptions = clientsResult.success
    ? clientsResult.data
        .map((item) => ({ value: item.id, label: item.name }))
        .sort((a, b) => a.label.localeCompare(b.label))
    : []

  const projectOptions = projectsResult.success
    ? projectsResult.data
        .map((item) => ({ value: item.id, label: item.name }))
        .sort((a, b) => a.label.localeCompare(b.label))
    : []

  const searchedTransactions = searchQuery
    ? allTransactions.filter((item) => matchesSearchQuery(item, searchQuery))
    : allTransactions

  const dateFilteredTransactions = hasDateRange
    ? searchedTransactions.filter((item) => {
        const transactionDate = parseTransactionDate(item.transactionDate)
        if (!transactionDate) return false

        if (fromDate && transactionDate.getTime() < fromDate.getTime()) return false
        if (toDate && transactionDate.getTime() > toDate.getTime()) return false
        return true
      })
    : searchedTransactions

  const filteredTransactions = dateFilteredTransactions.filter((item) => {
    if (
      initialFilterStatuses.length > 0 &&
      !initialFilterStatuses.includes(item.transactionStatus || 'failed')
    ) {
      return false
    }

    if (
      initialFilterTransactionPurposes.length > 0 &&
      !initialFilterTransactionPurposes.includes(item.transactionPurposeId || '')
    ) {
      return false
    }

    if (
      initialFilterSourceAccounts.length > 0 &&
      !initialFilterSourceAccounts.includes(item.sourceAccountId || '')
    ) {
      return false
    }

    if (
      initialFilterDestinationAccounts.length > 0 &&
      !initialFilterDestinationAccounts.includes(item.destinationAccountId || '')
    ) {
      return false
    }

    if (
      initialFilterClients.length > 0 &&
      !initialFilterClients.includes(item.clientId || '')
    ) {
      return false
    }

    if (
      initialFilterProjects.length > 0 &&
      !initialFilterProjects.includes(item.projectId || '')
    ) {
      return false
    }

    return true
  })

  const report = buildTransactionReportData({
    header: {
      title: 'Transactions Report',
      logoUrl: logoUrl || null,
      referenceNumber: null,
      date: new Date().toISOString(),
      fromDate: fromDate ? toLocalDateOnly(fromDate) : null,
      toDate: toDate ? toLocalDateOnly(toDate) : null,
    },
    transactions: filteredTransactions,
  })

  return (
    <Stack>
      <Flex gap="sm" align="start" wrap="nowrap">
        <Link href="/app/records/transactions">
          <ActionIcon
            variant="default"
            size="lg"
            radius="sm"
            aria-label="Back"
            style={{ flexShrink: 0 }}
          >
            <ArrowLeft size={16} />
          </ActionIcon>
        </Link>
        <Flex mih={32} align="center" gap="xs" wrap="nowrap">
          <Title order={5}>Transactions Report</Title>
        </Flex>
      </Flex>
      <PreviewControlPanels
        searchInput={<PreviewSearchInput initialSearch={searchQuery} />}
        logoUrl={logoUrl}
        projectOptions={projectOptions}
        clientOptions={clientOptions}
        initialClients={initialFilterClients}
        initialProjects={initialFilterProjects}
        initialTransactionType={transactionTypeFilter}
        initialFrom={from}
        initialTo={to}
        initialSections={visibleReportSections}
        initialColumns={visibleColumns}
        initialStatuses={initialFilterStatuses}
        initialTransactionPurposes={initialFilterTransactionPurposes}
        initialSourceAccounts={initialFilterSourceAccounts}
        initialDestinationAccounts={initialFilterDestinationAccounts}
        transactionPurposeOptions={transactionPurposeOptions}
        bankOptions={bankOptions}
      />
      {hasDateRange ? (
        <div className={styles['print-area__wrapper']}>
          <div className={styles['print-area']}>
            <StaticTransactionReportDocument
              report={report}
              visibleColumns={visibleColumns}
              transactionTypeFilter={transactionTypeFilter}
              visibleReportSections={visibleReportSections}
            />
          </div>
        </div>
      ) : (
        <Alert
          color="orange"
          variant="outline"
          icon={<AlertTriangle size={16} />}
          title="Date range required"
        >
          A date range must be selected first to load the transactions report.
        </Alert>
      )}
    </Stack>
  )
}
