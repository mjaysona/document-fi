import type { PayloadRequest } from 'payload'

export const PROJECT_PAID_CALCULATION_VERSION = 2

type MaybeRelationship = string | { id?: string | number } | null | undefined

type ProjectTransaction = {
  amount?: number | null
  transactionStatus?: string | null
  transactionType?: string | null
}

const getRelationshipId = (value: MaybeRelationship): string | null => {
  if (!value) return null
  if (typeof value === 'string') return value
  if (typeof value.id === 'string') return value.id
  if (typeof value.id === 'number') return String(value.id)
  return null
}

const getErrorStatusCode = (error: unknown): number | undefined => {
  if (!error || typeof error !== 'object') return undefined

  if ('status' in error) {
    const status = Number((error as { status?: unknown }).status)
    if (Number.isFinite(status)) return status
  }

  if ('statusCode' in error) {
    const statusCode = Number((error as { statusCode?: unknown }).statusCode)
    if (Number.isFinite(statusCode)) return statusCode
  }

  return undefined
}

export const getAffectedProjectIds = (args: {
  doc?: Record<string, unknown>
  previousDoc?: Record<string, unknown>
}): string[] => {
  const projectIds = [
    getRelationshipId(args.doc?.project as MaybeRelationship),
    getRelationshipId(args.previousDoc?.project as MaybeRelationship),
  ]

  return [...new Set(projectIds.filter((id): id is string => Boolean(id)))]
}

const getProjectPaid = async (req: PayloadRequest, projectId: string): Promise<number> => {
  const transactions: ProjectTransaction[] = []
  let page = 1

  while (true) {
    const result = await req.payload.find({
      collection: 'transactions',
      where: {
        and: [{ project: { equals: projectId } }, { applyToBalance: { equals: true } }],
      },
      sort: 'transactionDate',
      limit: 200,
      page,
      depth: 0,
      overrideAccess: true,
      req,
    })

    transactions.push(...(result.docs as ProjectTransaction[]))
    if (Number(result.page || 1) >= Number(result.totalPages || 1)) break
    page += 1
  }

  return transactions.reduce((total, transaction) => {
    if (transaction.transactionStatus && transaction.transactionStatus !== 'completed') return total
    const amount = typeof transaction.amount === 'number' ? transaction.amount : 0
    if (!Number.isFinite(amount)) return total
    return total + (transaction.transactionType === 'credit' ? -amount : amount)
  }, 0)
}

export async function syncProjectPaid(args: {
  req: PayloadRequest
  projectIds: Array<string | null | undefined>
}): Promise<Map<string, number>> {
  const projectIds = [...new Set(args.projectIds.filter((id): id is string => Boolean(id)))]
  const paidByProject = new Map<string, number>()
  if (projectIds.length === 0) return paidByProject

  const req = Object.create(
    Object.getPrototypeOf(args.req),
    Object.getOwnPropertyDescriptors(args.req),
  ) as PayloadRequest
  req.context = { ...(args.req.context || {}), skipProjectPaidSync: true }

  for (const projectId of projectIds) {
    let project: { paid?: number | null; paidCalculationVersion?: number | null }
    try {
      project = (await req.payload.findByID({
        collection: 'projects',
        id: projectId,
        depth: 0,
        overrideAccess: true,
        req,
      })) as { paid?: number | null; paidCalculationVersion?: number | null }
    } catch (error) {
      if (getErrorStatusCode(error) === 404) continue
      throw error
    }

    const paid = await getProjectPaid(req, projectId)
    paidByProject.set(projectId, paid)
    const currentPaid =
      typeof project.paid === 'number' && Number.isFinite(project.paid) ? project.paid : 0
    if (
      typeof project.paid === 'number' &&
      currentPaid === paid &&
      project.paidCalculationVersion === PROJECT_PAID_CALCULATION_VERSION
    )
      continue

    await req.payload.update({
      collection: 'projects',
      id: projectId,
      data: { paid, paidCalculationVersion: PROJECT_PAID_CALCULATION_VERSION },
      depth: 0,
      overrideAccess: true,
      req,
      context: req.context,
    })
  }

  return paidByProject
}
