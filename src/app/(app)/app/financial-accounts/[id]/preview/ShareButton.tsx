'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  ActionIcon,
  Button,
  CopyButton,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { Share2, Copy, Check, Link2Off } from 'lucide-react'
import { generateFinancialReportShareLink, revokeFinancialReportShareLink } from './shareActions'

type ShareDuration = '1d' | '7d' | '30d' | 'never'

const DURATION_LABELS: Record<ShareDuration, string> = {
  '1d': '1 day',
  '7d': '7 days',
  '30d': '30 days',
  never: 'No expiry',
}

function formatExpiry(expiresAt: string | undefined): string {
  if (!expiresAt) return 'No expiry'
  const d = new Date(expiresAt)
  if (isNaN(d.getTime())) return 'No expiry'
  const now = Date.now()
  if (d.getTime() < now) return 'Expired'
  const diff = d.getTime() - now
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
  return days === 1 ? 'Expires in 1 day' : `Expires in ${days} days`
}

type ShareButtonProps = {
  financialAccountId: string
  initialShareToken?: string
  initialShareExpiresAt?: string
  initialIsRevoked?: boolean
}

export function ShareButton({
  financialAccountId,
  initialShareToken,
  initialShareExpiresAt,
  initialIsRevoked = false,
}: ShareButtonProps) {
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const [duration, setDuration] = useState<ShareDuration>('7d')
  const [shareToken, setShareToken] = useState(initialShareToken)
  const [shareExpiresAt, setShareExpiresAt] = useState(initialShareExpiresAt)
  const [isRevoked, setIsRevoked] = useState(initialIsRevoked)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isRevoking, setIsRevoking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isMobile = useMediaQuery('(max-width: 40em)')

  const baseUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SERVER_URL ?? '')
  const shareUrl = shareToken ? `${baseUrl}/reports/${shareToken}` : null
  const isExpired = shareExpiresAt ? new Date(shareExpiresAt) < new Date() : false
  const isActive = !!shareToken && !isRevoked && !isExpired

  const handleGenerate = async () => {
    setIsGenerating(true)
    setError(null)

    const result = await generateFinancialReportShareLink(
      financialAccountId,
      duration,
      searchParams.toString(),
    )

    if (result.success && result.shareToken) {
      setShareToken(result.shareToken)
      setShareExpiresAt(result.expiresAt)
      setIsRevoked(false)
    } else {
      setError(result.error ?? 'Failed to generate link.')
    }

    setIsGenerating(false)
  }

  const handleRevoke = async () => {
    if (!shareToken) return

    setIsRevoking(true)
    setError(null)

    const result = await revokeFinancialReportShareLink(shareToken)
    if (result.success) {
      setIsRevoked(true)
    } else {
      setError(result.error ?? 'Failed to revoke link.')
    }

    setIsRevoking(false)
  }

  return (
    <>
      <ActionIcon
        variant="default"
        size="lg"
        radius="sm"
        aria-label="Share"
        style={{ flexShrink: 0 }}
        onClick={() => setOpen(true)}
      >
        <Share2 size={16} />
      </ActionIcon>

      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        title="Share transaction report"
        size="sm"
      >
        <Stack gap="md">
          {isActive && shareUrl ? (
            <>
              <Text size="sm" c="dimmed">
                {formatExpiry(shareExpiresAt)}
              </Text>
              <Group gap="xs" align="stretch" wrap={isMobile ? 'wrap' : 'nowrap'}>
                <TextInput
                  value={shareUrl}
                  readOnly
                  style={{ flex: 1, minWidth: 0 }}
                  styles={{ input: { fontFamily: 'monospace', fontSize: 12 } }}
                />
                <CopyButton value={shareUrl} timeout={2000}>
                  {({ copied, copy }) => (
                    isMobile ? (
                      <Button
                        variant={copied ? 'filled' : 'default'}
                        color={copied ? 'teal' : undefined}
                        leftSection={copied ? <Check size={14} /> : <Copy size={14} />}
                        onClick={copy}
                        fullWidth
                      >
                        {copied ? 'Copied' : 'Copy link'}
                      </Button>
                    ) : (
                      <Tooltip label={copied ? 'Copied!' : 'Copy link'} withArrow>
                        <ActionIcon
                          variant={copied ? 'filled' : 'default'}
                          color={copied ? 'teal' : undefined}
                          onClick={copy}
                          size="lg"
                        >
                          {copied ? <Check size={16} /> : <Copy size={16} />}
                        </ActionIcon>
                      </Tooltip>
                    )
                  )}
                </CopyButton>
              </Group>
              <Group justify="space-between">
                <Button
                  variant="subtle"
                  color="red"
                  size="xs"
                  leftSection={<Link2Off size={14} />}
                  onClick={handleRevoke}
                  loading={isRevoking}
                >
                  Revoke link
                </Button>
                <Button variant="subtle" size="xs" onClick={() => setIsRevoked(true)}>
                  Regenerate
                </Button>
              </Group>
            </>
          ) : (
            <>
              {shareToken && (isRevoked || isExpired) ? (
                <Text size="sm" c="red">
                  This link is no longer active.
                </Text>
              ) : null}
              <Select
                label="Link expires after"
                data={Object.entries(DURATION_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
                value={duration}
                onChange={(value) => value && setDuration(value as ShareDuration)}
              />
              <Button onClick={handleGenerate} loading={isGenerating} fullWidth>
                {shareToken ? 'Generate new link' : 'Generate link'}
              </Button>
            </>
          )}

          {error && (
            <Text size="sm" c="red">
              {error}
            </Text>
          )}
        </Stack>
      </Modal>
    </>
  )
}
