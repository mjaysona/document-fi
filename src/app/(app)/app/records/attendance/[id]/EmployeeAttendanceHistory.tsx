'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Anchor, Badge, Paper, Stack, Text } from '@mantine/core'
import { DataTable, type DataTableColumn } from '@/app/(app)/components/ui/DataTable'
import { CollapsibleImage } from '../../transactions/CollapsibleImage'
import type { AttendanceEntry, AttendanceType } from '../../../tooling/time-clock/actions'

type Props = {
  entries: AttendanceEntry[]
  currentEntryId: string
}

const typeLabels: Record<AttendanceType, string> = {
  work: 'Work',
  lunch: 'Lunch',
  overtime: 'Overtime',
}

function formatDateTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '-'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function getMapUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}

export function EmployeeAttendanceHistory({ entries, currentEntryId }: Props) {
  const [clientPage, setClientPage] = useState(1)

  const columns = useMemo<DataTableColumn<AttendanceEntry>[]>(
    () => [
      {
        key: 'dateTime',
        label: 'Date/Time',
        render: (entry) =>
          entry.id === currentEntryId ? (
            <Text size="sm" fw={600}>
              {formatDateTime(entry.dateTime)}
            </Text>
          ) : (
            <Anchor component={Link} href={`/app/records/attendance/${entry.id}`} size="sm">
              {formatDateTime(entry.dateTime)}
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
        key: 'location',
        label: 'Location',
        render: (entry) =>
          entry.latitude !== null && entry.longitude !== null ? (
            <Anchor
              href={getMapUrl(entry.latitude, entry.longitude)}
              target="_blank"
              rel="noreferrer"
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
    [currentEntryId],
  )

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Text size="xs" c="blue" fw={700} tt="uppercase">
          All Attendance ({entries.length})
        </Text>
        <DataTable
          columns={columns}
          data={entries}
          emptyText="No attendance records found."
          enableClientPagination
          clientPageSize={10}
          clientPage={clientPage}
          onClientPageChange={setClientPage}
          getRowKey={(entry) => entry.id}
        />
      </Stack>
    </Paper>
  )
}
