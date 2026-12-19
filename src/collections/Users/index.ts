import type { CollectionConfig, User } from 'payload'
import { externalUsersLogin } from './endpoints/externalUsersLogin'
import { isSuperAdmin } from '../utilities/access/isSuperAdmin'
import { ROLES } from '../UserRoles/roles.enum'
import { hasSuperAdminRole } from '@/utilities/getRole'
import { externalUsersCreateAccount } from './endpoints/externalUsersCreateAccount'
import { externalUsersUpdateAccount } from './endpoints/externalUsersUpdateAccount'
import { externalUsersForgotPassword } from './endpoints/externalUsersForgotPassword'
import { externalUsersAuthProvider } from './endpoints/externalUsersAuthProvider'
import { externalUsersMe } from '@/collections/Users/endpoints/externalUsersMe'
import { syncBetterAuthCredentialPassword } from '@/app/(app)/lib/auth'

const Users: CollectionConfig = {
  slug: 'users',
  // access: {
  //   create: createUsers,
  //   delete: deleteUsers,
  //   read: readUsers,
  //   update: updateUsers,
  // },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'assignedRoles'],
  },
  auth: true,
  endpoints: [
    externalUsersAuthProvider,
    externalUsersCreateAccount,
    externalUsersForgotPassword,
    externalUsersLogin,
    externalUsersMe,
    externalUsersUpdateAccount,
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc, req }) => {
        if (typeof data.password === 'string' && data.password.length > 0) {
          req.context.pendingBetterAuthPassword = data.password
        }

        const nameParts = ['firstName', 'middleName', 'lastName']
          .map((field) => {
            const value = data[field] ?? originalDoc?.[field]
            return typeof value === 'string' ? value.trim() : ''
          })
          .filter(Boolean)

        if (nameParts.length > 0) data.name = nameParts.join(' ')
        return data
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        const pendingPassword = req.context?.pendingBetterAuthPassword
        if (typeof pendingPassword === 'string' && pendingPassword.length > 0 && doc?.id) {
          delete req.context.pendingBetterAuthPassword
          await syncBetterAuthCredentialPassword(String(doc.id), pendingPassword)
        }
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'relationship',
      admin: {
        disableListColumn: true,
        position: 'sidebar',
        condition: (_data, _siblingData, { user }) => {
          return hasSuperAdminRole(user?.userRoles) || Boolean(user?.isFirstSystemUser)
        },
      },
      label: 'User Roles',
      name: 'userRoles',
      relationTo: 'user-roles',
      hasMany: true,
      defaultValue: async ({ req }) => {
        const selectedUserRole = await req.payload?.find({
          collection: 'user-roles',
          where: {
            label: {
              equals: ROLES.USER,
            },
          },
        })

        return selectedUserRole.docs?.length ? [selectedUserRole.docs[0].id] : []
      },
      access: {
        update: ({ req }) => {
          return isSuperAdmin(req) || Boolean(req.user?.isFirstSystemUser)
        },
      },
    },
    {
      type: 'group',
      label: 'Personal Details',
      admin: {},
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              label: 'Name',
              type: 'text',
            },
            {
              name: 'image',
              label: 'Image',
              type: 'text',
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'firstName',
              label: 'First Name',
              type: 'text',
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
            },
          ],
        },
      ],
    },
    {
      name: 'providers',
      type: 'group',
      admin: {
        hidden: true,
      },
      fields: [
        {
          name: 'google',
          type: 'group',
          fields: [
            {
              name: 'id',
              type: 'text',
            },
            {
              name: 'email',
              type: 'email',
            },
            {
              name: 'linkedAt',
              type: 'date',
            },
          ],
        },
      ],
    },
    {
      type: 'group',
      admin: {
        position: 'sidebar',
      },
      fields: [
        {
          type: 'checkbox',
          name: 'isFirstSystemUser',
          admin: {
            readOnly: true,
          },
          defaultValue: false,
        },
        {
          type: 'checkbox',
          name: 'isSystemAccount',
          admin: {
            condition: (_data, _siblingData, { user }) => {
              return hasSuperAdminRole(user?.userRoles) || Boolean(user?.isFirstSystemUser)
            },
          },
          defaultValue: false,
        },
        {
          type: 'checkbox',
          name: 'isEmailVerified',
          admin: {
            condition: (_data, _siblingData, { user }) => {
              return hasSuperAdminRole(user?.userRoles)
            },
          },
          defaultValue: false,
        },
        {
          type: 'checkbox',
          name: 'isFresh',
          admin: {
            condition: (_data, _siblingData, { user }) => {
              return hasSuperAdminRole(user?.userRoles)
            },
          },
          defaultValue: true,
        },
      ],
    },
  ],
}

export default Users
