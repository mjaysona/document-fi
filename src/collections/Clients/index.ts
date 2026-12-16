import type { CollectionConfig } from 'payload'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { AccessType } from '@/enums'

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
  ],
  timestamps: true,
}

export default Clients
