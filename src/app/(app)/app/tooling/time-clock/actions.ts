'use server'

import { auth } from '@/app/(app)/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '~/payload.config'

export type AttendanceType = 'work' | 'lunch' | 'overtime'
export type AttendanceDirection = 'in' | 'out'

export type AttendanceTeamMember = {
  id: string
  name: string
  attendanceId: string | null
  type: AttendanceType | null
  direction: AttendanceDirection | null
  dateTime: string | null
  submittedAt: string | null
  latitude: number | null
  longitude: number | null
  deviceLatitude: number | null
  deviceLongitude: number | null
  photoUrl: string | null
}

export type AttendanceEntry = {
  id: string
  name: string
  type: AttendanceType
  direction: AttendanceDirection
  dateTime: string
  submittedAt: string | null
  latitude: number | null
  longitude: number | null
  deviceLatitude: number | null
  deviceLongitude: number | null
  photoUrl: string | null
  loggedByName: string | null
  loggedByAttendanceId: string | null
  teamMembers: AttendanceTeamMember[]
}

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

export type EmployeePositionOption = {
  id: string
  name: string
  hasTeam: boolean
}

export type AttendanceUserOption = {
  value: string
  label: string
  positions: EmployeePositionOption[]
  hasOtherPositions: boolean
}

async function getAttendanceContext() {
  const session = await auth.api.getSession({ headers: await headers() })
  const userId = session?.user?.id
  if (!userId) throw new Error('You must be signed in to submit attendance.')

  return {
    userId: String(userId),
    payload: await getPayload({ config }),
  }
}

function getUserDisplayName(user: Record<string, unknown> | null | undefined): string {
  if (!user) return 'Unknown employee'

  const firstName = typeof user.firstName === 'string' ? user.firstName.trim() : ''
  const lastName = typeof user.lastName === 'string' ? user.lastName.trim() : ''

  if (lastName && firstName) return `${lastName}, ${firstName}`
  if (lastName) return lastName
  if (firstName) return firstName

  for (const field of ['name', 'email', 'id']) {
    if (typeof user[field] === 'string' && user[field]) return user[field]
  }
  return 'Unknown employee'
}

function toPositionOption(
  value: unknown,
  positionById: Map<string, EmployeePositionOption>,
): EmployeePositionOption | null {
  if (!value) return null

  if (typeof value === 'string' || typeof value === 'number') {
    return positionById.get(String(value)) ?? null
  }

  if (typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (!record.id) return null

  const id = String(record.id)
  const mapped = positionById.get(id)
  if (mapped) return mapped

  const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : id
  return {
    id,
    name,
    hasTeam: record.hasTeam === true,
  }
}

function getEmployeePositions(
  employee: Record<string, unknown>,
  positionById: Map<string, EmployeePositionOption>,
): {
  positions: EmployeePositionOption[]
  hasOtherPositions: boolean
} {
  const positionsGroup =
    employee.positions && typeof employee.positions === 'object'
      ? (employee.positions as Record<string, unknown>)
      : null

  const primary = toPositionOption(positionsGroup?.position ?? employee.position, positionById)
  const otherRaw = Array.isArray(positionsGroup?.otherPositions)
    ? positionsGroup.otherPositions
    : Array.isArray(employee.otherPositions)
      ? employee.otherPositions
      : []

  const otherPositions = otherRaw
    .map((item) =>
      item && typeof item === 'object'
        ? toPositionOption((item as Record<string, unknown>).position, positionById)
        : null,
    )
    .filter((item): item is EmployeePositionOption => item !== null)

  const seen = new Set<string>()
  const combined: EmployeePositionOption[] = []
  for (const pos of [...(primary ? [primary] : []), ...otherPositions]) {
    if (seen.has(pos.id)) continue
    seen.add(pos.id)
    combined.push(pos)
  }

  return {
    positions: combined,
    hasOtherPositions: otherPositions.length > 0,
  }
}

export async function getAttendanceUsers(): Promise<ActionResult<AttendanceUserOption[]>> {
  try {
    const { payload } = await getAttendanceContext()

    const positionsResult = await payload.find({
      collection: 'positions',
      limit: 500,
      depth: 0,
      overrideAccess: true,
    })

    const positionById = new Map<string, EmployeePositionOption>(
      positionsResult.docs.map((doc) => {
        const record = doc as unknown as Record<string, unknown>
        const id = String(record.id)
        const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : id
        return [
          id,
          {
            id,
            name,
            hasTeam: record.hasTeam === true,
          },
        ]
      }),
    )

    const employees: AttendanceUserOption[] = []
    let page = 1

    while (true) {
      const result = await payload.find({
        collection: 'employees',
        where: {
          status: {
            equals: 'active',
          },
        },
        sort: 'lastName',
        page,
        limit: 200,
        depth: 1,
        overrideAccess: true,
      })

      employees.push(
        ...result.docs.map((employee) => {
          const rawEmployee = employee as unknown as Record<string, unknown>
          const { positions, hasOtherPositions } = getEmployeePositions(rawEmployee, positionById)
          return {
            value: String(employee.id),
            label: getUserDisplayName(rawEmployee),
            positions,
            hasOtherPositions,
          }
        }),
      )

      if (page >= result.totalPages) break
      page += 1
    }

    return { success: true, data: employees }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to load employees.',
    }
  }
}

