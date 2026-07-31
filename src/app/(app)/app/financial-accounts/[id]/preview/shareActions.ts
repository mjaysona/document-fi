'use server'

import { auth } from '@/app/(app)/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '~/payload.config'

type ShareDuration = '1d' | '7d' | '30d' | 'never'

const DURATION_MS: Record<ShareDuration, number | null> = {
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  never: null,
}

const sanitizeSnapshotQuery = (query?: string): string => {
  return String(query || '')
    .replace(/^\?+/, '')
    .trim()
    .slice(0, 2000)
}

const isExpired = (expiresAt?: string | null): boolean => {
  if (!expiresAt) return false
  const parsed = new Date(expiresAt)
  if (Number.isNaN(parsed.getTime())) return false
  return parsed.getTime() <= Date.now()
}

const getBaseUrl = async (): Promise<string> => {
  const envUrl = String(process.env.NEXT_PUBLIC_SERVER_URL || '').trim()
  if (envUrl) return envUrl.replace(/\/$/, '')

  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') || requestHeaders.get('host')
  const protocol = requestHeaders.get('x-forwarded-proto') || 'http'
  if (!host) return ''
  return `${protocol}://${host}`
}

export async function getLatestSharedFinancialReportLink(financialAccountId: string): Promise<{
  success: boolean
  data?: {
    token: string
    expiresAt?: string
    isRevoked: boolean
    isExpired: boolean
  }
  error?: string
}> {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return { success: false, error: 'Unauthorized' }

    const normalizedAccountId = String(financialAccountId || '').trim()
    if (!normalizedAccountId) return { success: false, error: 'Financial account is required.' }

    const payload = (await getPayload({ config })) as any
    const result = await payload.find({
      collection: 'shared-report-links',
      where: {
        and: [
          {
            financialAccount: {
              equals: normalizedAccountId,
            },
          },
          {
            sharedBy: {
              equals: session.user.id,
            },
          },
        ],
      },
      limit: 1,
      sort: '-createdAt',
      depth: 0,
      overrideAccess: true,
    })

    const doc = result.docs?.[0]
    if (!doc) return { success: true }

    const expiresAt = doc.expiresAt ? String(doc.expiresAt) : undefined

    return {
      success: true,
      data: {
        token: String(doc.token || ''),
        expiresAt,
        isRevoked: doc.isRevoked === true,
        isExpired: isExpired(expiresAt),
      },
    }
  } catch (error) {
    console.error('Failed to load latest shared report link:', error)
    return { success: false, error: 'Failed to load shared link.' }
  }
}

export async function generateFinancialReportShareLink(
  financialAccountId: string,
  duration: ShareDuration,
  snapshotQuery?: string,
): Promise<{
  success: boolean
  shareToken?: string
  shareUrl?: string
  expiresAt?: string
  error?: string
}> {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return { success: false, error: 'Unauthorized' }

    const normalizedAccountId = String(financialAccountId || '').trim()
    if (!normalizedAccountId) return { success: false, error: 'Financial account is required.' }

    if (!Object.hasOwn(DURATION_MS, duration)) {
      return { success: false, error: 'Invalid share duration.' }
    }

    const payload = (await getPayload({ config })) as any

    await payload.findByID({
      collection: 'financial-accounts',
      id: normalizedAccountId,
      depth: 0,
    })

    const token = crypto.randomUUID()
    const durationMs = DURATION_MS[duration]
    const expiresAt = durationMs ? new Date(Date.now() + durationMs).toISOString() : undefined

    await payload.create({
      collection: 'shared-report-links',
      data: {
        token,
        financialAccount: normalizedAccountId,
        sharedBy: session.user.id,
        snapshotQuery: sanitizeSnapshotQuery(snapshotQuery),
        expiresAt: expiresAt || null,
        isRevoked: false,
      },
      depth: 0,
      overrideAccess: true,
    })

    const baseUrl = await getBaseUrl()
    const shareUrl = baseUrl ? `${baseUrl}/reports/${token}` : undefined

    return { success: true, shareToken: token, shareUrl, expiresAt }
  } catch (error) {
    console.error('Failed to generate financial report share link:', error)
    return { success: false, error: 'Failed to generate share link.' }
  }
}

export async function revokeFinancialReportShareLink(
  token: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user?.id) return { success: false, error: 'Unauthorized' }

    const normalizedToken = String(token || '').trim()
    if (!normalizedToken) return { success: false, error: 'Share token is required.' }

    const payload = (await getPayload({ config })) as any
    const existing = await payload.find({
      collection: 'shared-report-links',
      where: {
        and: [
          {
            token: {
              equals: normalizedToken,
            },
          },
          {
            sharedBy: {
              equals: session.user.id,
            },
          },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    const doc = existing.docs?.[0]
    if (!doc) return { success: false, error: 'Share link not found.' }

    await payload.update({
      collection: 'shared-report-links',
      id: String(doc.id),
      data: {
        isRevoked: true,
      },
      depth: 0,
      overrideAccess: true,
    })

    return { success: true }
  } catch (error) {
    console.error('Failed to revoke financial report share link:', error)
    return { success: false, error: 'Failed to revoke share link.' }
  }
}
