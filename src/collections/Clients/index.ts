import type { CollectionConfig, Field } from 'payload'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { AccessType } from '@/enums'
import { createdByField } from '@/fields/CreatedByField'
import { updatedByField } from '@/fields/UpdatedByField'

const Clients: CollectionConfig = {
  slug: 'clients',
  labels: {
    singular: 'Client',
    plural: 'Clients',
  },
  access: {
    create: (args) => getGenericRoleBasedAccess(args, 'clients', AccessType.CREATE),
    read: (args) => getGenericRoleBasedAccess(args, 'clients', AccessType.READ),
    update: (args) => getGenericRoleBasedAccess(args, 'clients', AccessType.UPDATE),
    delete: (args) => getGenericRoleBasedAccess(args, 'clients', AccessType.DELETE),
  },
  admin: {
    useAsTitle: 'name',
    listSearchableFields: ['name', 'id'],
    defaultColumns: ['name', 'updatedAt'],
  },
  fields: [
    {
      name: 'name',
      label: 'Name',
      type: 'text',
      required: true,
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

export default Clients
