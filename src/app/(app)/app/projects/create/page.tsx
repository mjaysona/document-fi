'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Alert,
  Button,
  Fieldset,
  Group,
  NumberInput,
  Select,
  Stack,
  TextInput,
  Title,
} from '@mantine/core'
import { createProject, getClientsList, type ClientDetail } from '../../clients/actions'
import {
  getDefaultProjectSubCurrency,
  getProjectCurrencySymbol,
  isProjectCurrency,
  PROJECT_CURRENCY_OPTIONS,
  type ProjectCurrency,
} from '@/utilities/projectCurrency'

export default function CreateProjectPage() {
  const router = useRouter()
  const [clients, setClients] = useState<ClientDetail[]>([])
  const [clientId, setClientId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<'supplier' | null>(null)
  const [currency, setCurrency] = useState<ProjectCurrency>('PHP')
  const [subCurrency, setSubCurrency] = useState<ProjectCurrency | null>(null)
  const [contractPrice, setContractPrice] = useState<number | string>('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    void getClientsList().then((result) => {
      if (!mounted) return
      if (result.success) setClients(result.data)
      else setError(result.error || 'Failed to load clients.')
      setIsLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [])

  const handleSave = async () => {
    const normalizedName = name.trim()
    if (!normalizedName) {
      setError('Project name is required.')
      return
    }

    const parsedContractPrice =
      typeof contractPrice === 'number'
        ? contractPrice
        : Number(String(contractPrice).replace(/,/g, '').trim())
    if (
      type === 'supplier' &&
      (contractPrice === '' || !Number.isFinite(parsedContractPrice) || parsedContractPrice < 0)
    ) {
      setError('A non-negative contract price is required for suppliers.')
      return
    }

    setError(null)
    setIsSaving(true)
    const result = await createProject({
      name: normalizedName,
      clientId,
      type,
      currency,
      subCurrency,
      contractPrice: type === 'supplier' ? parsedContractPrice : null,
    })
    if (!result.success) {
      setError(result.error || 'Failed to create project.')
      setIsSaving(false)
      return
    }
    router.push('/app/projects')
  }

  return (
    <Stack gap="md" style={{ flex: 1 }}>
      <Title order={4}>Create Project</Title>
      {error ? <Alert color="red">{error}</Alert> : null}
      <Fieldset legend="Project" p="sm" m="0" radius="md">
        <TextInput
          label="Name"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
          disabled={isLoading || isSaving}
          autoFocus
        />
        <Select
          mt="sm"
          label="Client"
          data={clients.map((client) => ({ value: client.id, label: client.name }))}
          value={clientId}
          onChange={setClientId}
          searchable
          clearable
          disabled={isLoading || isSaving}
        />
        <Select
          mt="sm"
          label="Type"
          data={[{ value: 'supplier', label: 'Supplier' }]}
          value={type}
          onChange={(value) => {
            const nextType = value === 'supplier' ? 'supplier' : null
            setType(nextType)
            if (!nextType) setContractPrice('')
          }}
          clearable
          placeholder="No type"
          disabled={isLoading || isSaving}
        />
        <Select
          mt="sm"
          label="Currency"
          data={PROJECT_CURRENCY_OPTIONS}
          value={currency}
          onChange={(value) => {
            if (isProjectCurrency(value)) {
              setCurrency(value)
              setSubCurrency(getDefaultProjectSubCurrency(value))
            }
          }}
          allowDeselect={false}
          required
          disabled={isLoading || isSaving}
        />
        <Select
          mt="sm"
          label="Subcurrency"
          data={PROJECT_CURRENCY_OPTIONS.filter((option) => option.value !== currency)}
          value={subCurrency}
          onChange={(value) => setSubCurrency(isProjectCurrency(value) ? value : null)}
          clearable
          placeholder="None"
          disabled={isLoading || isSaving}
        />
        {type === 'supplier' ? (
          <NumberInput
            mt="sm"
            label="Contract Price"
            value={contractPrice}
            onChange={setContractPrice}
            min={0}
            leftSection={getProjectCurrencySymbol(currency)}
            decimalScale={2}
            fixedDecimalScale
            thousandSeparator=","
            hideControls
            required
            disabled={isLoading || isSaving}
          />
        ) : null}
      </Fieldset>
      <Group justify="flex-end">
        <Button variant="default" onClick={() => router.push('/app/projects')} disabled={isSaving}>
          Cancel
        </Button>
        <Button onClick={handleSave} loading={isSaving} disabled={isLoading}>
          Create Project
        </Button>
      </Group>
    </Stack>
  )
}
