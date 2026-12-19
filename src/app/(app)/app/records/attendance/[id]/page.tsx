import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ActionIcon,
  Anchor,
  Badge,
  Box,
  Flex,
  Grid,
  GridCol,
  Image,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { ArrowLeft } from 'lucide-react'
import {
  getAttendanceEntryById,
  type AttendanceType,
} from '../../../tooling/time-clock/actions'
import { EmployeeAttendanceHistory } from './EmployeeAttendanceHistory'

type Props = {
  params: Promise<{
    id: string
  }>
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

function getEmbedMapUrl(latitude: number, longitude: number): string {
  return `https://maps.google.com/maps?q=${latitude},${longitude}&z=15&output=embed`
}

export default async function AttendanceDetailPage({ params }: Props) {
  const { id } = await params
  const result = await getAttendanceEntryById(id)

  if (!result.success) {
    notFound()
  }

  const { entry, history } = result.data
  const hasCoordinates = entry.latitude !== null && entry.longitude !== null

  return (
    <Stack gap="md">
      <Flex gap="sm" align="start" wrap="nowrap">
        <Link href="/app/records/attendance">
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
          <Title order={5}>{entry.name}</Title>
        </Flex>
      </Flex>

      <Grid gap="md">
        <GridCol span={{ base: 12, md: 6 }}>
          <Stack gap="md">
            <Paper withBorder p="md" radius="md">
              <Stack gap="sm">
                <Text size="xs" c="blue" fw={700} tt="uppercase">
                  Details
                </Text>

                <Box>
                  <Text size="xs" c="dimmed">
                    Name
                  </Text>
                  <Text size="sm" fw={500}>
                    {entry.name}
                  </Text>
                </Box>

                <Box>
                  <Text size="xs" c="dimmed">
                    Type
                  </Text>
                  <Badge color={entry.direction === 'in' ? 'green' : 'orange'} variant="light">
                    {typeLabels[entry.type]}
                  </Badge>
                </Box>

                <Box>
                  <Text size="xs" c="dimmed">
                    In/Out
                  </Text>
                  <Text size="sm" fw={500}>
                    {entry.direction === 'in' ? 'In' : 'Out'}
                  </Text>
                </Box>

                <Box>
                  <Text size="xs" c="dimmed">
                    Date/Time
                  </Text>
                  <Text size="sm" fw={500}>
                    {formatDateTime(entry.dateTime)}
                  </Text>
                </Box>

                <Box>
                  <Text size="xs" c="dimmed">
                    Location
                  </Text>
                  {hasCoordinates ? (
                    <Anchor
                      size="sm"
                      href={getMapUrl(entry.latitude!, entry.longitude!)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {entry.latitude!.toFixed(5)}, {entry.longitude!.toFixed(5)}
                    </Anchor>
                  ) : (
                    <Text size="sm">-</Text>
                  )}
                </Box>
              </Stack>
            </Paper>

            <Paper withBorder p="md" radius="md">
              <Stack gap="sm">
                <Text size="xs" c="blue" fw={700} tt="uppercase">
                  Location Map
                </Text>
                {hasCoordinates ? (
                  <Box
                    style={{
                      width: '100%',
                      height: 320,
                      borderRadius: 'var(--mantine-radius-sm)',
                      overflow: 'hidden',
                    }}
                  >
                    <iframe
                      title={`${entry.name} attendance location`}
                      src={getEmbedMapUrl(entry.latitude!, entry.longitude!)}
                      width="100%"
                      height="100%"
                      style={{ border: 0 }}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </Box>
                ) : (
                  <Text size="sm" c="dimmed">
                    No GPS coordinates available.
                  </Text>
                )}
              </Stack>
            </Paper>
          </Stack>
        </GridCol>

        <GridCol span={{ base: 12, md: 6 }}>
          <Paper withBorder p="md" radius="md" h="100%">
            <Stack gap="sm">
              <Text size="xs" c="blue" fw={700} tt="uppercase">
                Proof
              </Text>
              {entry.photoUrl ? (
                <Image
                  src={entry.photoUrl}
                  alt={`${entry.name} attendance proof`}
                  radius="sm"
                  fit="contain"
                  mah={600}
                />
              ) : (
                <Text size="sm" c="dimmed">
                  No photo available.
                </Text>
              )}
            </Stack>
          </Paper>
        </GridCol>
      </Grid>

      <EmployeeAttendanceHistory entries={history} currentEntryId={entry.id} />
    </Stack>
  )
}
