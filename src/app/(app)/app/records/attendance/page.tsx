'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Group,
  ScrollArea,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { Clock3, RefreshCw } from 'lucide-react'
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
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function getMapUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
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
    setEntries(result.data)
  }

  useEffect(() => {
    void refresh().finally(() => setIsLoading(false))
  }, [])

  const rows = entries.map((entry) => (
    <Table.Tr key={entry.id}>
      <Table.Td>{entry.name}</Table.Td>
      <Table.Td>
        <Badge color={entry.direction === 'in' ? 'green' : 'orange'} variant="light">
          {typeLabels[entry.type]}
        </Badge>
      </Table.Td>
      <Table.Td>{entry.direction === 'in' ? 'In' : 'Out'}</Table.Td>
      <Table.Td>{formatDateTime(entry.dateTime)}</Table.Td>
      <Table.Td>
        {entry.latitude !== null && entry.longitude !== null ? (
          <Anchor
            href={getMapUrl(entry.latitude, entry.longitude)}
            target="_blank"
            rel="noreferrer"
          >
            {entry.latitude.toFixed(5)}, {entry.longitude.toFixed(5)}
          </Anchor>
        ) : (
          '-'
        )}
      </Table.Td>
      <Table.Td>
        {entry.photoUrl ? (
          <Anchor href={entry.photoUrl} target="_blank" rel="noreferrer">
            View photo
          </Anchor>
        ) : (
          '-'
        )}
      </Table.Td>
    </Table.Tr>
  ))

  return (
    <Box w="100%" miw={0} py="md">
      <Stack gap="lg">
        <Group justify="space-between" align="center" wrap="wrap">
          <Title order={2}>Attendance</Title>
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

        {error && <Alert color="red">{error}</Alert>}

        <ScrollArea w="100%" type="auto">
          <Table striped highlightOnHover withTableBorder miw={760}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Name</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>In/Out</Table.Th>
                <Table.Th>Date/Time</Table.Th>
                <Table.Th>Location</Table.Th>
                <Table.Th>Photo</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.length ? (
                rows
              ) : (
                <Table.Tr>
                  <Table.Td colSpan={6}>
                    <Text c="dimmed" ta="center" py="lg">
                      {isLoading ? 'Loading attendance…' : 'No attendance records yet.'}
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
