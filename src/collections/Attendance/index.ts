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
    useAsTitle: 'timeIn',
    defaultColumns: ['employee', 'timeIn', 'timeOut', 'type', 'location', 'status'],
  },
  fields: [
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
      name: 'timeIn',
      label: 'Time in',
      type: 'date',
      required: true,
    },
    {
      name: 'timeOut',
      label: 'Time out',
      type: 'date',
    },
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      required: true,
      options: [
        { label: 'Lunch', value: 'lunch' },
        { label: 'Work', value: 'work' },
        { label: 'Travel', value: 'travel' },
        { label: 'Overtime', value: 'overtime' },
      ],
    },
    {
      name: 'location',
      label: 'Location',
      type: 'select',
      required: true,
      options: [
        { label: 'Office', value: 'office' },
        { label: 'Field', value: 'field' },
      ],
    },
    {
      name: 'remarks',
      label: 'Remarks',
      type: 'textarea',
    },
    {
      name: 'proofType',
      label: 'Proof type',
      type: 'select',
      options: [
        { label: 'Photo', value: 'photo' },
        { label: 'Document', value: 'document' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'proof',
      label: 'Proof upload',
      type: 'upload',
      relationTo: 'attendance-proofs',
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Rejected', value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
  timestamps: true,
}

export default Attendance
