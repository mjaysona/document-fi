import type { CollectionConfig, Field } from 'payload'
import { createdByField } from '@/fields/CreatedByField'
import { updatedByField } from '@/fields/UpdatedByField'
import { getAffectedProjectIds, syncProjectPaid } from './projectPaidSync'
import {
  createTransactions,
  readTransactions,
  updateTransactions,
  deleteTransactions,
} from './access'

const getBankShortName = async (bankValue: unknown, req: any): Promise<string> => {
  if (!bankValue) return ''

  if (typeof bankValue === 'string') {
    try {
      const bank = await req.payload.findByID({
        collection: 'banks',
        id: bankValue,
      })
      return bank?.name || ''
    } catch {
      return ''
    }
  }

  if (typeof bankValue === 'object' && bankValue !== null && 'name' in bankValue) {
    const name = (bankValue as { name?: unknown }).name
    return typeof name === 'string' ? name : ''
  }

  return ''
}

const Transactions: CollectionConfig = {
  slug: 'transactions',
  labels: {
    singular: 'Transaction',
    plural: 'Transactions',
  },
  access: {
    create: createTransactions,
    read: readTransactions,
    update: updateTransactions,
    delete: deleteTransactions,
  },
  admin: {
    useAsTitle: 'referenceNumber',
    listSearchableFields: ['description', 'referenceNumber', 'id'],
    defaultColumns: [
      'referenceNumber',
      'transactionDate',
      'description',
      'sourceAccount',
      'destinationAccount',
      'totalAmount',
      'transactionStatus',
    ],
  },
  fields: [
    {
      name: 'transactionDate',
      label: 'Transaction date',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'MMM d, yyyy h:mm a',
        },
      },
    },
    {
      name: 'description',
      label: 'Description',
      type: 'text',
    },
    {
      name: 'transactionPurpose',
      label: 'Transaction purpose',
      type: 'relationship',
      relationTo: 'transaction-purposes',
    },
    {
      name: 'client',
      label: 'Client',
      type: 'relationship',
      relationTo: 'clients',
    },
    {
      name: 'project',
      label: 'Project',
      type: 'relationship',
      relationTo: 'projects',
    },
    {
      name: 'particulars',
      label: 'Particulars',
      type: 'textarea',
    },
    {
      name: 'transactionType',
      label: 'Transaction type',
      type: 'select',
      required: true,
      options: [
        { label: 'Debit', value: 'debit' },
        { label: 'Credit', value: 'credit' },
      ],
    },
    {
      name: 'applyToBalance',
      label: 'Debit or credit to project',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        condition: (data) => Boolean(data?.project),
      },
    },
    {
      name: 'sourceAccount',
      label: 'Source bank',
      type: 'relationship',
      relationTo: 'banks',
    },
    {
      name: 'destinationAccount',
      label: 'Destination bank',
      type: 'relationship',
      relationTo: 'banks',
    },
    {
      name: 'from',
      label: 'From',
      type: 'text',
    },
    {
      name: 'to',
      label: 'To',
      type: 'text',
    },
    {
      name: 'referenceNumber',
      label: 'Reference #',
      type: 'text',
    },
    {
      name: 'amount',
      label: 'Amount',
      type: 'number',
      min: 0,
      required: true,
    },
    {
      name: 'transactionFee',
      label: 'Transaction fee',
      type: 'number',
      min: 0,
      required: true,
      defaultValue: 0,
    },
    {
      name: 'subCurrencyAmount',
      label: 'Subcurrency amount',
      type: 'number',
      min: 0,
    },
    {
      name: 'subCurrencyTransactionFee',
      label: 'Subcurrency transaction fee',
      type: 'number',
      min: 0,
    },
    {
      name: 'sender',
      label: 'Sender',
      type: 'text',
      admin: {
        description: 'Auto-computed from From and Source Bank fields',
      },
      hooks: {
        beforeChange: [
          async ({ siblingData, req }) => {
            const senderFrom = typeof siblingData?.from === 'string' ? siblingData.from : ''
            const sourceBankName = await getBankShortName(siblingData?.sourceAccount, req)

            if (senderFrom && sourceBankName) return `${senderFrom} (${sourceBankName})`
            if (senderFrom) return senderFrom
            if (sourceBankName) return sourceBankName
            return ''
          },
        ],
      },
    },
    {
      name: 'receiver',
      label: 'Receiver',
      type: 'text',
      admin: {
        description: 'Auto-computed from To and Destination Bank fields',
      },
      hooks: {
        beforeChange: [
          async ({ siblingData, req }) => {
            const receiverTo = typeof siblingData?.to === 'string' ? siblingData.to : ''
            const destinationBankName = await getBankShortName(siblingData?.destinationAccount, req)

            if (receiverTo && destinationBankName) return `${receiverTo} (${destinationBankName})`
            if (receiverTo) return receiverTo
            if (destinationBankName) return destinationBankName
            return ''
          },
        ],
      },
    },
    {
      name: 'totalAmount',
      label: 'Total amount',
      type: 'number',
      admin: {
        description: 'Auto-computed from Amount + Transaction Fee',
      },
      hooks: {
        beforeChange: [
          ({ siblingData }) => {
            const amount = typeof siblingData?.amount === 'number' ? siblingData.amount : 0
            const transactionFee =
              typeof siblingData?.transactionFee === 'number' ? siblingData.transactionFee : 0

            return amount + transactionFee
          },
        ],
      },
    },
    {
      name: 'transactionStatus',
      label: 'Transaction status',
      type: 'select',
      required: true,
      defaultValue: 'completed',
      options: [
        { label: 'Completed', value: 'completed' },
        { label: 'Failed', value: 'failed' },
      ],
    },
    {
      name: 'receiptImage',
      label: 'Receipt image',
      type: 'relationship',
      relationTo: 'transaction-receipts',
    },
    {
      name: 'rawOcrText',
      label: 'Raw OCR text',
      type: 'textarea',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'aiExtractedJson',
      label: 'AI extracted JSON',
      type: 'json',
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'extractionConfidence',
      label: 'Extraction confidence',
      type: 'number',
      min: 0,
      max: 100,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'isAiGenerated',
      label: 'AI generated',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'isUserEdited',
      label: 'User edited',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'uploadedAt',
      label: 'Uploaded at',
      type: 'date',
      defaultValue: () => new Date().toISOString(),
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'MMM d, yyyy h:mm a',
        },
      },
    },
    {
      name: 'isAutoGenerated',
      label: 'Auto-generated reference',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Checked when reference number is generated automatically.',
      },
    },
    {
      name: 'parentTransaction',
      label: 'Parent transaction',
      type: 'relationship',
      relationTo: 'transactions',
      admin: {
        position: 'sidebar',
        description: 'Parent transaction for fund allocation purposes',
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
  hooks: {
    beforeChange: [
      ({ data, operation, req, originalDoc }) => {
        const nextData = (data || {}) as Record<string, unknown>
        const project = 'project' in nextData ? nextData.project : originalDoc?.project
        if (!project) nextData.applyToBalance = false

        if (operation === 'update') {
          if (req.context?.skipTransactionProjectSync) {
            nextData.lastUpdated = (originalDoc as Record<string, unknown> | undefined)?.lastUpdated
          } else {
            nextData.lastUpdated = new Date().toISOString()
          }
        }

        if (operation === 'create') {
          nextData.lastUpdated = new Date().toISOString()
        }

        return nextData
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (req.context?.skipTransactionProjectSync) return doc

        await syncProjectPaid({
          req,
          projectIds: getAffectedProjectIds({
            doc: doc as Record<string, unknown>,
            previousDoc: previousDoc as Record<string, unknown>,
          }),
        })

        return doc
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        if (req.context?.skipTransactionProjectSync) return doc

        await syncProjectPaid({
          req,
          projectIds: getAffectedProjectIds({
            previousDoc: doc as Record<string, unknown>,
          }),
        })

        return doc
      },
    ],
  },
  timestamps: true,
}

export default Transactions
