'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ActionIcon, Alert, Anchor, Badge, Button, Flex, Group, TextInput } from '@mantine/core'
import { Clock3, RefreshCw, Search } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/app/(app)/components/ui/DataTable'
import classes from '../page.module.scss'
import { CollapsibleImage } from '../transactions/CollapsibleImage'
import {
  getAttendanceData,
  type AttendanceEntry,
  type AttendanceType,
} from '../../tooling/time-clock/actions'

const typeLabels: Record<AttendanceType, string> = {
  work: 'Work',
  lunch: 'Lunch',
  overtime: 'Overtime',
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '-'
    : date.toLocaleString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
      })
}

function getMapUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}

export default function AttendancePage() {
  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [clientPage, setClientPage] = useState(1)
  const [search, setSearch] = useState('')

  const refresh = async () => {
    setIsLoading(true)
    try {
      const result = await getAttendanceData(true)
      if (!result.success) {
        setError(result.error)
        return
      }
      setError(null)
      setEntries(result.data)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const columns = useMemo<DataTableColumn<AttendanceEntry>[]>(
    () => [
      {
        key: 'name',
        label: 'Name',
        render: (entry) => (
          <Anchor component={Link} href={`/app/records/attendance/${entry.id}`} size="sm">
            {entry.name}
          </Anchor>
        ),
      },
      {
        key: 'type',
        label: 'Type',
        render: (entry) => (
          <Badge color={entry.direction === 'in' ? 'green' : 'orange'} variant="light">
            {typeLabels[entry.type]}
          </Badge>
        ),
      },
      {
        key: 'direction',
        label: 'In/Out',
        render: (entry) => (entry.direction === 'in' ? 'In' : 'Out'),
      },
      {
        key: 'dateTime',
        label: 'Date/Time',
        render: (entry) => formatDateTime(entry.dateTime),
      },
      {
        key: 'location',
        label: 'Location',
        render: (entry) =>
          entry.latitude !== null && entry.longitude !== null ? (
            <Anchor
              href={getMapUrl(entry.latitude, entry.longitude)}
              target="_blank"
              rel="noreferrer"
              size="sm"
            >
              {entry.latitude.toFixed(5)}, {entry.longitude.toFixed(5)}
            </Anchor>
          ) : (
            '-'
          ),
      },
      {
        key: 'photo',
        label: 'Photo',
        render: (entry) =>
          entry.photoUrl ? (
            <CollapsibleImage src={entry.photoUrl} alt={`${entry.name} attendance photo`} />
          ) : (
            '-'
          ),
      },
    ],
    [],
  )

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return entries
    return entries.filter((entry) => entry.name.toLowerCase().includes(query))
  }, [entries, search])

  return (
    <div className={classes.wrapper}>
      <Flex gap={{ base: 'xs', xs: 'xs', md: 'md' }} direction="column">
        <Group justify="space-between" align="center" wrap="wrap">
          <TextInput
            placeholder="Search by name..."
            leftSection={<Search size={16} />}
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value)
              setClientPage(1)
            }}
            style={{ flex: 1, minWidth: 200 }}
          />
          <Group gap="xs" wrap="nowrap">
            <Button
              component={Link}
              href="/app/tooling/time-clock"
              leftSection={<Clock3 size={16} />}
            >
              Open Time Clock
            </Button>
            <ActionIcon
              variant="default"
              size={36}
              aria-label="Refresh data"
              onClick={() => void refresh()}
              disabled={isLoading}
            >
              <RefreshCw size={16} />
            </ActionIcon>
          </Group>
        </Group>

        {error && <Alert color="red">{error}</Alert>}

        <DataTable
          columns={columns}
          data={filteredEntries}
          isLoading={isLoading}
          loadingText="Loading attendance..."
          emptyText="No attendance records yet."
          enableClientPagination
          clientPageSize={10}
          clientPage={clientPage}
          onClientPageChange={setClientPage}
          getRowKey={(entry) => entry.id}
        />
      </Flex>
    </div>
  )
}
