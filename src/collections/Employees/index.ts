import type { Access, CollectionConfig, Field, RelationshipField } from 'payload'
import { AccessType } from '@/enums'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { createdByField } from '@/fields/CreatedByField'
import { updatedByField } from '@/fields/UpdatedByField'

const createEmployees: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'employees', AccessType.CREATE)
const readEmployees: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'employees', AccessType.READ)
const updateEmployees: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'employees', AccessType.UPDATE)
const deleteEmployees: Access<Record<string, unknown>> = async (args) =>
  getGenericRoleBasedAccess(args, 'employees', AccessType.DELETE)

const positionField: RelationshipField = {
  name: 'position',
  label: 'Position',
  type: 'relationship',
  relationTo: 'positions',
}

const Employees: CollectionConfig = {
  slug: 'employees',
  labels: {
    singular: 'Employee',
    plural: 'Employees',
  },
  access: {
    create: createEmployees,
    read: readEmployees,
    update: updateEmployees,
    delete: deleteEmployees,
  },
  admin: {
    useAsTitle: 'firstName',
    defaultColumns: [
      'employeeCode',
      'firstName',
      'lastName',
      'positions.position',
      'siteLocation',
      'status',
    ],
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        if (operation === 'create') {
          const existing = await req.payload.find({
            collection: 'employees',
            limit: 1000,
            depth: 0,
            overrideAccess: true,
          })

          const maxCode = (existing.docs as Array<{ employeeCode?: string | null }>).reduce(
            (max, doc) => {
              const parsed = Number.parseInt(String(doc.employeeCode || ''), 10)
              return Number.isFinite(parsed) && parsed > max ? parsed : max
            },
            0,
          )

          data.employeeCode = String(maxCode + 1)
        } else if (originalDoc?.employeeCode !== undefined) {
          data.employeeCode = originalDoc.employeeCode
        }

        data.lastUpdated = new Date().toISOString()

        return data
      },
    ],
  },
  fields: [
    {
      name: 'employeeCode',
      label: 'Employee Code',
      type: 'text',
      unique: true,
      admin: {
        readOnly: true,
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'firstName',
          label: 'First Name',
          type: 'text',
          required: true,
        },
        {
          name: 'middleName',
          label: 'Middle Name',
          type: 'text',
        },
        {
          name: 'lastName',
          label: 'Last Name',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'siteLocation',
      label: 'Site Location',
      type: 'relationship',
      relationTo: 'site-locations',
    },
    {
      name: 'positions',
      label: 'Positions',
      type: 'group',
      fields: [
        positionField,
        {
          name: 'otherPositions',
          label: 'Other Positions',
          type: 'array',
          fields: [
            {
              ...positionField,
              filterOptions: ({ data }: { data?: Record<string, any> }) => {
                const rawPosition = data?.positions?.position
                const selectedPosition =
                  typeof rawPosition === 'object' && rawPosition !== null
                    ? rawPosition.id
                    : rawPosition

                if (!selectedPosition) return true

                return {
                  id: {
                    not_equals: selectedPosition,
                  },
                }
              },
            },
          ],
        },
      ],
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'user',
      label: 'Linked User',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
      },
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
  timestamps: true,
}

export default Employees
