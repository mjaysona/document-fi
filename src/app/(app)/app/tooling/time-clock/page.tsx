'use client'

import { useEffect, useState } from 'react'
import {
  Alert,
  Anchor,
  Box,
  Button,
  FileButton,
  Group,
  Image,
  MultiSelect,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { Camera, MapPin, Trash2, Upload } from 'lucide-react'
import exifr from 'exifr'
import {
  getAttendanceUsers,
  submitAttendance,
  type AttendanceDirection,
  type AttendanceType,
  type AttendanceUserOption,
} from './actions'

const typeOptions = [
  { label: 'Work', value: 'work' },
  { label: 'Lunch', value: 'lunch' },
  { label: 'Overtime', value: 'overtime' },
]

const directionOptions = [
  { label: 'In', value: 'in' },
  { label: 'Out', value: 'out' },
]

type PhotoMetadata = {
  dateTime: string
  latitude: number | null
  longitude: number | null
  usedFileDate: boolean
  usedBrowserLocation: boolean
}

function getBrowserLocation(): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null)
  }

  const requestPosition = (enableHighAccuracy: boolean) =>
    new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          })
        },
        () => resolve(null),
        { enableHighAccuracy, timeout: 10000, maximumAge: 60000 },
      )
    })

  return requestPosition(true).then((pos) => pos ?? requestPosition(false))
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

