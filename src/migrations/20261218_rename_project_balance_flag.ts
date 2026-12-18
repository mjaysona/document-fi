import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

export async function up({ payload, session }: MigrateUpArgs): Promise<void> {
  await payload.db.collections.transactions.collection.updateMany(
    { affectsProjectBalance: { $exists: true } },
    [{ $set: { applyToBalance: '$affectsProjectBalance' } }, { $unset: 'affectsProjectBalance' }],
    { session },
  )
}

export async function down({ payload, session }: MigrateDownArgs): Promise<void> {
  await payload.db.collections.transactions.collection.updateMany(
    { applyToBalance: { $exists: true } },
    [{ $set: { affectsProjectBalance: '$applyToBalance' } }, { $unset: 'applyToBalance' }],
    { session },
  )
}