function getManilaDayKey(date: Date): string {
  const pht = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  const year = pht.getUTCFullYear()
  const month = String(pht.getUTCMonth() + 1).padStart(2, '0')
  const day = String(pht.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getManilaDayRange(date: Date): { startIso: string; endIso: string } {
  const dayKey = getManilaDayKey(date)
  return {
    startIso: new Date(`${dayKey}T00:00:00.000+08:00`).toISOString(),
    endIso: new Date(`${dayKey}T23:59:59.999+08:00`).toISOString(),
  }
}

function getRelationId(value: unknown): string | null {
  if (!value) return null
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (typeof value === 'object' && 'id' in value && (value as { id?: unknown }).id) {
    return String((value as { id: unknown }).id)
  }
  return null
}

async function resolveRelatedAttendanceEntries(
  payload: Awaited<ReturnType<typeof getPayload>>,
  records: Record<string, unknown>[],
): Promise<AttendanceEntry[]> {
  const relatedEmployeeIds = new Set<string>()
  let minTime = Number.POSITIVE_INFINITY
  let maxTime = Number.NEGATIVE_INFINITY

  for (const record of records) {
    const loggedById = getRelationId(record.loggedBy)
    if (loggedById) relatedEmployeeIds.add(loggedById)

    const teamRaw = Array.isArray(record.teamMembers) ? record.teamMembers : []
    for (const member of teamRaw) {
      const memberId = getRelationId(member)
      if (memberId) relatedEmployeeIds.add(memberId)
    }

    const parsedDate = new Date(String(record.dateTime || ''))
    if (!Number.isNaN(parsedDate.getTime())) {
      minTime = Math.min(minTime, parsedDate.getTime())
      maxTime = Math.max(maxTime, parsedDate.getTime())
    }
  }

  type RelatedAttendanceInfo = {
    id: string
    type: AttendanceType | null
    direction: AttendanceDirection | null
    dateTime: string | null
    submittedAt: string | null
    latitude: number | null
    longitude: number | null
    deviceLatitude: number | null
    deviceLongitude: number | null
    photoUrl: string | null
  }

  const byKey = new Map<string, RelatedAttendanceInfo>()
  const byLoggedByKey = new Map<string, RelatedAttendanceInfo>()

  if (relatedEmployeeIds.size > 0 && Number.isFinite(minTime) && Number.isFinite(maxTime)) {
    const { startIso } = getManilaDayRange(new Date(minTime))
    const { endIso } = getManilaDayRange(new Date(maxTime))

    const relatedResult = await payload.find({
      collection: 'attendance',
      where: {
        and: [
          { employee: { in: Array.from(relatedEmployeeIds) } },
          { dateTime: { greater_than_equal: startIso } },
          { dateTime: { less_than_equal: endIso } },
        ],
      },
      limit: 500,
      depth: 1,
      overrideAccess: true,
    })

    for (const doc of relatedResult.docs) {
      const raw = doc as unknown as Record<string, unknown>
      const empId = getRelationId(raw.employee)
      const parsedDate = new Date(String(raw.dateTime || ''))
      if (!empId || Number.isNaN(parsedDate.getTime())) continue

      const location =
        raw.location && typeof raw.location === 'object'
          ? (raw.location as Record<string, unknown>)
          : null
      const deviceLocation =
        raw.deviceLocation && typeof raw.deviceLocation === 'object'
          ? (raw.deviceLocation as Record<string, unknown>)
          : null
      const photo =
        raw.photo && typeof raw.photo === 'object' ? (raw.photo as Record<string, unknown>) : null
      const photoFileName = typeof photo?.filename === 'string' ? photo.filename : ''
      const info: RelatedAttendanceInfo = {
        id: String(raw.id),
        type: raw.type ? (String(raw.type) as AttendanceType) : null,
        direction: raw.direction ? (String(raw.direction) as AttendanceDirection) : null,
        dateTime: raw.dateTime ? String(raw.dateTime) : null,
        submittedAt: raw.submittedAt
          ? String(raw.submittedAt)
          : raw.createdAt
            ? String(raw.createdAt)
            : null,
        latitude: typeof location?.latitude === 'number' ? location.latitude : null,
        longitude: typeof location?.longitude === 'number' ? location.longitude : null,
        deviceLatitude:
          typeof deviceLocation?.latitude === 'number' ? deviceLocation.latitude : null,
        deviceLongitude:
          typeof deviceLocation?.longitude === 'number' ? deviceLocation.longitude : null,
        photoUrl:
          (typeof photo?.url === 'string' && photo.url) ||
          (photoFileName
            ? `/api/attendance-proofs/file/${encodeURIComponent(photoFileName)}`
            : null),
      }

      const dayKey = getManilaDayKey(parsedDate)
      const baseKey = `${empId}|${String(raw.type)}|${String(raw.direction)}|${dayKey}`
      if (!byKey.has(baseKey)) {
        byKey.set(baseKey, info)
      }

      const docLoggedById = getRelationId(raw.loggedBy)
      if (docLoggedById) {
        byLoggedByKey.set(`${baseKey}|${docLoggedById}`, info)
      }
    }
  }

  return records.map((record) => {
    const entry = toEntry(record)
    const ownerEmployeeId = getRelationId(record.employee)
    const parsedDate = new Date(entry.dateTime)
    const dayKey = Number.isNaN(parsedDate.getTime()) ? null : getManilaDayKey(parsedDate)

    const loggedByEmployeeId = getRelationId(record.loggedBy)
    const loggedByAttendanceId =
      loggedByEmployeeId && dayKey
        ? (byKey.get(`${loggedByEmployeeId}|${entry.type}|${entry.direction}|${dayKey}`)?.id ??
          null)
        : null

    const teamMembers = entry.teamMembers.map((member) => {
      if (!dayKey) return member
      const baseKey = `${member.id}|${entry.type}|${entry.direction}|${dayKey}`
      const info =
        (ownerEmployeeId ? byLoggedByKey.get(`${baseKey}|${ownerEmployeeId}`) : undefined) ??
        byKey.get(baseKey)
      if (!info) return member
      return {
        ...member,
        attendanceId: info.id,
        type: info.type,
        direction: info.direction,
        dateTime: info.dateTime,
        submittedAt: info.submittedAt,
        latitude: info.latitude,
        longitude: info.longitude,
        deviceLatitude: info.deviceLatitude,
        deviceLongitude: info.deviceLongitude,
        photoUrl: info.photoUrl,
      }
    })

    return {
      ...entry,
      loggedByAttendanceId,
      teamMembers,
    }
  })
}

function toEntry(record: Record<string, unknown>): AttendanceEntry {
  const relatedUser =
    record.employee && typeof record.employee === 'object'
      ? (record.employee as Record<string, unknown>)
      : null
  const location =
    record.location && typeof record.location === 'object'
      ? (record.location as Record<string, unknown>)
      : null
  const deviceLocation =
    record.deviceLocation && typeof record.deviceLocation === 'object'
      ? (record.deviceLocation as Record<string, unknown>)
      : null
  const photo =
    record.photo && typeof record.photo === 'object'
      ? (record.photo as Record<string, unknown>)
      : null
  const photoFileName = typeof photo?.filename === 'string' ? photo.filename : ''
  const loggedBy =
    record.loggedBy && typeof record.loggedBy === 'object'
      ? (record.loggedBy as Record<string, unknown>)
      : null
  const teamMembersRaw = Array.isArray(record.teamMembers) ? record.teamMembers : []
  const teamMembers: AttendanceTeamMember[] = teamMembersRaw
    .map((member): AttendanceTeamMember | null => {
      if (!member || typeof member !== 'object') return null
      const memberRecord = member as Record<string, unknown>
      if (!memberRecord.id) return null
      return {
        id: String(memberRecord.id),
        name: getUserDisplayName(memberRecord),
        attendanceId: null,
        type: null,
        direction: null,
        dateTime: null,
        submittedAt: null,
        latitude: null,
        longitude: null,
        deviceLatitude: null,
        deviceLongitude: null,
        photoUrl: null,
      }
    })
    .filter((member): member is AttendanceTeamMember => member !== null)

  return {
    id: String(record.id),
    name: (typeof record.name === 'string' && record.name) || getUserDisplayName(relatedUser),
    type: String(record.type) as AttendanceType,
    direction: String(record.direction) as AttendanceDirection,
    dateTime: String(record.dateTime),
    submittedAt: record.submittedAt
      ? String(record.submittedAt)
      : record.createdAt
        ? String(record.createdAt)
        : null,
    latitude: typeof location?.latitude === 'number' ? location.latitude : null,
    longitude: typeof location?.longitude === 'number' ? location.longitude : null,
    deviceLatitude:
      typeof deviceLocation?.latitude === 'number' ? deviceLocation.latitude : null,
    deviceLongitude:
      typeof deviceLocation?.longitude === 'number' ? deviceLocation.longitude : null,
    photoUrl:
      (typeof photo?.url === 'string' && photo.url) ||
      (photoFileName ? `/api/attendance-proofs/file/${encodeURIComponent(photoFileName)}` : null),
    loggedByName: loggedBy ? getUserDisplayName(loggedBy) : null,
    loggedByAttendanceId: null,
    teamMembers,
  }
}

export async function getAttendanceData(
  includeAllEntries = false,
): Promise<ActionResult<AttendanceEntry[]>> {
  try {
    const { userId, payload } = await getAttendanceContext()

    const result = await payload.find({
      collection: 'attendance',
      ...(includeAllEntries ? {} : { where: { employee: { equals: userId } } }),
      sort: '-dateTime',
      limit: 50,
      depth: 1,
      overrideAccess: true,
    })

    const entries = await resolveRelatedAttendanceEntries(
      payload,
      result.docs as unknown as Record<string, unknown>[],
    )

    return {
      success: true,
      data: entries,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to load attendance records.',
    }
  }
}

export async function getAttendanceEntryById(
  id: string,
): Promise<ActionResult<{ entry: AttendanceEntry; history: AttendanceEntry[] }>> {
  try {
    const { payload } = await getAttendanceContext()
    const record = await payload.findByID({
      collection: 'attendance',
      id,
      depth: 1,
      overrideAccess: true,
    })

    const rawRecord = record as unknown as Record<string, unknown>
    const employeeId =
      rawRecord.employee && typeof rawRecord.employee === 'object'
        ? String((rawRecord.employee as Record<string, unknown>).id)
        : typeof rawRecord.employee === 'string'
          ? rawRecord.employee
          : null

    const historyResult = await payload.find({
      collection: 'attendance',
      where: employeeId
        ? { employee: { equals: employeeId } }
        : { name: { equals: getUserDisplayName(rawRecord.employee as Record<string, unknown>) } },
      sort: '-dateTime',
      limit: 200,
      depth: 1,
      overrideAccess: true,
    })

    const [entry, ...history] = await resolveRelatedAttendanceEntries(payload, [
      rawRecord,
      ...(historyResult.docs as unknown as Record<string, unknown>[]),
    ])

    return {
      success: true,
      data: {
        entry,
        history,
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to load attendance record.',
    }
  }
}

export async function submitAttendance(formData: FormData): Promise<ActionResult<null>> {
  let uploadedPhotoId: string | undefined
  let payloadClient: Awaited<ReturnType<typeof getPayload>> | undefined

  try {
    const { payload } = await getAttendanceContext()
    payloadClient = payload

    const employeeId = String(formData.get('employee') || '')
    const teamEmployeeIds = Array.from(
      new Set(
        formData
          .getAll('teamEmployees')
          .map((value) => String(value || '').trim())
          .filter((id) => id && id !== employeeId),
      ),
    )
    const type = String(formData.get('type') || '') as AttendanceType
    const direction = String(formData.get('direction') || '') as AttendanceDirection
    const dateTimeValue = String(formData.get('dateTime') || '')
    const submittedAtValue = String(formData.get('submittedAt') || '')
    const latitude = Number(formData.get('latitude'))
    const longitude = Number(formData.get('longitude'))
    const rawDeviceLat = formData.get('deviceLatitude')
    const rawDeviceLng = formData.get('deviceLongitude')
    const deviceLatitude = rawDeviceLat !== null && rawDeviceLat !== '' ? Number(rawDeviceLat) : null
    const deviceLongitude = rawDeviceLng !== null && rawDeviceLng !== '' ? Number(rawDeviceLng) : null
    const photoValue = formData.get('photo')
    const photo = photoValue instanceof File && photoValue.size > 0 ? photoValue : null
    const validTypes: AttendanceType[] = ['work', 'lunch', 'overtime']
    const validDirections: AttendanceDirection[] = ['in', 'out']
    const parsedDateTime = new Date(dateTimeValue)
    const parsedSubmittedAt = submittedAtValue ? new Date(submittedAtValue) : new Date()
    const submittedAtIso = Number.isNaN(parsedSubmittedAt.getTime())
      ? new Date().toISOString()
      : parsedSubmittedAt.toISOString()
    const validDeviceLocation =
      deviceLatitude !== null &&
      deviceLongitude !== null &&
      Number.isFinite(deviceLatitude) &&
      Number.isFinite(deviceLongitude) &&
      deviceLatitude >= -90 &&
      deviceLatitude <= 90 &&
      deviceLongitude >= -180 &&
      deviceLongitude <= 180
        ? { latitude: deviceLatitude, longitude: deviceLongitude }
        : undefined

    if (!validTypes.includes(type)) throw new Error('Choose a valid attendance type.')
    if (!validDirections.includes(direction)) throw new Error('Choose In or Out.')
    if (!employeeId) throw new Error('Choose an employee for this attendance entry.')
    if (Number.isNaN(parsedDateTime.getTime())) {
      throw new Error('The photo does not contain a valid capture date and time.')
    }
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new Error('The photo does not contain valid GPS coordinates.')
    }
    if (!photo) throw new Error('Capture a photo before submitting attendance.')
    if (photo.size > 10 * 1024 * 1024) throw new Error('Photos must be 10 MB or smaller.')
    if (!photo.type.startsWith('image/')) throw new Error('Choose a valid image file.')

    const allEmployeeIds = [employeeId, ...teamEmployeeIds]
    const employeesResult = await payload.find({
      collection: 'employees',
      where: {
        id: {
          in: allEmployeeIds,
        },
      },
      limit: allEmployeeIds.length,
      depth: 0,
      overrideAccess: true,
    })

    const employeeById = new Map(
      employeesResult.docs.map((doc) => [
        String(doc.id),
        doc as unknown as Record<string, unknown>,
      ]),
    )
    if (!employeeById.has(employeeId)) {
      throw new Error('Selected employee could not be found.')
    }

    const { startIso, endIso } = getManilaDayRange(parsedDateTime)
    const existingResult = await payload.find({
      collection: 'attendance',
      where: {
        and: [
          { employee: { equals: employeeId } },
          { type: { equals: type } },
          { direction: { equals: direction } },
          { dateTime: { greater_than_equal: startIso } },
          { dateTime: { less_than_equal: endIso } },
        ],
      },
      sort: '-dateTime',
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    const existingPrimaryEntry =
      (existingResult.docs[0] as unknown as Record<string, unknown> | undefined) ?? null

    const shouldUploadPhoto = !existingPrimaryEntry || teamEmployeeIds.length > 0
    if (shouldUploadPhoto) {
      const photoBuffer = Buffer.from(await photo.arrayBuffer())
      const uploadedPhoto = await payload.create({
        collection: 'attendance-proofs',
        data: {},
        file: {
          data: photoBuffer,
          name: photo.name,
          mimetype: photo.type,
          size: photoBuffer.length,
        },
        depth: 0,
        overrideAccess: true,
      })
      uploadedPhotoId = String(uploadedPhoto.id)
    }

    if (existingPrimaryEntry) {
      const existingTeamIds = Array.isArray(existingPrimaryEntry.teamMembers)
        ? existingPrimaryEntry.teamMembers
            .map((member) =>
              member && typeof member === 'object'
                ? String((member as Record<string, unknown>).id || '')
                : String(member || ''),
            )
            .filter(Boolean)
        : []
      const mergedTeamIds = Array.from(new Set([...existingTeamIds, ...teamEmployeeIds]))

      await payload.update({
        collection: 'attendance',
        id: String(existingPrimaryEntry.id),
        data: {
          ...(mergedTeamIds.length > 0 ? { teamMembers: mergedTeamIds } : {}),
        },
        overrideAccess: true,
      })
    } else {
      await payload.create({
        collection: 'attendance',
        data: {
          employee: employeeId,
          name: getUserDisplayName(employeeById.get(employeeId)),
          type,
          direction,
          dateTime: parsedDateTime.toISOString(),
          submittedAt: submittedAtIso,
          location: { latitude, longitude },
          ...(validDeviceLocation ? { deviceLocation: validDeviceLocation } : {}),
          photo: uploadedPhotoId!,
          ...(teamEmployeeIds.length > 0 ? { teamMembers: teamEmployeeIds } : {}),
        },
        overrideAccess: true,
      })
    }

    for (const teamEmployeeId of teamEmployeeIds) {
      const targetEmployee = employeeById.get(teamEmployeeId)
      if (!targetEmployee) continue

      await payload.create({
        collection: 'attendance',
        data: {
          employee: teamEmployeeId,
          name: getUserDisplayName(targetEmployee),
          type,
          direction,
          dateTime: parsedDateTime.toISOString(),
          submittedAt: submittedAtIso,
          location: { latitude, longitude },
          ...(validDeviceLocation ? { deviceLocation: validDeviceLocation } : {}),
          photo: uploadedPhotoId!,
          loggedBy: employeeId,
        },
        overrideAccess: true,
      })
    }
    uploadedPhotoId = undefined

    return { success: true, data: null }
  } catch (error) {
    if (uploadedPhotoId && payloadClient) {
      await payloadClient
        .delete({
          collection: 'attendance-proofs',
          id: uploadedPhotoId,
          overrideAccess: true,
        })
        .catch(() => undefined)
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to save attendance.',
    }
  }
}