export default function TimeClockPage() {
  const [users, setUsers] = useState<AttendanceUserOption[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [selectedPositionId, setSelectedPositionId] = useState<string | null>(null)
  const [teamEmployeeIds, setTeamEmployeeIds] = useState<string[]>([])
  const [isLoadingUsers, setIsLoadingUsers] = useState(true)
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [metadata, setMetadata] = useState<PhotoMetadata | null>(null)
  const [type, setType] = useState<AttendanceType | null>('work')
  const [direction, setDirection] = useState<AttendanceDirection>('in')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isReadingPhoto, setIsReadingPhoto] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let isCurrent = true
    void getAttendanceUsers().then((result) => {
      if (!isCurrent) return
      if (result.success) {
        setUsers(result.data)
      } else {
        setError(result.error)
      }
      setIsLoadingUsers(false)
    })

    return () => {
      isCurrent = false
    }
  }, [])

  useEffect(() => {
    if (!photo) {
      setPhotoUrl(null)
      return
    }

    const nextUrl = URL.createObjectURL(photo)
    setPhotoUrl(nextUrl)
    return () => URL.revokeObjectURL(nextUrl)
  }, [photo])

  const handlePhotoSelected = async (file: File | null) => {
    setPhoto(file)
    setMetadata(null)
    setError(null)
    setSuccess(null)
    if (!file) return

    setIsReadingPhoto(true)
    try {
      const [exif, gps] = await Promise.all([
        exifr.parse(file, { exif: true, gps: true, tiff: true, xmp: true }).catch(() => null),
        exifr.gps(file).catch(() => null),
      ])
      const rawDate = exif?.DateTimeOriginal ?? exif?.CreateDate ?? exif?.ModifyDate
      let captureDate =
        rawDate instanceof Date ? rawDate : rawDate ? new Date(String(rawDate)) : null
      let usedFileDate = false
      if (!captureDate || Number.isNaN(captureDate.getTime())) {
        captureDate = new Date(file.lastModified)
        usedFileDate = true
      }
      if (Number.isNaN(captureDate.getTime()))
        throw new Error('Photo date metadata is unavailable.')

      let latitude =
        typeof gps?.latitude === 'number'
          ? gps.latitude
          : typeof exif?.latitude === 'number'
            ? exif.latitude
            : null
      let longitude =
        typeof gps?.longitude === 'number'
          ? gps.longitude
          : typeof exif?.longitude === 'number'
            ? exif.longitude
            : null
      let usedBrowserLocation = false

      if (latitude === null || longitude === null) {
        const browserLocation = await getBrowserLocation()
        if (browserLocation) {
          latitude = browserLocation.latitude
          longitude = browserLocation.longitude
          usedBrowserLocation = true
        }
      }

      setMetadata({
        dateTime: captureDate.toISOString(),
        latitude,
        longitude,
        usedFileDate,
        usedBrowserLocation,
      })

      if (latitude === null || longitude === null) {
        setError(
          'This photo has no GPS metadata and device location access was unavailable. Enable location permissions or upload a photo with location metadata.',
        )
      }
    } catch {
      setError('Could not read this photo’s metadata. Try capturing another photo.')
    } finally {
      setIsReadingPhoto(false)
    }
  }

  const selectedUser = users.find((user) => user.value === selectedUserId) ?? null
  const availablePositions = selectedUser?.positions ?? []
  const hasOtherPositions = Boolean(selectedUser?.hasOtherPositions)
  const selectedPosition =
    availablePositions.find((position) => position.id === selectedPositionId) ??
    availablePositions[0] ??
    null
  const showTeamMembersField = Boolean(selectedPosition?.hasTeam)

  const handleUserChange = (value: string | null) => {
    setSelectedUserId(value)
    const nextUser = users.find((user) => user.value === value) ?? null
    setSelectedPositionId(nextUser?.positions[0]?.id ?? null)
    setTeamEmployeeIds([])
  }

  const handlePositionChange = (value: string) => {
    setSelectedPositionId(value)
    const nextPosition = availablePositions.find((position) => position.id === value)
    if (!nextPosition?.hasTeam) {
      setTeamEmployeeIds([])
    }
  }

  const handleSubmit = async () => {
    if (
      !photo ||
      !metadata ||
      !type ||
      !selectedUserId ||
      metadata.latitude === null ||
      metadata.longitude === null
    ) {
      return
    }

    setIsSaving(true)
    setError(null)
    setSuccess(null)
    const deviceLoc = metadata.usedBrowserLocation
      ? { latitude: metadata.latitude, longitude: metadata.longitude }
      : await getBrowserLocation()
    const formData = new FormData()
    formData.set('photo', photo)
    formData.set('employee', selectedUserId)
    if (showTeamMembersField) {
      for (const teamEmployeeId of teamEmployeeIds) {
        formData.append('teamEmployees', teamEmployeeId)
      }
    }
    formData.set('type', type)
    formData.set('direction', direction)
    formData.set('dateTime', metadata.dateTime)
    formData.set('submittedAt', new Date().toISOString())
    formData.set('latitude', String(metadata.latitude))
    formData.set('longitude', String(metadata.longitude))
    if (deviceLoc && deviceLoc.latitude !== null && deviceLoc.longitude !== null) {
      formData.set('deviceLatitude', String(deviceLoc.latitude))
      formData.set('deviceLongitude', String(deviceLoc.longitude))
    }

    const result = await submitAttendance(formData)
    if (!result.success) {
      setError(result.error)
    } else {
      setSuccess('Attendance photo saved.')
      setPhoto(null)
      setMetadata(null)
      setType('work')
      setDirection('in')
      setSelectedUserId(null)
      setSelectedPositionId(null)
      setTeamEmployeeIds([])
    }
    setIsSaving(false)
  }

  return (
    <Box w="100%" miw={0} py="md">
      <Stack gap="lg">
        <Group justify="space-between" align="center" wrap="wrap">
          <div>
            <Title order={2}>Time Clock</Title>
            <Text c="dimmed" size="sm">
              Capture attendance with a camera photo or uploaded image.
            </Text>
          </div>
        </Group>

        {error && <Alert color="red">{error}</Alert>}
        {success && <Alert color="green">{success}</Alert>}

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          <Paper withBorder p={{ base: 'sm', sm: 'lg' }} radius="sm">
            <Stack gap="md">
              <Title order={3}>Attendance photo</Title>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                <FileButton
                  accept="image/*"
                  capture="user"
                  onChange={(file) => void handlePhotoSelected(file)}
                >
                  {(props) => (
                    <Button {...props} leftSection={<Camera size={18} />} size="lg" fullWidth>
                      {photo ? 'Retake photo' : 'Take photo'}
                    </Button>
                  )}
                </FileButton>
                <FileButton accept="image/*" onChange={(file) => void handlePhotoSelected(file)}>
                  {(props) => (
                    <Button
                      {...props}
                      variant="default"
                      leftSection={<Upload size={18} />}
                      size="lg"
                      fullWidth
                    >
                      {photo ? 'Upload another' : 'Upload image'}
                    </Button>
                  )}
                </FileButton>
              </SimpleGrid>

              {isReadingPhoto && (
                <Text size="sm" c="dimmed">
                  Reading photo metadata…
                </Text>
              )}
              {photo && photoUrl && (
                <Image src={photoUrl} alt="Captured attendance" fit="contain" mah={320} />
              )}
              {photo && (
                <Button
                  variant="subtle"
                  color="red"
                  leftSection={<Trash2 size={16} />}
                  onClick={() => {
                    setPhoto(null)
                    setMetadata(null)
                    setError(null)
                  }}
                >
                  Remove photo
                </Button>
              )}
            </Stack>
          </Paper>

          {photo && metadata && metadata.latitude !== null && metadata.longitude !== null && (
            <Paper withBorder p={{ base: 'sm', sm: 'lg' }} radius="sm">
              <Stack gap="md">
                <Title order={3}>Entry details</Title>
                <Stack gap="md">
                  <Select
                    label="Employee"
                    placeholder={isLoadingUsers ? 'Loading employees…' : 'Select an employee'}
                    data={users.map(({ value, label }) => ({ value, label }))}
                    value={selectedUserId}
                    onChange={handleUserChange}
                    searchable
                    nothingFoundMessage="No employees found"
                    disabled={isLoadingUsers}
                    required
                  />
                  {hasOtherPositions && availablePositions.length > 0 && (
                    <Select
                      label="Position"
                      data={availablePositions.map((position) => ({
                        label: position.name,
                        value: position.id,
                      }))}
                      value={selectedPosition?.id ?? null}
                      onChange={(value) => {
                        if (value) handlePositionChange(value)
                      }}
                      allowDeselect={false}
                    />
                  )}
                  {showTeamMembersField && (
                    <MultiSelect
                      label="Team members"
                      placeholder="Select employees joining this attendance"
                      data={users
                        .filter((user) => user.value !== selectedUserId)
                        .map(({ value, label }) => ({ value, label }))}
                      value={teamEmployeeIds}
                      onChange={setTeamEmployeeIds}
                      searchable
                      clearable
                      nothingFoundMessage="No employees found"
                    />
                  )}
                  <SimpleGrid cols={2} spacing="sm">
                    <Select
                      label="Type"
                      data={typeOptions}
                      value={type}
                      onChange={(value) => setType(value as AttendanceType | null)}
                      allowDeselect={false}
                    />
                    <Stack gap={6}>
                      <Text size="sm" fw={500}>
                        In/Out
                      </Text>
                      <SegmentedControl
                        aria-label="Attendance direction"
                        color="blue"
                        autoContrast
                        data={directionOptions}
                        value={direction}
                        onChange={(value) => setDirection(value as AttendanceDirection)}
                        fullWidth
                      />
                    </Stack>
                  </SimpleGrid>
                  <SimpleGrid cols={2} spacing="sm">
                    <TextInput
                      label="Date/Time"
                      value={formatDateTime(metadata.dateTime)}
                      readOnly
                      description={
                        metadata.usedFileDate
                          ? 'Original capture time unavailable; using the photo file date.'
                          : undefined
                      }
                    />
                    <TextInput
                      label="Location"
                      value={
                        metadata.latitude !== null && metadata.longitude !== null
                          ? `${metadata.latitude}, ${metadata.longitude}`
                          : 'GPS metadata unavailable'
                      }
                      readOnly
                      description={
                        metadata.usedBrowserLocation
                          ? 'Photo GPS metadata unavailable; using current device location.'
                          : undefined
                      }
                      rightSection={
                        metadata.latitude !== null && metadata.longitude !== null ? (
                          <Anchor
                            href={getMapUrl(metadata.latitude, metadata.longitude)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open location in Google Maps"
                          >
                            <MapPin size={16} />
                          </Anchor>
                        ) : undefined
                      }
                    />
                  </SimpleGrid>
                  <Group justify="flex-end">
                    <Button
                      onClick={() => void handleSubmit()}
                      loading={isSaving}
                      disabled={
                        !selectedUserId ||
                        !type ||
                        metadata.latitude === null ||
                        metadata.longitude === null
                      }
                    >
                      Save attendance
                    </Button>
                  </Group>
                </Stack>
              </Stack>
            </Paper>
          )}
        </SimpleGrid>
      </Stack>
    </Box>
  )
}
