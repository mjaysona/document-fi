'use server'

import { auth } from '@/app/(app)/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '~/payload.config'

export type AttendanceType = 'work' | 'lunch' | 'overtime'
export type AttendanceDirection = 'in' | 'out'

export type AttendanceEntry = {
  id: string
  name: string
  type: AttendanceType
  direction: AttendanceDirection
  dateTime: string
  latitude: number | null
  longitude: number | null
  photoUrl: string | null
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

function toEntry(record: Record<string, unknown>): AttendanceEntry {
  const relatedUser =
    record.employee && typeof record.employee === 'object'
      ? (record.employee as Record<string, unknown>)
      : null
  const location =
    record.location && typeof record.location === 'object'
      ? (record.location as Record<string, unknown>)
      : null
  const photo =
    record.photo && typeof record.photo === 'object'
      ? (record.photo as Record<string, unknown>)
      : null
  const photoFileName = typeof photo?.filename === 'string' ? photo.filename : ''

  return {
    id: String(record.id),
    name: (typeof record.name === 'string' && record.name) || getUserDisplayName(relatedUser),
    type: String(record.type) as AttendanceType,
    direction: String(record.direction) as AttendanceDirection,
    dateTime: String(record.dateTime),
    latitude: typeof location?.latitude === 'number' ? location.latitude : null,
    longitude: typeof location?.longitude === 'number' ? location.longitude : null,
    photoUrl:
      (typeof photo?.url === 'string' && photo.url) ||
      (photoFileName ? `/api/attendance-proofs/file/${encodeURIComponent(photoFileName)}` : null),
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

    return {
      success: true,
      data: result.docs.map((record) => toEntry(record as unknown as Record<string, unknown>)),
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
    const entry = toEntry(rawRecord)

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
        : { name: { equals: entry.name } },
      sort: '-dateTime',
      limit: 200,
      depth: 1,
      overrideAccess: true,
    })

    return {
      success: true,
      data: {
        entry,
        history: historyResult.docs.map((item) => toEntry(item as unknown as Record<string, unknown>)),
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
    const latitude = Number(formData.get('latitude'))
    const longitude = Number(formData.get('longitude'))
    const photoValue = formData.get('photo')
    const photo = photoValue instanceof File && photoValue.size > 0 ? photoValue : null
    const validTypes: AttendanceType[] = ['work', 'lunch', 'overtime']
    const validDirections: AttendanceDirection[] = ['in', 'out']
    const parsedDateTime = new Date(dateTimeValue)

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

    for (const targetEmployeeId of allEmployeeIds) {
      const targetEmployee = employeeById.get(targetEmployeeId)
      if (!targetEmployee) continue

      await payload.create({
        collection: 'attendance',
        data: {
          employee: targetEmployeeId,
          name: getUserDisplayName(targetEmployee),
          type,
          direction,
          dateTime: parsedDateTime.toISOString(),
          location: { latitude, longitude },
          photo: uploadedPhotoId,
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
