import type { Access, CollectionConfig, Field } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { createdByField } from '@/fields/CreatedByField'
import { updatedByField } from '@/fields/UpdatedByField'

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
    defaultColumns: ['name', 'hasTeam', 'description'],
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
    {
      name: 'hasTeam',
      label: 'Has Team',
      type: 'checkbox',
      defaultValue: false,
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

export default Positions
