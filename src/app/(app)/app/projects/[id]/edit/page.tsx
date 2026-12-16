'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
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
import { getProjectById, updateProject, type ClientProject } from '../../../clients/actions'
import {
  getDefaultProjectSubCurrency,
  getProjectCurrencySymbol,
  isProjectCurrency,
  PROJECT_CURRENCY_OPTIONS,
  type ProjectCurrency,
} from '@/utilities/projectCurrency'

export default function EditProjectPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const projectId = String(params?.id || '')
  const [project, setProject] = useState<ClientProject | null>(null)
  const [clientId, setClientId] = useState(searchParams.get('client') || '')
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
    const loadProject = async () => {
      const result = await getProjectById(projectId)
      if (!mounted) return

      if (!result.success || !result.data) {
        setError(result.error || 'Failed to load project.')
        setIsLoading(false)
        return
      }

      setProject(result.data)
      setClientId((current) => current || result.data?.clientId || '')
      setName(result.data.name)
      setType(result.data.type ?? null)
      setCurrency(result.data.currency)
      setSubCurrency(result.data.subCurrency ?? getDefaultProjectSubCurrency(result.data.currency))
      setContractPrice(result.data.contractPrice ?? '')
      setIsLoading(false)
    }

    void loadProject()
    return () => {
      mounted = false
    }
  }, [projectId])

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
    const result = await updateProject(projectId, {
      name: normalizedName,
      type,
      currency,
      subCurrency,
      contractPrice: type === 'supplier' ? parsedContractPrice : null,
    })

    if (!result.success) {
      setError(result.error || 'Failed to update project.')
      setIsSaving(false)
      return
    }

    router.push(clientId ? `/app/clients/${clientId}` : '/app/clients')
  }

  return (
    <Stack gap="md" style={{ flex: 1 }}>
      <Title order={4}>Edit Project</Title>
      {error ? <Alert color="red">{error}</Alert> : null}
      <Fieldset legend="Project" p="sm" m="0" radius="md">
        <TextInput
          label="Name"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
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
        <Group grow mt="sm">
          <NumberInput
            label="Paid"
            value={typeof project?.paid === 'number' ? project.paid : ''}
            leftSection={getProjectCurrencySymbol(currency)}
            decimalScale={2}
            fixedDecimalScale
            thousandSeparator=","
            hideControls
            readOnly
            disabled
            placeholder="No payments yet"
          />
          <NumberInput
            label="Remaining Balance"
            value={typeof project?.remainingBalance === 'number' ? project.remainingBalance : ''}
            leftSection={getProjectCurrencySymbol(currency)}
            decimalScale={2}
            fixedDecimalScale
            thousandSeparator=","
            hideControls
            readOnly
            disabled
            placeholder="Enter a contract price"
          />
        </Group>
      </Fieldset>
      <Group justify="flex-end">
        <Button variant="default" onClick={() => router.push('/app/projects')} disabled={isSaving}>
          Cancel
        </Button>
        <Button onClick={handleSave} loading={isSaving} disabled={isLoading || !project}>
          Save Project
        </Button>
      </Group>
    </Stack>
  )
}
