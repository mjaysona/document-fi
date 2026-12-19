import type { Access, CollectionConfig } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'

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
  ],
  timestamps: true,
}

export default SiteLocations
