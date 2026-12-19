'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  ActionIcon,
  Box,
  Button,
  Collapse,
  Grid,
  GridCol,
  Group,
  MultiSelect,
  Stack,
} from '@mantine/core'
import { Filter, Settings } from 'lucide-react'
import { useMediaQuery } from '@mantine/hooks'
import { ReportColumnsFilter } from './ReportColumnsFilter'
import { ReportSectionsFilter } from './ReportSectionsFilter'
import { TransactionTypeFilter, type TransactionTypeFilterValue } from './TransactionTypeFilter'
import { DateRangeFilter } from './DateRangeFilter'
import {
  DEFAULT_REPORT_SECTIONS,
  normalizeReportSections,
  type ReportSectionKey,
} from './reportSections'
import type { TransactionReportColumnKey } from './columns'
import { ShareButton } from '@/app/(app)/app/clients/[id]/preview/ShareButton'
import { PrintButton } from '@/app/(app)/app/clients/[id]/preview/PrintButton'
import { CONTAINER_BREAKPOINTS } from '@/constants/breakpoints'

type Option = {
  value: string
  label: string
}

type PreviewControlPanelsProps = {
  clientId?: string
  logoUrl?: string
  searchInput?: ReactNode
  initialProjectId?: string
  projectOptions: Option[]
  clientOptions?: Option[]
  initialClients?: string[]
  initialProjects?: string[]
  initialTransactionType: TransactionTypeFilterValue
  initialFrom?: string
  initialTo?: string
  initialSections: ReportSectionKey[]
  initialColumns: TransactionReportColumnKey[]
  initialStatuses: Array<'completed' | 'failed'>
  initialTransactionPurposes: string[]
  initialSourceAccounts: string[]
  initialDestinationAccounts: string[]
  initialShareToken?: string
  initialShareExpiresAt?: string
  initialShareIsRevoked?: boolean
  transactionPurposeOptions: Option[]
  bankOptions: Option[]
  toolbarLeft?: ReactNode
}

const hasProjectFilter = (value?: string): boolean => {
  return String(value || '').trim().length > 0
}

const serializeCsv = (values: string[]): string => {
  return [...values].filter(Boolean).sort().join(',')
}

