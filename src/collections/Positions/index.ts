import type { Access, CollectionConfig } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'

const createPositions: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'positions', AccessType.CREATE)
const readPositions: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'positions', AccessType.READ)
const updatePositions: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'positions', AccessType.UPDATE)
const deletePositions: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'positions', AccessType.DELETE)

const Positions: CollectionConfig = {
  slug: 'positions',
  labels: {
    singular: 'Position',
    plural: 'Positions',
  },
  access: {
    create: createPositions,
    read: readPositions,
    update: updatePositions,
    delete: deletePositions,
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'description'],
  },
  fields: [
    {
      name: 'name',
      label: 'Name',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'description',
      label: 'Description',
      type: 'textarea',
    },
  ],
  timestamps: true,
}

export default Positions
