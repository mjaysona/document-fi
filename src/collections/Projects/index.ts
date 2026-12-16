import type { CollectionConfig, FieldHook } from 'payload'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { AccessType } from '@/enums'
import { syncProjectPaid } from '@/collections/Transactions/projectPaidSync'

const calculateRemainingBalance: FieldHook = ({ siblingData }) => {
  const contractPrice = siblingData?.contractPrice
  if (typeof contractPrice !== 'number' || !Number.isFinite(contractPrice)) return null

  const paid = siblingData?.paid
  const paidAmount = typeof paid === 'number' && Number.isFinite(paid) ? paid : 0
  return contractPrice - paidAmount
}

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
    defaultColumns: [
      'name',
      'client',
      'type',
      'contractPrice',
      'paid',
      'remainingBalance',
      'updatedAt',
    ],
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
    {
      name: 'type',
      label: 'Type',
      type: 'select',
      options: [{ label: 'Supplier', value: 'supplier' }],
      admin: {
        isClearable: true,
      },
    },
    {
      name: 'currency',
      label: 'Currency',
      type: 'select',
      options: [
        { label: 'PHP', value: 'PHP' },
        { label: 'USD', value: 'USD' },
      ],
      defaultValue: 'PHP',
      required: true,
    },
    {
      name: 'contractPrice',
      label: 'Contract Price',
      type: 'number',
      min: 0,
      admin: {
        condition: (data) => data?.type === 'supplier',
      },
      validate: (value: unknown, { data }: { data: Record<string, unknown> }) => {
        if (data?.type !== 'supplier') return true
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
          return 'Contract Price is required for suppliers and must be non-negative.'
        }
        return true
      },
    },
    {
      name: 'paid',
      label: 'Paid',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Auto-synced from completed transactions linked to this project.',
      },
    },
    {
      name: 'remainingBalance',
      label: 'Remaining Balance',
      type: 'number',
      virtual: true,
      hooks: {
        afterRead: [calculateRemainingBalance],
      },
      admin: {
        readOnly: true,
        description: 'Contract Price minus completed transaction amounts for this project.',
      },
    },
  ],
  hooks: {
    afterRead: [
      async ({ doc, req }) => {
        if (!doc?.id) return doc

        const projectId = String(doc.id)
        let paid = typeof doc.paid === 'number' && Number.isFinite(doc.paid) ? doc.paid : undefined

        if (typeof paid !== 'number' && !req.context?.skipProjectPaidSync) {
          const paidByProject = await syncProjectPaid({ req, projectIds: [projectId] })
          paid = paidByProject.get(projectId)
        }

        const safePaid = typeof paid === 'number' && Number.isFinite(paid) ? paid : 0
        const contractPrice =
          typeof doc.contractPrice === 'number' && Number.isFinite(doc.contractPrice)
            ? doc.contractPrice
            : null

        return {
          ...doc,
          paid: safePaid,
          remainingBalance: contractPrice === null ? null : contractPrice - safePaid,
        }
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        if (req.context?.skipProjectPaidSync) return doc
        await syncProjectPaid({ req, projectIds: [String(doc.id)] })
        return doc
      },
    ],
  },
  timestamps: true,
}

export default Projects
