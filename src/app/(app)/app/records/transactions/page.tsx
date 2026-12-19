'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Collapse,
  Combobox,
  Flex,
  Grid,
  Group,
  InputBase,
  MultiSelect,
  Select,
  Stack,
  Text,
  Title,
  TextInput,
  useCombobox,
} from '@mantine/core'
import { CollapsibleImage } from './CollapsibleImage'
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  FileText,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react'
import {
  DataTable,
  type DataTableColumn,
  type DataTablePaginationState,
} from '@/app/(app)/components/ui/DataTable'
import {
  getClients,
  getBanks,
  getProjects,
  getTransactionPurposes,
  getTransactionsPage,
  getUserTransactionTableColumnsConfig,
  saveTransactionTableColumns,
  type BankOption,
  type ClientOption,
  type ProjectOption,
  type TransactionStatus,
  type TransactionPurposeOption,
  type TransactionType,
  type TransactionListSortBy,
  type TransactionListSortOrder,
  type TransactionListItem,
} from './actions'
import {
  TRANSACTION_REPORT_COLUMN_OPTIONS,
  type TransactionReportColumnKey,
} from '../../clients/[id]/preview/columns'
import { CONTAINER_BREAKPOINTS } from '@/constants/breakpoints'
import type { ProjectCurrency } from '@/utilities/projectCurrency'
import classes from '../page.module.scss'
import { useAuth } from '@/app/providers/Auth'
import { hasAppRoleReadAccess } from '@/app/(app)/utils/roleAccess'
import { DatePickerInput } from '@mantine/dates'
import { useMediaQuery } from '@mantine/hooks'

type TransactionTableColumnKey = TransactionReportColumnKey | 'allocatedFunds'

const TRANSACTION_TABLE_COLUMN_OPTIONS = [
  ...TRANSACTION_REPORT_COLUMN_OPTIONS,
  { value: 'allocatedFunds', label: 'Allocated Funds' },
] as const
const TABLE_COLUMN_KEY_SET = new Set<TransactionTableColumnKey>(
  TRANSACTION_TABLE_COLUMN_OPTIONS.map((option) => option.value as TransactionTableColumnKey),
)

const normalizeTableColumnKey = (value: string): TransactionTableColumnKey | null => {
  return TABLE_COLUMN_KEY_SET.has(value as TransactionTableColumnKey)
    ? (value as TransactionTableColumnKey)
    : null
}

const parseTableColumnKeys = (value?: string | null): TransactionTableColumnKey[] => {
  const normalized = String(value || '').trim()
  if (!normalized) return DEFAULT_TABLE_COLUMNS

  const parsed = normalized
    .split(',')
    .map((item) => item.trim())
    .map((item) => normalizeTableColumnKey(item))
    .filter((item): item is TransactionTableColumnKey => Boolean(item))

  const unique = Array.from(new Set(parsed))
  return unique.length > 0 ? unique : DEFAULT_TABLE_COLUMNS
}

const serializeTableColumnKeys = (keys: string[]): string => {
  const valid = keys
    .map((item) => normalizeTableColumnKey(item))
    .filter((item): item is TransactionTableColumnKey => Boolean(item))

  return Array.from(new Set(valid)).join(',')
}

const parseClientPageParam = (value?: string | null): number => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) return 1
  return parsed
}

const parseCsvParam = (value?: string | null): string[] =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

type FeedbackState = {
  tone: 'success' | 'error'
  message: string
}

type SortBy = TransactionListSortBy
type SortOrder = TransactionListSortOrder
type TransactionParentRow = { parent: TransactionListItem }

const SORT_OPTIONS: Array<{ value: SortBy; label: string }> = [
  { value: 'date', label: 'Date' },
  { value: 'amount', label: 'Amount' },
  { value: 'updated', label: 'Last updated' },
]

const DEFAULT_TABLE_COLUMNS: TransactionTableColumnKey[] = [
  'referenceNumber',
  'transactionDate',
  'sourceAccount',
  'destinationAccount',
  'transactionType',
  'totalAmount',
  'transactionStatus',
]

const formatDate = (value?: string): string => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
}

const formatDateTime = (value?: string): string => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

