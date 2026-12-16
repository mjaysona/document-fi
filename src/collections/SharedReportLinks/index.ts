import type { CollectionConfig } from 'payload'
import {
  createSharedReportLinks,
  deleteSharedReportLinks,
  readSharedReportLinks,
  updateSharedReportLinks,
} from './access'

const SharedReportLinks: CollectionConfig = {
  slug: 'shared-report-links',
  labels: {
    singular: 'Shared Report Link',
    plural: 'Shared Report Links',
  },
  access: {
    create: createSharedReportLinks,
    read: readSharedReportLinks,
    update: updateSharedReportLinks,
    delete: deleteSharedReportLinks,
  },
  admin: {
    useAsTitle: 'token',
    defaultColumns: [
      'client',
      'financialAccount',
      'sharedBy',
      'expiresAt',
      'isRevoked',
      'createdAt',
    ],
  },
  fields: [
    {
      name: 'token',
      label: 'Token',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'financialAccount',
      label: 'Financial Account',
      type: 'relationship',
      relationTo: 'financial-accounts',
      index: true,
    },
    {
      name: 'client',
      label: 'Client',
      type: 'relationship',
      relationTo: 'clients',
      index: true,
    },
    {
      name: 'sharedBy',
      label: 'Shared By',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'snapshotQuery',
      label: 'Snapshot Query',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Saved URL query snapshot used for rendering the shared report.',
      },
    },
    {
      name: 'expiresAt',
      label: 'Expires At',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'MMM d, yyyy HH:mm',
        },
        readOnly: true,
      },
    },
    {
      name: 'isRevoked',
      label: 'Revoked',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'lastAccessedAt',
      label: 'Last Accessed At',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'MMM d, yyyy HH:mm',
        },
        readOnly: true,
      },
    },
  ],
  timestamps: true,
}

export default SharedReportLinks
