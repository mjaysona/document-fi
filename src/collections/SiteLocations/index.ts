import type { Access, CollectionConfig, Field } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { createdByField } from '@/fields/CreatedByField'
import { updatedByField } from '@/fields/UpdatedByField'

const createSiteLocations: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'site-locations', AccessType.CREATE)
const readSiteLocations: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'site-locations', AccessType.READ)
const updateSiteLocations: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'site-locations', AccessType.UPDATE)
const deleteSiteLocations: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'site-locations', AccessType.DELETE)

const SiteLocations: CollectionConfig = {
  slug: 'site-locations',
  labels: {
    singular: 'Site Location',
    plural: 'Site Locations',
  },
  access: {
    create: createSiteLocations,
    read: readSiteLocations,
    update: updateSiteLocations,
    delete: deleteSiteLocations,
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'address'],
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
      name: 'address',
      label: 'Address',
      type: 'textarea',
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

export default SiteLocations
