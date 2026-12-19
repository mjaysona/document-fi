import type { Access, CollectionConfig } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'

const createAttendanceProofs: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.CREATE)

const AttendanceProofs: CollectionConfig = {
  slug: 'attendance-proofs',
  labels: {
    singular: 'Attendance Photo',
    plural: 'Attendance Photos',
  },
  access: {
    create: createAttendanceProofs,
    read: () => true,
    update: () => false,
    delete: () => false,
  },
  upload: {
    mimeTypes: ['image/*'],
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
