'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ReportSectionKey } from './reportSections'
import { Alert, Box, Button, Flex, Grid, GridCol, MultiSelect, Stack } from '@mantine/core'
import { CircleCheck } from 'lucide-react'
import {
  DEFAULT_TRANSACTION_REPORT_COLUMNS,
  TRANSACTION_REPORT_COLUMN_OPTIONS,
  type TransactionReportColumnKey,
} from './columns'
import { saveTransactionPreviewTableColumns } from '../../../records/transactions/actions'
import { useMediaQuery } from '@mantine/hooks'
import { ReportSectionsFilter } from './ReportSectionsFilter'
import { StartingBalanceFilter } from './StartingBalanceFilter'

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

const serializeReportColumnKeys = (keys: string[]): string => {
  const valid = keys.filter((item): item is TransactionReportColumnKey =>
    REPORT_COLUMN_KEY_SET.has(item as TransactionReportColumnKey),
  )

  return Array.from(new Set(valid)).join(',')
}

type ReportColumnsFilterProps = {
  initialColumns: TransactionReportColumnKey[]
  initialSections: ReportSectionKey[]
  initialStartingBalance?: string
}

export function ReportColumnsFilter({
  initialColumns,
  initialSections,
  initialStartingBalance,
}: ReportColumnsFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isDesktop = useMediaQuery('(min-width: 48em)')
  const responsivePillsListStyle = useMemo(
    () =>
      isDesktop
        ? {
            flexWrap: 'nowrap' as const,
            overflowX: 'auto' as const,
            maxWidth: '100%' as const,
          }
        : {
            flexWrap: 'wrap' as const,
            overflowX: 'visible' as const,
            maxWidth: '100%' as const,
          },
    [isDesktop],
  )

  const normalizedInitialColumns = useMemo(
    () => parseReportColumnKeys(initialColumns.join(',')),
    [initialColumns],
  )

  const [selectedColumns, setSelectedColumns] =
    useState<TransactionReportColumnKey[]>(normalizedInitialColumns)
  const [selectedSections, setSelectedSections] = useState<ReportSectionKey[]>(initialSections)
  const [startingBalance, setStartingBalance] = useState(initialStartingBalance)
  const [dropdownOpened, setDropdownOpened] = useState(false)
  const [isSavingColumns, setIsSavingColumns] = useState(false)
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error'
    message: string
  } | null>(null)

  useEffect(() => {
    setSelectedColumns(normalizedInitialColumns)
  }, [normalizedInitialColumns])

  useEffect(() => {
    setSelectedSections(initialSections)
  }, [initialSections])

  useEffect(() => {
    setStartingBalance(initialStartingBalance)
  }, [initialStartingBalance])

  const pushColumnsToUrl = (nextColumns: string[]) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('cols', serializeReportColumnKeys(nextColumns))

    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const handleColumnsChange = (nextColumns: string[]) => {
    // When pills are reordered via withPillsReorder, onChange is called with the new order
    const nextColumnKeys = nextColumns as TransactionReportColumnKey[]
    setSelectedColumns(nextColumnKeys)
    setDropdownOpened(false)
  }

  const handleSaveColumns = async () => {
    setIsSavingColumns(true)
    const result = await saveTransactionPreviewTableColumns(selectedColumns)

    if (!result.success) {
      setFeedback({
        tone: 'error',
        message: result.error ?? 'Failed to save shown columns configuration.',
      })
      setIsSavingColumns(false)
      return
    }

    pushColumnsToUrl(selectedColumns)

    const params = new URLSearchParams(searchParams.toString())
    const reportSectionsParam = selectedSections.join(',')
    if (reportSectionsParam) params.set('sections', reportSectionsParam)
    else params.delete('sections')

    if (startingBalance && String(startingBalance).trim()) {
      params.set('sb', String(startingBalance))
    } else {
      params.delete('sb')
    }

    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)

    setFeedback({
      tone: 'success',
      message: 'Shown columns configuration saved.',
    })
    setIsSavingColumns(false)
  }

  return (
    <Stack gap="xs">
      {feedback && (
        <Alert
          variant="outline"
          icon={<CircleCheck size={16} />}
          withCloseButton
          onClose={() => setFeedback(null)}
          color={feedback.tone === 'success' ? 'green' : 'red'}
        >
          {feedback.message}
        </Alert>
      )}
      <Grid>
        <GridCol span={{ base: 12, md: 6 }}>
          <ReportSectionsFilter initialSections={selectedSections} onChange={setSelectedSections} />
        </GridCol>
        <GridCol span={{ base: 12, md: 6 }}>
          <StartingBalanceFilter
            initialStartingBalance={startingBalance}
            onChange={setStartingBalance}
          />
        </GridCol>
      </Grid>

      <Flex justify="flex-end" align="end" gap="sm" direction={{ base: 'column', md: 'row' }}>
        <MultiSelect
          flex={1}
          style={{ flex: 1, minWidth: 0, width: '100%' }}
          label="Table columns"
          placeholder="Shown columns"
          data={TRANSACTION_REPORT_COLUMN_OPTIONS.map((column) => ({
            value: column.value,
            label: column.label,
          }))}
          value={selectedColumns}
          onChange={handleColumnsChange}
          dropdownOpened={dropdownOpened}
          onDropdownOpen={() => setDropdownOpened(true)}
          onDropdownClose={() => setDropdownOpened(false)}
          hidePickedOptions
          searchable
          clearable={false}
          withPillsReorder
          size="sm"
          className="reportColumnsFilter"
          styles={{
            root: { minWidth: 0, width: '100%' },
            input: { minHeight: 36 },
            pillsList: responsivePillsListStyle,
          }}
        />
        <Box w={{ base: '100%', md: 'auto' }}>
          <Button variant="default" fullWidth onClick={handleSaveColumns} loading={isSavingColumns}>
            Save
          </Button>
        </Box>
      </Flex>
    </Stack>
  )
}
