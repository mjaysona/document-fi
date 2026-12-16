import type { CollectionConfig } from 'payload'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { AccessType } from '@/enums'

const Projects: CollectionConfig = {
  slug: 'projects',
  labels: {
    singular: 'Project',
    plural: 'Projects',
  },
  access: {
    create: (args) => getGenericRoleBasedAccess(args, 'projects', AccessType.CREATE),
    read: (args) => getGenericRoleBasedAccess(args, 'projects', AccessType.READ),
    update: (args) => getGenericRoleBasedAccess(args, 'projects', AccessType.UPDATE),
    delete: (args) => getGenericRoleBasedAccess(args, 'projects', AccessType.DELETE),
  },
  admin: {
    useAsTitle: 'name',
    listSearchableFields: ['name', 'id'],
    defaultColumns: ['name', 'client', 'updatedAt'],
  },
  fields: [
    {
      name: 'name',
      label: 'Name',
      type: 'text',
      required: true,
    },
    {
      name: 'client',
      label: 'Client',
      type: 'relationship',
      relationTo: 'clients',
    },
  ],
  timestamps: true,
}

export default Projects