export function PreviewControlPanels({
  clientId,
  logoUrl,
  searchInput,
  initialProjectId,
  projectOptions,
  clientOptions,
  initialClients = [],
  initialProjects = [],
  initialTransactionType,
  initialFrom,
  initialTo,
  initialSections,
  initialColumns,
  initialStatuses,
  initialTransactionPurposes,
  initialSourceAccounts,
  initialDestinationAccounts,
  initialShareToken,
  initialShareExpiresAt,
  initialShareIsRevoked,
  transactionPurposeOptions,
  bankOptions,
  toolbarLeft,
}: PreviewControlPanelsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isDesktop = useMediaQuery('(min-width: 48em)')

  const [filterOpen, setFilterOpen] = useState(false)
  const [tableConfigOpen, setTableConfigOpen] = useState(false)
  const [statuses, setStatuses] = useState<string[]>(initialStatuses)
  const [transactionPurposes, setTransactionPurposes] = useState<string[]>(
    initialTransactionPurposes,
  )
  const [sourceAccounts, setSourceAccounts] = useState<string[]>(initialSourceAccounts)
  const [destinationAccounts, setDestinationAccounts] = useState<string[]>(
    initialDestinationAccounts,
  )
  const [clients, setClients] = useState<string[]>(initialClients)
  const [projects, setProjects] = useState<string[]>(initialProjects)
  const [openMultiSelect, setOpenMultiSelect] = useState<string | null>(null)

  const responsivePillsListStyle = useMemo(
    () =>
      isDesktop
        ? {
            flexWrap: 'nowrap' as const,
            overflowX: 'auto' as const,
          }
        : {
            flexWrap: 'wrap' as const,
            overflowX: 'visible' as const,
          },
    [isDesktop],
  )

  const normalizedInitialSections = useMemo(
    () => normalizeReportSections(initialSections),
    [initialSections],
  )
  const normalizedDefaultSections = useMemo(
    () => normalizeReportSections(DEFAULT_REPORT_SECTIONS),
    [],
  )

  const hasCustomSections = useMemo(() => {
    if (normalizedInitialSections.length !== normalizedDefaultSections.length) return true

    return normalizedInitialSections.some(
      (section, index) => section !== normalizedDefaultSections[index],
    )
  }, [normalizedDefaultSections, normalizedInitialSections])

  const activeFilterCount =
    (hasProjectFilter(initialProjectId) ? 1 : 0) +
    (initialTransactionType !== 'all' ? 1 : 0) +
    (hasCustomSections ? 1 : 0) +
    (initialFrom || initialTo ? 1 : 0) +
    initialStatuses.length +
    initialTransactionPurposes.length +
    initialSourceAccounts.length +
    initialDestinationAccounts.length +
    initialClients.length +
    initialProjects.length

  const controlBarStyle = useMemo(
    () => ({
      flexDirection: isDesktop ? ('row' as const) : ('column' as const),
    }),
    [isDesktop],
  )

  const leftColumnStyle = useMemo(
    () => ({
      flex: isDesktop ? ('1 1 0%' as const) : ('1 1 auto' as const),
      minWidth: 0,
      width: '100%',
    }),
    [isDesktop],
  )

  const actionsRowStyle = useMemo(
    () => ({
      flexShrink: 0,
      width: isDesktop ? 'auto' : '100%',
    }),
    [isDesktop],
  )

  useEffect(() => {
    setStatuses(initialStatuses)
  }, [initialStatuses])

  useEffect(() => {
    setTransactionPurposes(initialTransactionPurposes)
  }, [initialTransactionPurposes])

  useEffect(() => {
    setSourceAccounts(initialSourceAccounts)
  }, [initialSourceAccounts])

  useEffect(() => {
    setDestinationAccounts(initialDestinationAccounts)
  }, [initialDestinationAccounts])

  useEffect(() => {
    setClients(initialClients)
  }, [initialClients])

  useEffect(() => {
    setProjects(initialProjects)
  }, [initialProjects])

  const pushFiltersToUrl = (next: {
    statuses?: string[]
    transactionPurposes?: string[]
    sourceAccounts?: string[]
    destinationAccounts?: string[]
    clients?: string[]
    projects?: string[]
  }) => {
    const nextStatuses = next.statuses ?? statuses
    const nextPurposes = next.transactionPurposes ?? transactionPurposes
    const nextSourceAccounts = next.sourceAccounts ?? sourceAccounts
    const nextDestinationAccounts = next.destinationAccounts ?? destinationAccounts
    const nextClients = next.clients ?? clients
    const nextProjects = next.projects ?? projects

    const params = new URLSearchParams(searchParams.toString())

    const serializedStatuses = serializeCsv(nextStatuses)
    if (serializedStatuses) params.set('statuses', serializedStatuses)
    else params.delete('statuses')

    const serializedPurposes = serializeCsv(nextPurposes)
    if (serializedPurposes) params.set('transactionPurposes', serializedPurposes)
    else params.delete('transactionPurposes')

    const serializedSourceAccounts = serializeCsv(nextSourceAccounts)
    if (serializedSourceAccounts) params.set('sourceAccounts', serializedSourceAccounts)
    else params.delete('sourceAccounts')

    const serializedDestinationAccounts = serializeCsv(nextDestinationAccounts)
    if (serializedDestinationAccounts)
      params.set('destinationAccounts', serializedDestinationAccounts)
    else params.delete('destinationAccounts')

    const serializedClients = serializeCsv(nextClients)
    if (serializedClients) params.set('clients', serializedClients)
    else params.delete('clients')

    const serializedProjects = serializeCsv(nextProjects)
    if (serializedProjects) params.set('projects', serializedProjects)
    else params.delete('projects')

    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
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

  const handleClearFilters = () => {
    setStatuses([])
    setTransactionPurposes([])
    setSourceAccounts([])
    setDestinationAccounts([])
    setClients([])
    setProjects([])

    const params = new URLSearchParams(searchParams.toString())
    params.delete('tt')
    params.delete('from')
    params.delete('to')
    params.delete('project')
    params.delete('statuses')
    params.delete('transactionPurposes')
    params.delete('sourceAccounts')
    params.delete('destinationAccounts')
    params.delete('clients')
    params.delete('projects')

    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <Stack gap="xs">
      <Group
        justify="space-between"
        gap="xs"
        align={isDesktop ? 'flex-end' : 'stretch'}
        wrap="nowrap"
        style={controlBarStyle}
      >
        <Stack gap="xs" style={leftColumnStyle}>
          {toolbarLeft ? <Box>{toolbarLeft}</Box> : null}
          {searchInput ? (
            <Box style={{ display: 'flex', flex: 1, minWidth: 0, width: '100%' }}>
              {searchInput}
            </Box>
          ) : null}
        </Stack>
        <Group
          gap="xs"
          align="center"
          justify={isDesktop ? 'flex-end' : 'flex-start'}
          style={actionsRowStyle}
        >
          <ActionIcon
            variant={filterOpen || activeFilterCount > 0 ? 'filled' : 'default'}
            size={36}
            aria-label="Toggle filters"
            onClick={toggleFilterCollapse}
          >
            <Filter size={16} />
          </ActionIcon>
          <ActionIcon
            variant={tableConfigOpen ? 'filled' : 'default'}
            size={36}
            aria-label="Table configuration"
            onClick={toggleTableConfigCollapse}
          >
            <Settings size={16} />
          </ActionIcon>
          <PrintButton />
          {clientId ? (
            <ShareButton
              clientId={clientId}
              initialShareToken={initialShareToken}
              initialShareExpiresAt={initialShareExpiresAt}
              initialIsRevoked={initialShareIsRevoked}
            />
          ) : null}
        </Group>
      </Group>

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
              <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                <TransactionTypeFilter initialTransactionType={initialTransactionType} />
              </GridCol>

              <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                <MultiSelect
                  label="Status"
                  placeholder="All statuses"
                  data={[
                    { value: 'completed', label: 'Completed' },
                    { value: 'failed', label: 'Failed' },
                  ]}
                  value={statuses}
                  onChange={(nextValues) => {
                    setStatuses(nextValues)
                    setOpenMultiSelect(null)
                    pushFiltersToUrl({ statuses: nextValues })
                  }}
                  dropdownOpened={openMultiSelect === 'status'}
                  onDropdownOpen={() => setOpenMultiSelect('status')}
                  onDropdownClose={() => setOpenMultiSelect(null)}
                  clearable
                />
              </GridCol>

              <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                <MultiSelect
                  label="Purpose"
                  placeholder="All purposes"
                  data={transactionPurposeOptions}
                  value={transactionPurposes}
                  onChange={(nextValues) => {
                    setTransactionPurposes(nextValues)
                    setOpenMultiSelect(null)
                    pushFiltersToUrl({ transactionPurposes: nextValues })
                  }}
                  dropdownOpened={openMultiSelect === 'transactionPurpose'}
                  onDropdownOpen={() => setOpenMultiSelect('transactionPurpose')}
                  onDropdownClose={() => setOpenMultiSelect(null)}
                  clearable
                  searchable
                />
              </GridCol>

              <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                <DateRangeFilter
                  logoUrl={logoUrl}
                  initialFrom={initialFrom}
                  initialTo={initialTo}
                />
              </GridCol>

              <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                <MultiSelect
                  label="Source bank"
                  placeholder="All source banks"
                  data={bankOptions}
                  value={sourceAccounts}
                  onChange={(nextValues) => {
                    setSourceAccounts(nextValues)
                    setOpenMultiSelect(null)
                    pushFiltersToUrl({ sourceAccounts: nextValues })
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
              </GridCol>

              <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                <MultiSelect
                  label="Destination bank"
                  placeholder="All destination banks"
                  data={bankOptions}
                  value={destinationAccounts}
                  onChange={(nextValues) => {
                    setDestinationAccounts(nextValues)
                    setOpenMultiSelect(null)
                    pushFiltersToUrl({ destinationAccounts: nextValues })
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
              </GridCol>

              {clientOptions ? (
                <>
                  <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Client"
                      placeholder="All clients"
                      data={clientOptions}
                      value={clients}
                      onChange={(nextValues) => {
                        setClients(nextValues)
                        setOpenMultiSelect(null)
                        pushFiltersToUrl({ clients: nextValues })
                      }}
                      dropdownOpened={openMultiSelect === 'client'}
                      onDropdownOpen={() => setOpenMultiSelect('client')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                      searchable
                      styles={{
                        pillsList: responsivePillsListStyle,
                      }}
                    />
                  </GridCol>

                  <GridCol span={{ base: 12, sm: 6, lg: 3 }}>
                    <MultiSelect
                      label="Project"
                      placeholder="All projects"
                      data={projectOptions}
                      value={projects}
                      onChange={(nextValues) => {
                        setProjects(nextValues)
                        setOpenMultiSelect(null)
                        pushFiltersToUrl({ projects: nextValues })
                      }}
                      dropdownOpened={openMultiSelect === 'project'}
                      onDropdownOpen={() => setOpenMultiSelect('project')}
                      onDropdownClose={() => setOpenMultiSelect(null)}
                      clearable
                      searchable
                      styles={{
                        pillsList: responsivePillsListStyle,
                      }}
                    />
                  </GridCol>
                </>
              ) : null}
            </Grid>
            {activeFilterCount > 0 && (
              <Group justify="flex-end">
                <Button variant="subtle" size="xs" onClick={handleClearFilters}>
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
              borderRadius: 'var(--mantine-radius-sm)',
            }}
          >
            <ReportColumnsFilter
              initialColumns={initialColumns}
              initialSections={initialSections}
              initialProjectId={initialProjectId}
              projectOptions={projectOptions}
              showProjectFilter={!clientOptions}
            />
          </Stack>
        </Collapse>
      </Box>
    </Stack>
  )
}
