import * as migration_20241127_140952_migration from './20241127_140952_migration'
import * as migration_20261218_rename_project_balance_flag from './20261218_rename_project_balance_flag'

export const migrations = [
  {
    up: migration_20241127_140952_migration.up,
    down: migration_20241127_140952_migration.down,
    name: '20241127_140952_migration',
  },
  {
    up: migration_20261218_rename_project_balance_flag.up,
    down: migration_20261218_rename_project_balance_flag.down,
    name: '20261218_rename_project_balance_flag',
  },
]
