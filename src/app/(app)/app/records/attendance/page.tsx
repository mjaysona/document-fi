'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Box,
  Group,
  ScrollArea,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { Clock3, RefreshCw } from 'lucide-react'
import { getAttendanceData, type AttendanceEntry } from '../../tooling/time-clock/actions'

function formatDateTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '-'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function statusColor(status: AttendanceEntry['status']): string {
  if (status === 'approved') return 'green'
  if (status === 'rejected') return 'red'
  return 'yellow'
}

export default function AttendancePage() {
  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refresh = async () => {
    const result = await getAttendanceData(true)
    if (!result.success) {
      setError(result.error)
      return
    }
    setError(null)
    setEntries(result.data.entries)
  }

  useEffect(() => {
    void refresh().finally(() => setIsLoading(false))
  }, [])

  const rows = entries.map((entry) => (
    <Table.Tr key={entry.id}>
      <Table.Td>{entry.userName}</Table.Td>
      <Table.Td>{formatDateTime(entry.timeIn)}</Table.Td>
      <Table.Td>{formatDateTime(entry.timeOut)}</Table.Td>
      <Table.Td>{entry.type}</Table.Td>
      <Table.Td>{entry.location}</Table.Td>
      <Table.Td>{entry.remarks || '-'}</Table.Td>
      <Table.Td>{entry.proofType || (entry.hasProof ? 'Attached' : '-')}</Table.Td>
      <Table.Td>
        <Badge color={statusColor(entry.status)} variant="light">
          {entry.status}
        </Badge>
      </Table.Td>
    </Table.Tr>
  ))

  return (
    <Box w="100%" miw={0} py="md">
      <Stack gap="lg">
        <Group justify="space-between" align="center" wrap="wrap">
          <div>
            <Title order={2}>Attendance</Title>
            <Text c="dimmed" size="sm">
              Attendance records.
            </Text>
          </div>
          <Group gap="xs" wrap="wrap">
            <Button
              component={Link}
              href="/app/tooling/time-clock"
              leftSection={<Clock3 size={16} />}
            >
              Open Time Clock
            </Button>
            <Button
              variant="default"
              leftSection={<RefreshCw size={16} />}
              onClick={() => void refresh()}
              loading={isLoading}
            >
              Refresh
            </Button>
          </Group>
        </Group>

        {error && (
          <Alert color="red" title="Unable to load attendance">
            {error}
          </Alert>
        )}

        <ScrollArea w="100%" type="auto">
          <Table striped highlightOnHover withTableBorder miw={1040}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>User</Table.Th>
                <Table.Th>Time in</Table.Th>
                <Table.Th>Time out</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>Location</Table.Th>
                <Table.Th>Remarks</Table.Th>
                <Table.Th>Proof</Table.Th>
                <Table.Th>Status</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.length ? (
                rows
              ) : (
                <Table.Tr>
                  <Table.Td colSpan={8}>
                    <Text c="dimmed" ta="center" py="lg">
                      {isLoading ? 'Loading attendance...' : 'No attendance entries yet.'}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Stack>
    </Box>
  )
}
