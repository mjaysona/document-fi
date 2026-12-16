'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Alert, Button, Fieldset, Group, Stack, TextInput, Title } from '@mantine/core'
import { createClient, getClientById, updateClient } from '../actions'

export default function ClientCreatePage() {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const isEditMode = pathname.endsWith('/clients/edit')
  const clientId = searchParams.get('id') || ''
  const [name, setName] = useState('')
  const [isLoading, setIsLoading] = useState(isEditMode)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isEditMode) return

    const loadClient = async () => {
      if (!clientId) {
        setError('Missing client ID.')
        setIsLoading(false)
        return
      }

      const result = await getClientById(clientId)
      if (!result.success || !result.data) {
        setError(result.error || 'Failed to load client.')
      } else {
        setName(result.data.name)
      }
      setIsLoading(false)
    }

    void loadClient()
  }, [clientId, isEditMode])

  const handleSave = async () => {
    const normalizedName = name.trim()
    if (!normalizedName) {
      setError('Client name is required.')
      return
    }

    setError(null)
    setIsSaving(true)
    if (isEditMode) {
      const result = await updateClient(clientId, { name: normalizedName })
      if (!result.success) {
        setError(result.error || 'Failed to update client.')
        setIsSaving(false)
        return
      }

      router.push(`/app/clients/${clientId}`)
      return
    }

    const result = await createClient({ name: normalizedName })
    if (!result.success || !result.id) {
      setError(result.error || 'Failed to create client.')
      setIsSaving(false)
      return
    }

    router.push(`/app/clients/${result.id}`)
  }

  return (
    <Stack gap="md" style={{ flex: 1 }}>
      <Title order={4}>{isEditMode ? 'Edit Client' : 'Create Client'}</Title>
      {error ? <Alert color="red">{error}</Alert> : null}
      <Fieldset legend="Client" p="sm" m="0" radius="md">
        <TextInput
          label="Name"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
          disabled={isLoading || isSaving}
          autoFocus
        />
      </Fieldset>
      <Group justify="flex-end">
        <Button variant="default" onClick={() => router.push('/app/clients')} disabled={isSaving}>
          Cancel
        </Button>
        <Button onClick={handleSave} loading={isSaving} disabled={isLoading}>
          {isEditMode ? 'Save Changes' : 'Create Client'}
        </Button>
      </Group>
    </Stack>
  )
}
