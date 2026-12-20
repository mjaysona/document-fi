'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Anchor, Badge, Paper, Stack, Table, Text } from '@mantine/core'
import { DataTable, type DataTableColumn } from '@/app/(app)/components/ui/DataTable'
import { CollapsibleImage } from '../../transactions/CollapsibleImage'
import type {
  AttendanceEntry,
  AttendanceTeamMember,
  AttendanceType,
} from '../../../tooling/time-clock/actions'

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

export function EmployeeAttendanceHistory({ entries, currentEntryId }: Props) {
  const [clientPage, setClientPage] = useState(1)

  const columns = useMemo<DataTableColumn<AttendanceEntry>[]>(
    () => [
      {
        key: 'dateTime',
        label: 'Photo Date/Time',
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
        label: 'Photo Location',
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
        key: 'submittedAt',
        label: 'Entry Date/Time',
        render: (entry) => (entry.submittedAt ? formatDateTime(entry.submittedAt) : '-'),
      },
      {
        key: 'deviceLocation',
        label: 'Device Location',
        render: (entry) =>
          entry.deviceLatitude !== null && entry.deviceLongitude !== null ? (
            <Anchor
              href={getMapUrl(entry.deviceLatitude, entry.deviceLongitude)}
              target="_blank"
              rel="noreferrer"
              size="sm"
            >
              {entry.deviceLatitude.toFixed(5)}, {entry.deviceLongitude.toFixed(5)}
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
          isRowExpanded={(entry) => entry.teamMembers.length > 0}
          renderExpandedRow={(entry) => (
            <Stack gap="xs" py="xs" px="sm">
              <Text size="xs" c="dimmed" fw={600}>
                Team Members ({entry.teamMembers.length})
              </Text>
              <Table
                withTableBorder
                withColumnBorders
                horizontalSpacing="xs"
                verticalSpacing={4}
                fz="sm"
              >
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Name</Table.Th>
                    <Table.Th>Type</Table.Th>
                    <Table.Th>In/Out</Table.Th>
                    <Table.Th>Photo Date/Time</Table.Th>
                    <Table.Th>Photo Location</Table.Th>
                    <Table.Th>Entry Date/Time</Table.Th>
                    <Table.Th>Device Location</Table.Th>
                    <Table.Th>Photo</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {entry.teamMembers.map((member) => (
                    <Table.Tr key={member.id}>
                      <Table.Td>
                        {member.attendanceId ? (
                          <Anchor
                            component={Link}
                            href={`/app/records/attendance/${member.attendanceId}`}
                            size="sm"
                          >
                            {member.name}
                          </Anchor>
                        ) : (
                          <Text size="sm">{member.name}</Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {member.type ? (
                          <Badge
                            color={member.direction === 'in' ? 'green' : 'orange'}
                            variant="light"
                          >
                            {typeLabels[member.type]}
                          </Badge>
                        ) : (
                          <Text size="sm">-</Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">
                          {member.direction ? (member.direction === 'in' ? 'In' : 'Out') : '-'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">
                          {member.dateTime ? formatDateTime(member.dateTime) : '-'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        {member.latitude !== null && member.longitude !== null ? (
                          <Anchor
                            href={getMapUrl(member.latitude, member.longitude)}
                            target="_blank"
                            rel="noreferrer"
                            size="sm"
                          >
                            {member.latitude.toFixed(5)}, {member.longitude.toFixed(5)}
                          </Anchor>
                        ) : (
                          <Text size="sm">-</Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">
                          {member.submittedAt ? formatDateTime(member.submittedAt) : '-'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        {member.deviceLatitude !== null && member.deviceLongitude !== null ? (
                          <Anchor
                            href={getMapUrl(member.deviceLatitude, member.deviceLongitude)}
                            target="_blank"
                            rel="noreferrer"
                            size="sm"
                          >
                            {member.deviceLatitude.toFixed(5)}, {member.deviceLongitude.toFixed(5)}
                          </Anchor>
                        ) : (
                          <Text size="sm">-</Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {member.photoUrl ? (
                          <CollapsibleImage
                            src={member.photoUrl}
                            alt={`${member.name} attendance photo`}
                          />
                        ) : (
                          <Text size="sm">-</Text>
                        )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Stack>
          )}
        />
      </Stack>
    </Paper>
  )
}

export function TeamMembersEntryTile({ teamMembers }: { teamMembers: AttendanceTeamMember[] }) {
  const [clientPage, setClientPage] = useState(1)

  const sortedTeamMembers = useMemo(() => {
    const toTimestamp = (member: AttendanceTeamMember): number => {
      const value = member.submittedAt || member.dateTime
      if (!value) return 0
      const parsed = new Date(value).getTime()
      return Number.isNaN(parsed) ? 0 : parsed
    }
    return [...teamMembers].sort((a, b) => toTimestamp(b) - toTimestamp(a))
  }, [teamMembers])

  const columns = useMemo<DataTableColumn<AttendanceTeamMember>[]>(
    () => [
      {
        key: 'name',
        label: 'Name',
        render: (member) =>
          member.attendanceId ? (
            <Anchor component={Link} href={`/app/records/attendance/${member.attendanceId}`} size="sm">
              {member.name}
            </Anchor>
          ) : (
            <Text size="sm">{member.name}</Text>
          ),
      },
      {
        key: 'type',
        label: 'Type',
        render: (member) =>
          member.type ? (
            <Badge color={member.direction === 'in' ? 'green' : 'orange'} variant="light">
              {typeLabels[member.type]}
            </Badge>
          ) : (
            '-'
          ),
      },
      {
        key: 'direction',
        label: 'In/Out',
        render: (member) =>
          member.direction ? (member.direction === 'in' ? 'In' : 'Out') : '-',
      },
      {
        key: 'dateTime',
        label: 'Photo Date/Time',
        render: (member) => (member.dateTime ? formatDateTime(member.dateTime) : '-'),
      },
      {
        key: 'location',
        label: 'Photo Location',
        render: (member) =>
          member.latitude !== null && member.longitude !== null ? (
            <Anchor
              href={getMapUrl(member.latitude, member.longitude)}
              target="_blank"
              rel="noreferrer"
              size="sm"
            >
              {member.latitude.toFixed(5)}, {member.longitude.toFixed(5)}
            </Anchor>
          ) : (
            '-'
          ),
      },
      {
        key: 'submittedAt',
        label: 'Entry Date/Time',
        render: (member) => (member.submittedAt ? formatDateTime(member.submittedAt) : '-'),
      },
      {
        key: 'deviceLocation',
        label: 'Device Location',
        render: (member) =>
          member.deviceLatitude !== null && member.deviceLongitude !== null ? (
            <Anchor
              href={getMapUrl(member.deviceLatitude, member.deviceLongitude)}
              target="_blank"
              rel="noreferrer"
              size="sm"
            >
              {member.deviceLatitude.toFixed(5)}, {member.deviceLongitude.toFixed(5)}
            </Anchor>
          ) : (
            '-'
          ),
      },
      {
        key: 'photo',
        label: 'Photo',
        render: (member) =>
          member.photoUrl ? (
            <CollapsibleImage src={member.photoUrl} alt={`${member.name} attendance photo`} />
          ) : (
            '-'
          ),
      },
    ],
    [],
  )

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Text size="xs" c="blue" fw={700} tt="uppercase">
          Team Members ({teamMembers.length})
        </Text>
        <DataTable
          columns={columns}
          data={sortedTeamMembers}
          emptyText="No team members added."
          enableClientPagination
          clientPageSize={10}
          clientPage={clientPage}
          onClientPageChange={setClientPage}
          getRowKey={(member) => member.id}
        />
      </Stack>
    </Paper>
  )
}
