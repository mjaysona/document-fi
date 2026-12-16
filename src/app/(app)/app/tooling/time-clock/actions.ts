'use server'

import { auth } from '@/app/(app)/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '~/payload.config'
import { hasReadPermission } from '@/utilities/getRolePermissions'

export type AttendanceType = 'lunch' | 'work' | 'travel' | 'overtime'
export type AttendanceLocation = 'office' | 'field'
export type AttendanceProof = 'photo' | 'document' | 'other'

export type AttendanceEntry = {
  id: string
  timeIn: string
  timeOut: string | null
  type: AttendanceType
  location: AttendanceLocation
  remarks: string
  proofType: AttendanceProof | ''
  hasProof: boolean
  userName: string
  status: 'pending' | 'approved' | 'rejected'
}

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

async function getAttendanceContext() {
  const session = await auth.api.getSession({ headers: await headers() })
  const userId = session?.user?.id
  if (!userId) throw new Error('You must be signed in to use Time Clock.')

  return {
    userId: String(userId),
    payload: await getPayload({ config }),
  }
}

function toEntry(record: Record<string, unknown>): AttendanceEntry {
  const relatedUser =
    record.employee && typeof record.employee === 'object'
      ? (record.employee as Record<string, unknown>)
      : null
  const userId = relatedUser?.id ?? record.employee

  return {
    id: String(record.id),
    timeIn: String(record.timeIn),
    timeOut: record.timeOut ? String(record.timeOut) : null,
    type: String(record.type) as AttendanceType,
    location: String(record.location) as AttendanceLocation,
    remarks: typeof record.remarks === 'string' ? record.remarks : '',
    proofType: (typeof record.proofType === 'string' ? record.proofType : '') as
      | AttendanceProof
      | '',
    hasProof: Boolean(record.proof),
    status: String(record.status) as AttendanceEntry['status'],
    userName:
      (typeof relatedUser?.name === 'string' && relatedUser.name) ||
      (typeof relatedUser?.email === 'string' && relatedUser.email) ||
      String(userId || 'Unknown user'),
  }
}

export async function getAttendanceData(includeAllEntries = false): Promise<
  ActionResult<{
    activeEntry: AttendanceEntry | null
    entries: AttendanceEntry[]
  }>
> {
  try {
    const { userId, payload } = await getAttendanceContext()
    let canViewAllEntries = false
    if (includeAllEntries) {
      const currentUser = await payload.findByID({
        collection: 'users',
        id: userId,
        depth: 2,
        overrideAccess: true,
      })
      canViewAllEntries = hasReadPermission(currentUser, 'attendance')
    }

    const [activeResult, entriesResult] = await Promise.all([
      payload.find({
        collection: 'attendance',
        where: {
          and: [{ employee: { equals: userId } }, { timeOut: { exists: false } }],
        },
        sort: '-timeIn',
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
      payload.find({
        collection: 'attendance',
        ...(canViewAllEntries ? {} : { where: { employee: { equals: userId } } }),
        sort: '-timeIn',
        limit: 50,
        depth: 1,
        overrideAccess: true,
      }),
    ])

    return {
      success: true,
      data: {
        activeEntry: activeResult.docs[0]
          ? toEntry(activeResult.docs[0] as unknown as Record<string, unknown>)
          : null,
        entries: entriesResult.docs.map((record) =>
          toEntry(record as unknown as Record<string, unknown>),
        ),
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to load attendance records.',
    }
  }
}

export async function clockIn(formData: FormData): Promise<ActionResult<null>> {
  let uploadedProofId: string | undefined
  let payloadClient: Awaited<ReturnType<typeof getPayload>> | undefined

  try {
    const { userId, payload } = await getAttendanceContext()
    payloadClient = payload
    const type = String(formData.get('type') || '') as AttendanceType
    const location = String(formData.get('location') || '') as AttendanceLocation
    const proofTypeValue = String(formData.get('proofType') || '')
    const remarks = String(formData.get('remarks') || '')
    const proofFileValue = formData.get('proofFile')
    const proofFile =
      proofFileValue instanceof File && proofFileValue.size > 0 ? proofFileValue : null
    const validTypes: AttendanceType[] = ['lunch', 'work', 'travel', 'overtime']
    const validLocations: AttendanceLocation[] = ['office', 'field']
    const validProofs: AttendanceProof[] = ['photo', 'document', 'other']

    if (!validTypes.includes(type) || !validLocations.includes(location)) {
      throw new Error('Choose a valid attendance type and location.')
    }
    if (proofTypeValue && !validProofs.includes(proofTypeValue as AttendanceProof)) {
      throw new Error('Choose a valid proof type.')
    }
    if (remarks.length > 1000) throw new Error('Remarks must be 1000 characters or fewer.')
    if (proofFile && proofFile.size > 10 * 1024 * 1024) {
      throw new Error('Proof files must be 10 MB or smaller.')
    }
    if (proofFile && !proofFile.type.startsWith('image/') && proofFile.type !== 'application/pdf') {
      throw new Error('Proof files must be an image or PDF.')
    }

    const activeResult = await payload.find({
      collection: 'attendance',
      where: {
        and: [{ employee: { equals: userId } }, { timeOut: { exists: false } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (activeResult.docs.length > 0) {
      throw new Error('Clock out of your active entry before starting another one.')
    }

    let proofType = proofTypeValue as AttendanceProof | ''
    if (proofFile) {
      if (!proofType) proofType = proofFile.type === 'application/pdf' ? 'document' : 'photo'
      const buffer = Buffer.from(await proofFile.arrayBuffer())
      const uploadedProof = await payload.create({
        collection: 'attendance-proofs',
        data: {},
        file: {
          data: buffer,
          name: proofFile.name,
          mimetype: proofFile.type,
          size: buffer.length,
        },
        depth: 0,
        overrideAccess: true,
      })
      uploadedProofId = String(uploadedProof.id)
    }

    await payload.create({
      collection: 'attendance',
      data: {
        employee: userId,
        timeIn: new Date().toISOString(),
        type,
        location,
        remarks: remarks.trim(),
        ...(proofType ? { proofType } : {}),
        ...(uploadedProofId ? { proof: uploadedProofId } : {}),
        status: 'pending',
      },
      overrideAccess: true,
    })
    uploadedProofId = undefined

    return { success: true, data: null }
  } catch (error) {
    if (uploadedProofId && payloadClient) {
      await payloadClient
        .delete({
          collection: 'attendance-proofs',
          id: uploadedProofId,
          overrideAccess: true,
        })
        .catch(() => undefined)
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to clock in.',
    }
  }
}

export async function clockOut(id: string): Promise<ActionResult<null>> {
  try {
    const { userId, payload } = await getAttendanceContext()
    const result = await payload.find({
      collection: 'attendance',
      where: {
        and: [{ id: { equals: id } }, { employee: { equals: userId } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const record = result.docs[0]
    if (!record) throw new Error('Attendance entry not found.')
    if (record.timeOut) throw new Error('This attendance entry is already closed.')

    await payload.update({
      collection: 'attendance',
      id: record.id,
      data: {
        employee: userId,
        timeOut: new Date().toISOString(),
      },
      overrideAccess: true,
    })

    return { success: true, data: null }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to clock out.',
    }
  }
}
