import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Stack, ActionIcon, Title, Flex, Group, Box } from '@mantine/core'
import { ArrowLeft } from 'lucide-react'
import { getFinancialAccountById } from '../../actions'
import {
  getBanks,
  getTransactionPurposes,
  getAllTransactionsForFinancialAccount,
  getUserTransactionPreviewTableColumnsConfig,
  type TransactionStatus,
} from '../../../records/transactions/actions'
import { buildTransactionReportData } from './reportData'
import { PrintButton } from './PrintButton'
import { type TransactionTypeFilterValue } from '@/app/(app)/app/financial-accounts/[id]/preview/TransactionTypeFilter'
import {
  DEFAULT_TRANSACTION_REPORT_COLUMNS,
  TRANSACTION_REPORT_COLUMN_OPTIONS,
  type TransactionReportColumnKey,
} from './columns'
import { parseReportSections } from './reportSections'
import styles from './page.module.scss'
import { StaticTransactionReportDocument } from '@/app/(app)/app/financial-accounts/[id]/preview/components/StaticTransactionReportDocument'
import { PreviewControlPanels } from './PreviewControlPanels'
import { PreviewSearchInput } from './SearchInput'
import { getLatestSharedFinancialReportLink } from './shareActions'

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
  params: Promise<{ id: string }>
  searchParams: Promise<{
    logoUrl?: string
    from?: string
    to?: string
    cols?: string
    sb?: string
    tt?: string
    search?: string
    sections?: string
    statuses?: string
    transactionPurposes?: string
    sourceAccounts?: string
    destinationAccounts?: string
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

const parseOptionalNumberInput = (value?: string): number | null => {
  const normalized = String(value || '').trim()
  if (!normalized) return null

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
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

export default async function FinancialAccountPreviewPage({ params, searchParams }: Props) {
  const { id } = await params
  const {
    logoUrl,
    from,
    to,
    cols,
    sb,
    tt,
    search,
    sections,
    statuses,
    transactionPurposes,
    sourceAccounts,
    destinationAccounts,
  } = await searchParams

  const [
    accountResult,
    transactionsResult,
    previewColumnsResult,
    banksResult,
    purposesResult,
    latestShareResult,
  ] = await Promise.all([
    getFinancialAccountById(id),
    getAllTransactionsForFinancialAccount(id),
    getUserTransactionPreviewTableColumnsConfig(),
    getBanks(),
    getTransactionPurposes(),
    getLatestSharedFinancialReportLink(id),
  ])

  const normalizedColsParam = String(cols || '').trim()
  const visibleColumns = normalizedColsParam
    ? parseReportColumnKeys(normalizedColsParam)
    : parseReportColumnKeys(previewColumnsResult.columns?.join(','))

  if (!accountResult.success || !accountResult.data) {
    redirect('/app/financial-accounts')
  }

  const account = accountResult.data
  const allTransactions = transactionsResult.success ? transactionsResult.data : []

  let fromDate = parseDateInput(from, 'start')
  let toDate = parseDateInput(to, 'end')
  const customStartingBalance = parseOptionalNumberInput(sb)
  const hasCustomStartingBalance = customStartingBalance !== null
  const transactionTypeFilter = parseTransactionTypeFilter(tt)
  const searchQuery = String(search || '').trim()
  const visibleReportSections = parseReportSections(sections)
  const initialFilterStatuses = parseCsvParam(statuses).filter(
    (value): value is TransactionStatus => value === 'completed' || value === 'failed',
  )
  const initialFilterTransactionPurposes = parseCsvParam(transactionPurposes)
  const initialFilterSourceAccounts = parseCsvParam(sourceAccounts)
  const initialFilterDestinationAccounts = parseCsvParam(destinationAccounts)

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

  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    ;[fromDate, toDate] = [toDate, fromDate]
  }

  const searchedTransactions = searchQuery
    ? allTransactions.filter((item) => matchesSearchQuery(item, searchQuery))
    : allTransactions

  const hasDateRange = fromDate || toDate
  const dateFilteredTransactions = hasDateRange
    ? searchedTransactions.filter((item) => {
        const transactionDate = parseTransactionDate(item.transactionDate)
        if (!transactionDate) return false

        if (fromDate && transactionDate.getTime() < fromDate.getTime()) return false
        if (toDate && transactionDate.getTime() > toDate.getTime()) return false
        return true
      })
    : searchedTransactions

  const accountTransactions = dateFilteredTransactions.filter((item) => {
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

    return true
  })

  const report = buildTransactionReportData({
    header: {
      title: account.name,
      logoUrl: account.primaryLogoUrl ?? null,
      referenceNumber: account.id,
      date: new Date().toISOString(),
      fromDate: fromDate ? toLocalDateOnly(fromDate) : null,
      toDate: toDate ? toLocalDateOnly(toDate) : null,
    },
    transactions: accountTransactions,
    allAccountTransactions: allTransactions,
    openingBalance: hasCustomStartingBalance
      ? customStartingBalance
      : typeof account.startingBalance === 'number'
        ? account.startingBalance
        : Number(account.startingBalance || 0),
    useCustomRangeOpeningBalance: hasCustomStartingBalance,
    range: {
      fromDate: fromDate?.toISOString() ?? null,
      toDate: toDate?.toISOString() ?? null,
    },
  })

  const initialShareToken = latestShareResult.success ? latestShareResult.data?.token : undefined
  const initialShareExpiresAt = latestShareResult.success
    ? latestShareResult.data?.expiresAt
    : undefined
  const initialShareIsRevoked = latestShareResult.success
    ? (latestShareResult.data?.isRevoked ?? false) || (latestShareResult.data?.isExpired ?? false)
    : false

  return (
    <Stack>
      <Flex gap="sm" align="start" wrap="nowrap">
        <Link href={`/app/financial-accounts/${account.id}`}>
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
          <Title order={5}>Transaction Report for {account.name}</Title>
        </Flex>
      </Flex>
      <PreviewControlPanels
        financialAccountId={account.id}
        searchInput={<PreviewSearchInput initialSearch={searchQuery} />}
        logoUrl={logoUrl}
        initialStartingBalance={sb}
        initialTransactionType={transactionTypeFilter}
        initialFrom={from}
        initialTo={to}
        initialSections={visibleReportSections}
        initialColumns={visibleColumns}
        initialStatuses={initialFilterStatuses}
        initialTransactionPurposes={initialFilterTransactionPurposes}
        initialSourceAccounts={initialFilterSourceAccounts}
        initialDestinationAccounts={initialFilterDestinationAccounts}
        initialShareToken={initialShareToken}
        initialShareExpiresAt={initialShareExpiresAt}
        initialShareIsRevoked={initialShareIsRevoked}
        transactionPurposeOptions={transactionPurposeOptions}
        bankOptions={bankOptions}
      />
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
    </Stack>
  )
}
