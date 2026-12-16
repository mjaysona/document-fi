import type { Access, CollectionConfig } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'

const createAttendance: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.CREATE)
const readAttendance: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.READ)
const updateAttendance: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.UPDATE)
const deleteAttendance: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'attendance', AccessType.DELETE)

const Attendance: CollectionConfig = {
  slug: 'attendance',
  labels: {
    singular: 'Attendance',
    plural: 'Attendance',
  },
  access: {
    create: createAttendance,
    read: readAttendance,
    update: updateAttendance,
    delete: deleteAttendance,
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'direction', 'dateTime', 'location'],
  },
  fields: [
    {
      name: 'name',
      label: 'Name',
      type: 'text',
      required: true,
      admin: { readOnly: true },
    },
    {
      name: 'employee',
      label: 'User',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      defaultValue: ({ req }) => req.user?.id,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      required: true,
      options: [
        { label: 'Work', value: 'work' },
        { label: 'Lunch', value: 'lunch' },
        { label: 'Overtime', value: 'overtime' },
      ],
    },
    {
      name: 'direction',
      label: 'In/Out',
      type: 'select',
      required: true,
      options: [
        { label: 'In', value: 'in' },
        { label: 'Out', value: 'out' },
      ],
    },
    {
      name: 'dateTime',
      label: 'Date/Time',
      type: 'date',
      required: true,
    },
    {
      name: 'location',
      label: 'Location',
      type: 'group',
      fields: [
        { name: 'latitude', type: 'number', required: true },
        { name: 'longitude', type: 'number', required: true },
      ],
    },
    {
      name: 'photo',
      label: 'Photo',
      type: 'upload',
      required: true,
      relationTo: 'attendance-proofs',
    },
  ],
  timestamps: true,
}

export default Attendance
