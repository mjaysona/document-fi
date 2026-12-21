import type { Access, CollectionConfig, Field } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { createdByField } from '@/fields/CreatedByField'
import { updatedByField } from '@/fields/UpdatedByField'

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
      label: 'Employee',
      type: 'relationship',
      relationTo: 'employees',
      required: true,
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
      name: 'submittedAt',
      label: 'Entry Date/Time',
      type: 'date',
      admin: { readOnly: true },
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
      name: 'deviceLocation',
      label: 'Device Location',
      type: 'group',
      fields: [
        { name: 'latitude', type: 'number' },
        { name: 'longitude', type: 'number' },
      ],
    },
    {
      name: 'photo',
      label: 'Photo',
      type: 'upload',
      required: true,
      relationTo: 'attendance-proofs',
    },
    {
      name: 'teamMembers',
      label: 'Team Members',
      type: 'relationship',
      relationTo: 'employees',
      hasMany: true,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'loggedBy',
      label: 'Logged By',
      type: 'relationship',
      relationTo: 'employees',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      ...createdByField,
      admin: {
        ...createdByField.admin,
        hidden: false,
        position: 'sidebar',
      },
    } as Field,
    {
      ...updatedByField,
      admin: {
        ...updatedByField.admin,
        hidden: false,
        position: 'sidebar',
      },
    } as Field,
    {
      type: 'date',
      name: 'lastUpdated',
      label: 'Last Updated At',
    },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        const nextData = (data || {}) as Record<string, unknown>
        nextData.lastUpdated = new Date().toISOString()
        return nextData
      },
    ],
  },
  timestamps: true,
}

export default Attendance
