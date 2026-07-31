import type { Access } from 'payload'
import getGenericRoleBasedAccess from '@/collections/utilities/access/getGenericRoleBasedAccess'
import { AccessType } from '@/enums'

const createSharedReportLinks: Access<Record<string, unknown>> = async (args) =>
  await getGenericRoleBasedAccess(args, 'shared-report-links', AccessType.CREATE)

export default createSharedReportLinks
