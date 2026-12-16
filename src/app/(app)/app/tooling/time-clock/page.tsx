'use client'

import { useEffect, useState } from 'react'
import {
  Alert,
  Badge,
  Box,
  Button,
  FileInput,
  Group,
  Paper,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core'
import { Clock3, LogIn, LogOut, RefreshCw } from 'lucide-react'
import {
  clockIn,
  clockOut,
  getAttendanceData,
  type AttendanceEntry,
  type AttendanceLocation,
  type AttendanceProof,
  type AttendanceType,
} from './actions'

const typeOptions = [
  { label: 'Work', value: 'work' },
  { label: 'Lunch', value: 'lunch' },
  { label: 'Travel', value: 'travel' },
  { label: 'Overtime', value: 'overtime' },
]

const locationOptions = [
  { label: 'Office', value: 'office' },
  { label: 'Field', value: 'field' },
]

const proofOptions = [
  { label: 'Photo', value: 'photo' },
  { label: 'Document', value: 'document' },
  { label: 'Other', value: 'other' },
]

function formatDateTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '-'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function getElapsedTime(value: string, now: number): string {
  const startedAt = new Date(value).getTime()
  if (Number.isNaN(startedAt)) return '-'
  const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000))
  const hours = Math.floor(elapsedSeconds / 3600)
  const minutes = Math.floor((elapsedSeconds % 3600) / 60)
  const seconds = elapsedSeconds % 60
  return [hours, minutes, seconds].map((unit) => String(unit).padStart(2, '0')).join(':')
}

function statusColor(status: AttendanceEntry['status']): string {
  if (status === 'approved') return 'green'
  if (status === 'rejected') return 'red'
  return 'yellow'
}

export default function TimeClockPage() {
  const [activeEntry, setActiveEntry] = useState<AttendanceEntry | null>(null)
  const [entries, setEntries] = useState<AttendanceEntry[]>([])
  const [type, setType] = useState<AttendanceType | null>('work')
  const [location, setLocation] = useState<AttendanceLocation | null>('office')
  const [proofType, setProofType] = useState<AttendanceProof | null>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [now, setNow] = useState(0)

  const refresh = async () => {
    const result = await getAttendanceData()
    if (!result.success) {
      setError(result.error)
      return
    }
    setError(null)
    setActiveEntry(result.data.activeEntry)
    setEntries(result.data.entries)
  }

  useEffect(() => {
    void refresh().finally(() => setIsLoading(false))
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const handleClockIn = async () => {
    if (!type || !location) return
    setIsSaving(true)
    const formData = new FormData()
    formData.set('type', type)
    formData.set('location', location)
    formData.set('proofType', proofType || '')
    formData.set('remarks', remarks)
    if (proofFile) formData.set('proofFile', proofFile)

    const result = await clockIn(formData)
    if (!result.success) {
      setSuccess(null)
      setError(result.error)
    } else {
      setError(null)
      setSuccess('Clocked in.')
      setNow(Date.now())
      setRemarks('')
      setProofType(null)
      setProofFile(null)
      await refresh()
    }
    setIsSaving(false)
  }

  const handleClockOut = async () => {
    if (!activeEntry) return
    setIsSaving(true)
    const result = await clockOut(activeEntry.id)
    if (!result.success) {
      setSuccess(null)
      setError(result.error)
    } else {
      setError(null)
      setSuccess('Clocked out.')
      await refresh()
    }
    setIsSaving(false)
  }

  const rows = entries.map((entry) => (
    <Table.Tr key={entry.id}>
      <Table.Td>{formatDateTime(entry.timeIn)}</Table.Td>
      <Table.Td>{formatDateTime(entry.timeOut)}</Table.Td>
      <Table.Td>{entry.type}</Table.Td>
      <Table.Td>{entry.location}</Table.Td>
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
            <Title order={2}>Time Clock</Title>
            <Text c="dimmed" size="sm">
              Track your attendance and work location.
            </Text>
          </div>
          <Button
            variant="default"
            leftSection={<RefreshCw size={16} />}
            onClick={() => void refresh()}
            loading={isLoading}
          >
            Refresh
          </Button>
        </Group>

        {error && (
          <Alert color="red" title="Unable to complete that action">
            {error}
          </Alert>
        )}
        {success && <Alert color="green">{success}</Alert>}

        {activeEntry ? (
          <Paper withBorder p="lg" radius="sm">
            <Stack gap="md">
              <Group gap="sm">
                <Clock3 size={22} />
                <div>
                  <Text fw={600}>You are clocked in</Text>
                  <Text size="sm" c="dimmed">
                    Started {formatDateTime(activeEntry.timeIn)} · {activeEntry.type} ·{' '}
                    {activeEntry.location}
                  </Text>
                </div>
              </Group>
              <Group gap="md" justify="space-between" wrap="wrap">
                <Text fw={600} size="lg" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {getElapsedTime(activeEntry.timeIn, now)}
                </Text>
                <Button
                  color="red"
                  leftSection={<LogOut size={16} />}
                  onClick={() => void handleClockOut()}
                  loading={isSaving}
                >
                  Clock out
                </Button>
              </Group>
            </Stack>
          </Paper>
        ) : (
          <Paper withBorder p="lg" radius="sm">
            <Stack gap="md">
              <Group gap="sm">
                <Clock3 size={22} />
                <Text fw={600}>Start an attendance entry</Text>
              </Group>
              <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
                <Select
                  label="Type"
                  data={typeOptions}
                  value={type}
                  onChange={(value) => setType(value as AttendanceType | null)}
                  allowDeselect={false}
                />
                <Select
                  label="Location"
                  data={locationOptions}
                  value={location}
                  onChange={(value) => setLocation(value as AttendanceLocation | null)}
                  allowDeselect={false}
                />
                <Select
                  label="Proof type"
                  data={proofOptions}
                  value={proofType}
                  onChange={(value) => setProofType(value as AttendanceProof | null)}
                  clearable
                />
              </SimpleGrid>
              <FileInput
                label="Proof upload"
                placeholder="Choose an image or PDF"
                value={proofFile}
                onChange={setProofFile}
                accept="image/*,application/pdf"
                clearable
              />
              <Textarea
                label="Remarks"
                value={remarks}
                onChange={(event) => setRemarks(event.currentTarget.value)}
                maxLength={1000}
                autosize
                minRows={2}
              />
              <Group justify="flex-end">
                <Button
                  leftSection={<LogIn size={16} />}
                  onClick={() => void handleClockIn()}
                  loading={isSaving}
                  disabled={!type || !location}
                >
                  Clock in
                </Button>
              </Group>
            </Stack>
          </Paper>
        )}

        <Stack gap="xs">
          <Title order={3}>Recent attendance</Title>
          <ScrollArea w="100%" type="auto">
            <Table striped highlightOnHover withTableBorder miw={760}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Time in</Table.Th>
                  <Table.Th>Time out</Table.Th>
                  <Table.Th>Type</Table.Th>
                  <Table.Th>Location</Table.Th>
                  <Table.Th>Proof</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.length ? (
                  rows
                ) : (
                  <Table.Tr>
                    <Table.Td colSpan={6}>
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
      </Stack>
    </Box>
  )
}
