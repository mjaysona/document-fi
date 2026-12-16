import type { Access, CollectionConfig } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'

const createAttendanceProofs: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.CREATE)
const readAttendanceProofs: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.READ)

const AttendanceProofs: CollectionConfig = {
  slug: 'attendance-proofs',
  labels: {
    singular: 'Attendance Proof',
    plural: 'Attendance Proofs',
  },
  access: {
    create: createAttendanceProofs,
    read: readAttendanceProofs,
    update: () => false,
    delete: () => false,
  },
  upload: {
    mimeTypes: ['image/*', 'application/pdf'],
  },
  admin: {
    group: {
      label: 'Media',
      name: 'media',
    },
  },
  fields: [],
}

export default AttendanceProofs