const formatCurrency = (value?: number, currency: ProjectCurrency = 'PHP'): string => {
  if (typeof value !== 'number') return '-'
  return `${currency} ${value.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const formatTotalAmount = (
  amount?: number,
  fee?: number,
  currency: ProjectCurrency = 'PHP',
): string => {
  const hasAmount = typeof amount === 'number'
  const hasFee = typeof fee === 'number'
  if (!hasAmount && !hasFee) return '-'

  const total = (hasAmount ? amount : 0) + (hasFee ? fee : 0)
  return formatCurrency(total, currency)
}

export default function TransactionsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const hasReadAccess = hasAppRoleReadAccess(user?.userRoles, 'transactions')

  // Redirect on client if no access, but do not call router.replace during render
  useEffect(() => {
    if (!hasReadAccess) {
      router.replace('/app/no-access')
    }
  }, [hasReadAccess, router])
  if (!hasReadAccess) return null
  const searchParams = useSearchParams()
  const initialSearch = searchParams.get('search')?.trim() || ''
  const initialSortBy = searchParams.get('sortBy')
  const initialSortOrder = searchParams.get('sortOrder')
  const initialFilterClient = searchParams.get('client')?.trim() || ''
  const initialFilterProject = searchParams.get('project')?.trim() || ''
  const initialFilterTypes = parseCsvParam(searchParams.get('types')).filter(
    (value): value is TransactionType => value === 'debit' || value === 'credit',
  )
  const initialFilterStatuses = parseCsvParam(searchParams.get('statuses')).filter(
    (value): value is TransactionStatus => value === 'completed' || value === 'failed',
  )
  const initialFilterTransactionPurposes = parseCsvParam(searchParams.get('transactionPurposes'))
  const initialFilterSourceAccounts = parseCsvParam(searchParams.get('sourceAccounts'))
  const initialFilterDestinationAccounts = parseCsvParam(searchParams.get('destinationAccounts'))
  const initialStartDate = searchParams.get('startDate')?.trim() || null
  const initialEndDate = searchParams.get('endDate')?.trim() || null
  const isDesktop = useMediaQuery('(min-width: 48em)')

  const responsivePillsListStyle = useMemo(
    () =>
      isDesktop
        ? {
            flexWrap: 'nowrap' as const,
          }
        : {
            flexWrap: 'wrap' as const,
            overflowX: 'visible' as const,
          },
    [isDesktop],
  )

  const [items, setItems] = useState<TransactionListItem[]>([])
  const [banks, setBanks] = useState<BankOption[]>([])
  const [clients, setClients] = useState<ClientOption[]>([])
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [transactionPurposes, setTransactionPurposes] = useState<TransactionPurposeOption[]>([])
  const [isBootstrapping, setIsBootstrapping] = useState(true)
  const [search, setSearch] = useState(initialSearch)
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch)
  const [filterOpen, setFilterOpen] = useState(false)
  const sortCombobox = useCombobox({
    onDropdownClose: () => sortCombobox.resetSelectedOption(),
  })
  const [tableConfigOpen, setTableConfigOpen] = useState(false)
  const [filterClient, setFilterClient] = useState<string | null>(initialFilterClient || null)
  const [filterProject, setFilterProject] = useState<string | null>(initialFilterProject || null)
  const [filterTypes, setFilterTypes] = useState<string[]>(initialFilterTypes)
  const [filterStatuses, setFilterStatuses] = useState<string[]>(initialFilterStatuses)
  const [filterTransactionPurposes, setFilterTransactionPurposes] = useState<string[]>(
    initialFilterTransactionPurposes,
  )
  const [filterSourceAccounts, setFilterSourceAccounts] = useState<string[]>(
    initialFilterSourceAccounts,
  )
  const [filterDestinationAccounts, setFilterDestinationAccounts] = useState<string[]>(
    initialFilterDestinationAccounts,
  )
  const [openMultiSelect, setOpenMultiSelect] = useState<string | null>(null)
  const [datePickerRange, setDatePickerRange] = useState<[string | null, string | null]>([
    initialStartDate,
    initialEndDate,
  ])
  const [filterDateRange, setFilterDateRange] = useState<[string | null, string | null]>([
    initialStartDate,
    initialEndDate,
  ])
  const [sortBy, setSortBy] = useState<SortBy>(
    initialSortBy === 'amount' || initialSortBy === 'updated' || initialSortBy === 'date'
      ? initialSortBy
      : 'date',
  )
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    initialSortOrder === 'asc' || initialSortOrder === 'desc' ? initialSortOrder : 'desc',
  )
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)
  const [isSavingTableColumns, setIsSavingTableColumns] = useState(false)
  const [pagination, setPagination] = useState<DataTablePaginationState | null>(null)
  const [expandedRows, setExpandedRows] = useState<string[]>([])
  const previousResetSignatureRef = useRef<string | null>(null)
  const tableColsParam = searchParams.get('tableCols')
  const pageParam = searchParams.get('page')
  const [selectedTableColumns, setSelectedTableColumns] = useState<TransactionTableColumnKey[]>(
    parseTableColumnKeys(tableColsParam),
  )
  const [clientPage, setClientPage] = useState<number>(parseClientPageParam(pageParam))

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(search)
    }, 250)

    return () => clearTimeout(timeoutId)
  }, [search])

  useEffect(() => {
    let isMounted = true

    const loadInitial = async () => {
      const [banksResult, purposesResult, clientsResult, projectsResult, savedColumnsResult] =
        await Promise.all([
          getBanks(),
          getTransactionPurposes(),
          getClients(),
          getProjects(),
          getUserTransactionTableColumnsConfig(),
        ])

      if (!isMounted) return

      if (banksResult.success) {
        setBanks(banksResult.data)
      }

      if (purposesResult.success) {
        setTransactionPurposes(purposesResult.data)
      }

      if (clientsResult.success) {
        setClients(clientsResult.data)
      }

      if (projectsResult.success) {
        setProjects(projectsResult.data)
      }

      // Initialize table columns: URL params > saved config > defaults
      if (!tableColsParam && savedColumnsResult.success && savedColumnsResult.columns?.length) {
        const parsed = parseTableColumnKeys(savedColumnsResult.columns.join(','))
        setSelectedTableColumns(parsed)
      }

      setIsBootstrapping(false)
    }

    void loadInitial()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    setClientPage(parseClientPageParam(searchParams.get('page')))
  }, [searchParams])

  const pageResetSignature = useMemo(
    () =>
      JSON.stringify({
        filterDateRange,
        filterDestinationAccounts: [...filterDestinationAccounts].sort(),
        filterClient,
        filterProject,
        filterSourceAccounts: [...filterSourceAccounts].sort(),
        filterStatuses: [...filterStatuses].sort(),
        filterTransactionPurposes: [...filterTransactionPurposes].sort(),
        filterTypes: [...filterTypes].sort(),
        sortBy,
        sortOrder,
      }),
    [
      filterDateRange,
      filterDestinationAccounts,
      filterClient,
      filterProject,
      filterSourceAccounts,
      filterStatuses,
      filterTransactionPurposes,
      filterTypes,
      sortBy,
      sortOrder,
    ],
  )

  useEffect(() => {
    if (previousResetSignatureRef.current === null) {
      previousResetSignatureRef.current = pageResetSignature
      return
    }

    if (previousResetSignatureRef.current === pageResetSignature) {
      return
    }

    previousResetSignatureRef.current = pageResetSignature

    if (clientPage === 1) return

    setClientPage(1)
  }, [clientPage, pageResetSignature])

  const transactionsQueryParams = useMemo(
    () => ({
      page: clientPage,
      pageSize: 10,
      search: debouncedSearch,
      clientId: filterClient || null,
      projectId: filterProject || null,
      transactionPurposeIds: [...filterTransactionPurposes].sort(),
      transactionTypes: [...filterTypes]
        .filter((value): value is TransactionType => value === 'debit' || value === 'credit')
        .sort(),
      transactionStatuses: [...filterStatuses]
        .filter((value): value is TransactionStatus => value === 'completed' || value === 'failed')
        .sort(),
      sourceAccountIds: [...filterSourceAccounts].sort(),
      destinationAccountIds: [...filterDestinationAccounts].sort(),
      startDate: filterDateRange[0],
      endDate: filterDateRange[1],
      sortBy,
      sortOrder,
    }),
    [
      clientPage,
      debouncedSearch,
      filterDateRange,
      filterDestinationAccounts,
      filterClient,
      filterProject,
      filterSourceAccounts,
      filterStatuses,
      filterTransactionPurposes,
      filterTypes,
      sortBy,
      sortOrder,
    ],
  )

  const transactionsQuery = useQuery({
    queryKey: ['transactions-page', transactionsQueryParams],
    queryFn: () => getTransactionsPage(transactionsQueryParams),
    enabled: !isBootstrapping,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  useEffect(() => {
    const result = transactionsQuery.data
    if (!result) return

    if (result.success) {
      setItems(result.data)
      setPagination(result.pagination || null)
      if (result.pagination && result.pagination.page !== clientPage) {
        setClientPage(result.pagination.page)
      }
      return
    }

    setItems([])
    setPagination({
      page: 1,
      pageSize: 10,
      totalDocs: 0,
      totalPages: 1,
    })
    setFeedback({
      tone: 'error',
      message: result.error ?? 'Failed to load transactions.',
    })
  }, [clientPage, transactionsQuery.data])

  const hasQueryData = typeof transactionsQuery.data !== 'undefined'
  const isLoading = !hasQueryData && (isBootstrapping || transactionsQuery.isLoading)

  useEffect(() => {
    if (isBootstrapping) return

    const params = new URLSearchParams(searchParams.toString())

    const normalizedSearch = search.trim()
    if (normalizedSearch) params.set('search', normalizedSearch)
    else params.delete('search')

    if (clientPage > 1) params.set('page', String(clientPage))
    else params.delete('page')

    const serializedColumns = serializeTableColumnKeys(selectedTableColumns)
    if (serializedColumns) params.set('tableCols', serializedColumns)
    else params.delete('tableCols')

    if (filterClient) params.set('client', filterClient)
    else params.delete('client')

    if (filterProject) params.set('project', filterProject)
    else params.delete('project')

    const typeValues = [...filterTypes]
      .filter((value): value is TransactionType => value === 'debit' || value === 'credit')
      .sort()
    if (typeValues.length > 0) params.set('types', typeValues.join(','))
    else params.delete('types')

    const statusValues = [...filterStatuses]
      .filter((value): value is TransactionStatus => value === 'completed' || value === 'failed')
      .sort()
    if (statusValues.length > 0) params.set('statuses', statusValues.join(','))
    else params.delete('statuses')

    const purposeValues = [...filterTransactionPurposes].filter(Boolean).sort()
    if (purposeValues.length > 0) params.set('transactionPurposes', purposeValues.join(','))
    else params.delete('transactionPurposes')

    const sourceValues = [...filterSourceAccounts].filter(Boolean).sort()
    if (sourceValues.length > 0) params.set('sourceAccounts', sourceValues.join(','))
    else params.delete('sourceAccounts')

    const destinationValues = [...filterDestinationAccounts].filter(Boolean).sort()
    if (destinationValues.length > 0) params.set('destinationAccounts', destinationValues.join(','))
    else params.delete('destinationAccounts')

    if (filterDateRange[0]) params.set('startDate', filterDateRange[0])
    else params.delete('startDate')

    if (filterDateRange[1]) params.set('endDate', filterDateRange[1])
    else params.delete('endDate')

    if (sortBy !== 'date') params.set('sortBy', sortBy)
    else params.delete('sortBy')

    if (sortOrder !== 'desc') params.set('sortOrder', sortOrder)
    else params.delete('sortOrder')

    const nextQuery = params.toString()
    const currentQuery = searchParams.toString()
    if (nextQuery === currentQuery) return

    router.replace(
      nextQuery ? `/app/records/transactions?${nextQuery}` : '/app/records/transactions',
    )
  }, [
    clientPage,
    filterDateRange,
    filterDestinationAccounts,
    filterClient,
    filterProject,
    filterSourceAccounts,
    filterStatuses,
    filterTransactionPurposes,
    filterTypes,
    isBootstrapping,
    router,
    search,
    searchParams,
    selectedTableColumns,
    sortBy,
    sortOrder,
  ])

  const handleClientPageChange = (nextPage: number) => {
    setClientPage(nextPage)
  }

  const handleSearchChange = (value: string) => {
    setSearch(value)
    if (clientPage !== 1) {
      setClientPage(1)
    }
  }

  const handleDateRangeChange = (nextRange: [string | null, string | null]) => {
    setDatePickerRange(nextRange)

    const [startDate, endDate] = nextRange
    if (!startDate && !endDate) {
      setFilterDateRange([null, null])
      return
    }

    if (startDate && endDate) {
      setFilterDateRange(nextRange)
    }
  }

  const handleTableColumnsChange = (nextColumns: string[]) => {
    const parsed = parseTableColumnKeys(nextColumns.join(','))
    setSelectedTableColumns(parsed)
    setOpenMultiSelect(null)
  }

  const toggleFilterCollapse = () => {
    setFilterOpen((open) => {
      const next = !open
      if (next) setTableConfigOpen(false)
      return next
    })
  }

  const toggleTableConfigCollapse = () => {
    setTableConfigOpen((open) => {
      const next = !open
      if (next) setFilterOpen(false)
      return next
    })
  }

  const handleSaveTableColumns = async () => {
    setIsSavingTableColumns(true)
    const result = await saveTransactionTableColumns(selectedTableColumns)

    if (!result.success) {
      setFeedback({
        tone: 'error',
        message: result.error ?? 'Failed to save table columns configuration.',
      })
      setIsSavingTableColumns(false)
      return
    }

    setFeedback({
      tone: 'success',
      message: 'Table columns configuration saved.',
    })
    setIsSavingTableColumns(false)
  }

  const selectedTableColumnOptions = useMemo(() => {
    const labelMap = new Map(
      TRANSACTION_TABLE_COLUMN_OPTIONS.map((option) => [option.value, option.label]),
    )
    return selectedTableColumns.map((key) => ({ key, label: labelMap.get(key) || key }))
  }, [selectedTableColumns])

  const clientOptions = useMemo(
    () =>
      clients
        .map((client) => ({
          value: client.id,
          label: client.name,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [clients],
  )

  const projectOptions = useMemo(
    () =>
      projects
        .filter(
          (project) => !filterClient || !project.clientId || project.clientId === filterClient,
        )
        .map((project) => ({
          value: project.id,
          label: project.name,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [filterClient, projects],
  )

  const sourceAccountOptions = useMemo(
    () =>
      banks
        .map((bank) => ({
          value: bank.id,
          label:
            bank.name && bank.shortName
              ? `${bank.name} (${bank.shortName})`
              : bank.name || bank.shortName || bank.code || bank.id,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [banks],
  )

  const transactionPurposeOptions = useMemo(
    () =>
      transactionPurposes
        .map((purpose) => ({
          value: purpose.id,
          label: purpose.name,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [transactionPurposes],
  )

  const destinationAccountOptions = useMemo(
    () =>
      banks
        .map((bank) => ({
          value: bank.id,
          label:
            bank.name && bank.shortName
              ? `${bank.name} (${bank.shortName})`
              : bank.name || bank.shortName || bank.code || bank.id,
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [banks],
  )

  const activeFilterCount =
    (filterClient ? 1 : 0) +
    (filterProject ? 1 : 0) +
    filterTypes.length +
    filterStatuses.length +
    filterTransactionPurposes.length +
    filterSourceAccounts.length +
    filterDestinationAccounts.length +
    (filterDateRange[0] || filterDateRange[1] ? 1 : 0)

  const parentRows = useMemo<TransactionParentRow[]>(() => {
    return items.map((parent) => ({ parent }))
  }, [items])

  const columns = useMemo<DataTableColumn<TransactionParentRow>[]>(() => {
    const byKey: Record<TransactionTableColumnKey, DataTableColumn<TransactionParentRow>> = {
      referenceNumber: {
        key: 'referenceNumber',
        label: 'Reference #',
        render: (row) => (
          <span
            style={{ cursor: 'pointer', textDecoration: 'underline' }}
            onClick={(event) => {
              event.stopPropagation()
              router.push(`/app/records/transactions/${row.parent.id}/edit`)
            }}
          >
            {row.parent.referenceNumber || '-'}
          </span>
        ),
      },
      receiptImage: {
        key: 'receiptImage',
        label: 'Receipt image',
        render: (row) => {
          const url = row.parent.receiptImage?.url || null
          if (!url) return '-'
          return <CollapsibleImage src={url} alt="Receipt" width="100%" maxWidth="200" />
        },
      },
      transactionDate: {
        key: 'transactionDate',
        label: 'Transaction date',
        render: (row) => formatDateTime(row.parent.transactionDate),
      },
      transactionType: {
        key: 'transactionType',
        label: 'Type',
        render: (row) => {
          if (!row.parent.transactionType) return '-'
          return (
            <Badge
              color={row.parent.transactionType === 'debit' ? 'blue' : 'grape'}
              variant="light"
              tt="capitalize"
            >
              {row.parent.transactionType}
            </Badge>
          )
        },
      },
      transactionStatus: {
        key: 'transactionStatus',
        label: 'Status',
        render: (row) => (
          <Badge
            color={row.parent.transactionStatus === 'failed' ? 'red' : 'teal'}
            variant="light"
            tt="capitalize"
          >
            {row.parent.transactionStatus || '-'}
          </Badge>
        ),
      },
      sourceAccount: {
        key: 'sourceAccount',
        label: 'Source bank',
        render: (row) => row.parent.sourceAccountName || '-',
      },
      destinationAccount: {
        key: 'destinationAccount',
        label: 'Destination bank',
        render: (row) => row.parent.destinationAccountName || '-',
      },
      project: {
        key: 'project',
        label: 'Project',
        render: (row) => row.parent.projectName || '-',
      },
      client: {
        key: 'client',
        label: 'Client',
        render: (row) => row.parent.clientName || '-',
      },
      transactionPurpose: {
        key: 'transactionPurpose',
        label: 'Transaction purpose',
        render: (row) => {
          if (!row.parent.transactionPurposeName) return '-'
          return (
            <Badge color="cyan" variant="light" tt="capitalize">
              {row.parent.transactionPurposeName}
            </Badge>
          )
        },
      },
      from: {
        key: 'from',
        label: 'From',
        render: (row) => row.parent.from || '-',
      },
      to: {
        key: 'to',
        label: 'To',
        render: (row) => row.parent.to || '-',
      },
      sender: {
        key: 'sender',
        label: 'Sender',
        render: (row) => row.parent.sender || '-',
      },
      receiver: {
        key: 'receiver',
        label: 'Receiver',
        render: (row) => row.parent.receiver || '-',
      },
      amount: {
        key: 'amount',
        label: 'Amount',
        render: (row) => formatCurrency(row.parent.amount, row.parent.projectCurrency),
      },
      transactionFee: {
        key: 'transactionFee',
        label: 'Fee',
        render: (row) => formatCurrency(row.parent.transactionFee, row.parent.projectCurrency),
      },
      totalAmount: {
        key: 'totalAmount',
        label: 'Total amount',
        render: (row) =>
          formatTotalAmount(
            row.parent.amount,
            row.parent.transactionFee,
            row.parent.projectCurrency,
          ),
      },
      allocatedFunds: {
        key: 'allocatedFunds',
        label: 'Allocated funds',
        render: (row) => formatCurrency(row.parent.allocatedFunds),
      },
      description: {
        key: 'description',
        label: 'Description',
        render: (row) => row.parent.description || '-',
      },
      particulars: {
        key: 'particulars',
        label: 'Particulars',
        render: (row) => row.parent.particulars || '-',
      },
      lastUpdated: {
        key: 'lastUpdated',
        label: 'Last updated',
        render: (row) => formatDateTime(row.parent.lastUpdated),
      },
    }

    const activeColumns =
      selectedTableColumns.length > 0 ? selectedTableColumns : DEFAULT_TABLE_COLUMNS

    return activeColumns.map((key) => byKey[key]).filter(Boolean)
  }, [router, selectedTableColumns])

  return (
    <div className={classes.wrapper}>
      <Flex gap={{ base: 'xs', xs: 'xs', md: 'md' }} direction="column">
        <Group gap="xs" align="center">
          <TextInput
            placeholder="Search by reference, description, particulars, from, or to..."
            leftSection={<Search size={16} />}
            value={search}
            onChange={(e) => handleSearchChange(e.currentTarget.value)}
            style={{ flex: 1 }}
          />
        </Group>
        <Flex
          gap={{ base: 'xs', xs: 'xs', md: 'sm' }}
          align="center"
          wrap="wrap"
        >
          <Group
            className={classes['transactions-toolbar__sort']}
            gap="xs"
            wrap="nowrap"
          >
            <Combobox
              store={sortCombobox}
              withinPortal={false}
              onOptionSubmit={(value) => {
                if (value === 'date' || value === 'amount' || value === 'updated') {
                  setSortBy(value)
                  setSortOrder('desc')
                }
                sortCombobox.closeDropdown()
              }}
            >
              <Combobox.Target>
                <InputBase
                  className={classes['transactions-toolbar__sort-select']}
                  component="button"
                  type="button"
                  pointer
                  aria-label="Sort by"
                  rightSection={<Combobox.Chevron />}
                  rightSectionPointerEvents="none"
                  onClick={() => sortCombobox.toggleDropdown()}
                  disabled={isLoading}
                  size="sm"
                >
                  <Group gap={6} wrap="nowrap" align="baseline">
                    <Text component="span" fz="inherit" c="dimmed" fw={500}>
                      Sort:
                    </Text>
                    <Text component="span" fz="inherit" truncate>
                      {SORT_OPTIONS.find((option) => option.value === sortBy)?.label ?? 'Date'}
                    </Text>
                  </Group>
                </InputBase>
              </Combobox.Target>

              <Combobox.Dropdown>
                <Combobox.Options>
                  {SORT_OPTIONS.map((option) => (
                    <Combobox.Option
                      value={option.value}
                      key={option.value}
                      active={option.value === sortBy}
                    >
                      {option.label}
                    </Combobox.Option>
                  ))}
                </Combobox.Options>
              </Combobox.Dropdown>
            </Combobox>
            <ActionIcon
              className={classes['transactions-toolbar__action-btn']}
              variant="default"
              size={36}
              aria-label={sortOrder === 'asc' ? 'Sort ascending' : 'Sort descending'}
              onClick={() => setSortOrder((current) => (current === 'asc' ? 'desc' : 'asc'))}
              disabled={isLoading}
            >
              {sortOrder === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
            </ActionIcon>
          </Group>
          <Group
            className={classes['transactions-toolbar__primary']}
            w={{ base: '100%', md: 'auto' }}
            gap="xs"
            wrap="nowrap"
          >
            <Button
              flex={{ base: 1, md: '0 0 auto' }}
              variant="filled"
              size="sm"
              leftSection={<Plus size={14} />}
              onClick={() => router.push('/app/records/transactions/add')}
            >
              New transaction
            </Button>
            <Button
              flex={{ base: 1, md: '0 0 auto' }}
              variant="default"
              size="sm"
              leftSection={<FileText size={14} />}
              onClick={() => router.push('/app/records/transactions/report')}
            >
              Report
            </Button>
          </Group>
          <Group
            className={classes['transactions-toolbar__actions']}
            gap="xs"
            align="center"
            wrap="nowrap"
          >
            <ActionIcon
              className={classes['transactions-toolbar__action-btn']}
              variant="default"
              size={36}
              aria-label="Refresh data"
              onClick={() => transactionsQuery.refetch()}
              disabled={isLoading}
            >
              <RefreshCw size={16} />
            </ActionIcon>
            <ActionIcon
              className={classes['transactions-toolbar__action-btn']}
              variant={filterOpen || activeFilterCount > 0 ? 'filled' : 'default'}
              size={36}
              aria-label="Toggle filters"
              onClick={toggleFilterCollapse}
            >
              <Filter size={16} />
            </ActionIcon>
            <ActionIcon
              className={classes['transactions-toolbar__action-btn']}
              variant={tableConfigOpen ? 'filled' : 'default'}
              size={36}
              aria-label="Table configuration"
              onClick={toggleTableConfigCollapse}
            >
              <Settings size={16} />
            </ActionIcon>
          </Group>
        </Flex>
        {feedback && (
          <Alert
            mt="sm"
            variant="outline"
            icon={<CircleCheck size={16} />}
            withCloseButton
            onClose={() => setFeedback(null)}
            color={feedback.tone === 'success' ? 'green' : 'red'}
          >
            {feedback.message}
          </Alert>
        )}
        {!isLoading && (filterOpen || tableConfigOpen) && (
          <Box>
            <Collapse expanded={filterOpen} transitionDuration={0}>
              <Stack
                gap="xs"
                p="sm"
                style={{
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-sm)',
                }}
              >
                <Grid
                  type="container"
                  breakpoints={CONTAINER_BREAKPOINTS}
                  grow
                  gap="sm"
                  justify="space-between"
                >

                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <Select
                      label="Client"
                      placeholder="Client"
                      data={clientOptions}
                      value={filterClient}
                      onChange={(value) => {
                        setFilterClient(value)
                        const selectedProject = projects.find(
                          (project) => project.id === filterProject,
                        )
                        if (selectedProject?.clientId && selectedProject.clientId !== value) {
                          setFilterProject(null)
                        }
                      }}
                      clearable
                      searchable
                      disabled={isLoading}
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <Select
                      label="Project"
                      placeholder="Project"
                      data={projectOptions}
                      value={filterProject}
                      onChange={(value) => {
                        setFilterProject(value)
                        const selectedProject = projects.find((project) => project.id === value)
                        if (selectedProject?.clientId) {
                          setFilterClient(selectedProject.clientId)
                        }
                      }}
                      clearable
                      searchable
                      disabled={isLoading}
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Type"
                      placeholder="All types"
                      data={[
                        { value: 'debit', label: 'Debit' },
                        { value: 'credit', label: 'Credit' },
                      ]}
                      value={filterTypes}
                      onChange={(nextValues) => {
                        setFilterTypes(nextValues)
                        setOpenMultiSelect(null)
                      }}
                      dropdownOpened={openMultiSelect === 'type'}
                      onDropdownOpen={() => setOpenMultiSelect('type')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Status"
                      placeholder="All statuses"
                      data={[
                        { value: 'completed', label: 'Completed' },
                        { value: 'failed', label: 'Failed' },
                      ]}
                      value={filterStatuses}
                      onChange={(nextValues) => {
                        setFilterStatuses(nextValues)
                        setOpenMultiSelect(null)
                      }}
                      dropdownOpened={openMultiSelect === 'status'}
                      onDropdownOpen={() => setOpenMultiSelect('status')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Purpose"
                      placeholder="All purposes"
                      data={transactionPurposeOptions}
                      value={filterTransactionPurposes}
                      onChange={(nextValues) => {
                        setFilterTransactionPurposes(nextValues)
                        setOpenMultiSelect(null)
                      }}
                      dropdownOpened={openMultiSelect === 'transactionPurpose'}
                      onDropdownOpen={() => setOpenMultiSelect('transactionPurpose')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                      searchable
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <DatePickerInput
                      type="range"
                      label="Date Range"
                      valueFormat="MM/DD/YY"
                      placeholder="Pick date range"
                      value={datePickerRange}
                      onChange={handleDateRangeChange}
                      clearable
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Source account"
                      placeholder="All source accounts"
                      data={sourceAccountOptions}
                      value={filterSourceAccounts}
                      onChange={(nextValues) => {
                        setFilterSourceAccounts(nextValues)
                        setOpenMultiSelect(null)
                      }}
                      dropdownOpened={openMultiSelect === 'sourceAccount'}
                      onDropdownOpen={() => setOpenMultiSelect('sourceAccount')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                      searchable
                      styles={{
                        pillsList: responsivePillsListStyle,
                      }}
                    />
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Destination Account"
                      placeholder="All destination accounts"
                      data={destinationAccountOptions}
                      value={filterDestinationAccounts}
                      onChange={(nextValues) => {
                        setFilterDestinationAccounts(nextValues)
                        setOpenMultiSelect(null)
                      }}
                      dropdownOpened={openMultiSelect === 'destinationAccount'}
                      onDropdownOpen={() => setOpenMultiSelect('destinationAccount')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                      searchable
                      styles={{
                        pillsList: responsivePillsListStyle,
                      }}
                    />
                  </Grid.Col>
                </Grid>
                {activeFilterCount > 0 && (
                  <Group justify="flex-end">
                    <Button
                      variant="subtle"
                      size="xs"
                      onClick={() => {
                        setFilterClient(null)
                        setFilterProject(null)
                        setFilterTypes([])
                        setFilterStatuses([])
                        setFilterTransactionPurposes([])
                        setFilterSourceAccounts([])
                        setFilterDestinationAccounts([])
                        setDatePickerRange([null, null])
                        setFilterDateRange([null, null])
                      }}
                    >
                      Clear filters ({activeFilterCount})
                    </Button>
                  </Group>
                )}
              </Stack>
            </Collapse>
            <Collapse expanded={tableConfigOpen} transitionDuration={0}>
              <Stack
                gap="xs"
                p="sm"
                style={{
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-md)',
                }}
              >
                <Flex
                  justify="flex-end"
                  align="end"
                  gap="sm"
                  direction={{ base: 'column', sm: 'row' }}
                >
                  <MultiSelect
                    flex={6}
                    label="Table columns"
                    placeholder="Shown table columns"
                    data={TRANSACTION_TABLE_COLUMN_OPTIONS.map((column) => ({
                      value: column.value,
                      label: column.label,
                    }))}
                    value={selectedTableColumns}
                    onChange={handleTableColumnsChange}
                    dropdownOpened={openMultiSelect === 'tableColumns'}
                    onDropdownOpen={() => setOpenMultiSelect('tableColumns')}
                    onDropdownClose={() => setOpenMultiSelect(null)}
                    hidePickedOptions
                    searchable
                    clearable={false}
                    withPillsReorder
                    size="sm"
                    styles={{
                      root: { minWidth: 100 },
                      input: { minHeight: 36 },
                      pillsList: responsivePillsListStyle,
                    }}
                  />
                  <Box w={{ base: '100%', sm: 'auto' }}>
                    <Button
                      variant="default"
                      fullWidth
                      onClick={handleSaveTableColumns}
                      loading={isSavingTableColumns}
                    >
                      Save
                    </Button>
                  </Box>
                </Flex>
              </Stack>
            </Collapse>
          </Box>
        )}
        <DataTable
          columns={columns}
          data={parentRows}
          isLoading={isLoading}
          loadingText="Loading transactions..."
          emptyText="No transactions found."
          pagination={pagination ?? undefined}
          onPageChange={handleClientPageChange}
          getRowKey={(row) => row.parent.id}
          onRowClick={(row) => {
            setExpandedRows((current) =>
              current.includes(row.parent.id)
                ? current.filter((id) => id !== row.parent.id)
                : [...current, row.parent.id],
            )
          }}
          isRowExpanded={(row) => expandedRows.includes(row.parent.id)}
          renderExpandedRow={(row: TransactionParentRow): React.ReactNode => {
            return (
              <Stack gap="md" p="sm" className={classes['expanded-content']}>
                <Group gap="md" justify="space-between">
                  <Group>
                    <Text size="xs">Created: {formatDate(row.parent.createdAt)}</Text>
                    <Text size="xs">Updated: {formatDate(row.parent.lastUpdated)}</Text>
                  </Group>
                </Group>
                <div className={classes['detail-grid']}>
                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Reference #
                    </Text>
                    <Text size="sm">{row.parent.referenceNumber || '-'}</Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Transaction date
                    </Text>
                    <Text size="sm">{formatDateTime(row.parent.transactionDate)}</Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Type
                    </Text>
                    <Text size="sm" tt="capitalize">
                      {row.parent.transactionType || '-'}
                    </Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Status
                    </Text>
                    <Text size="sm" tt="capitalize">
                      {row.parent.transactionStatus || '-'}
                    </Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      From
                    </Text>
                    <Text size="sm">{row.parent.from || '-'}</Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Source bank
                    </Text>
                    <Text size="sm">{row.parent.sourceAccountName || '-'}</Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      To
                    </Text>
                    <Text size="sm">{row.parent.to || '-'}</Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Destination bank
                    </Text>
                    <Text size="sm">{row.parent.destinationAccountName || '-'}</Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Amount
                    </Text>
                    <Text size="sm">
                      {formatCurrency(row.parent.amount, row.parent.projectCurrency)}
                    </Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Fee
                    </Text>
                    <Text size="sm">
                      {formatCurrency(row.parent.transactionFee, row.parent.projectCurrency)}
                    </Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Total amount
                    </Text>
                    <Text size="sm">
                      {formatTotalAmount(
                        row.parent.amount,
                        row.parent.transactionFee,
                        row.parent.projectCurrency,
                      )}
                    </Text>
                  </Flex>

                  <Flex direction="column" className={classes.detailItem}>
                    <Text size="xs" c="dimmed">
                      Allocated funds
                    </Text>
                    <Text size="sm">{formatCurrency(row.parent.allocatedFunds)}</Text>
                  </Flex>
                  <Flex
                    direction="column"
                    className={`${classes.detailItem} ${classes['detail-item--wide']}`}
                  >
                    <Text size="xs" c="dimmed">
                      Description
                    </Text>
                    <Text size="sm">{row.parent.description || '-'}</Text>
                  </Flex>
                  {row.parent.particulars ? (
                    <Flex
                      direction="column"
                      className={`${classes.detailItem} ${classes['detail-item--wide']}`}
                    >
                      <Text size="xs" c="dimmed">
                        Particulars
                      </Text>
                      <Text size="sm">{row.parent.particulars}</Text>
                    </Flex>
                  ) : null}
                </div>
              </Stack>
            )
          }}
        />
      </Flex>
    </div>
  )
}
