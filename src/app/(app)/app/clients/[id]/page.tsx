'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import {
  ActionIcon,
  Alert,
  Button,
  Card,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { ArrowLeft, BriefcaseBusiness, TrendingDown, TrendingUp } from 'lucide-react'
import { BarChart, PieChart } from '@mantine/charts'
import {
  deleteClient,
  getClientById,
  getClientProjects,
  getClientStatsByPeriod,
  getClientTransactions,
  getProjectStatsByPeriod,
  getProjectTransactions,
  type ClientDetail,
  type ClientProject,
  type PeriodStats,
  type Transaction,
} from '../actions'
import ClientChart from './ClientChart'
import type { ProjectCurrency } from '@/utilities/projectCurrency'

const periods = [1, 7, 30, 60] as const

function formatCurrency(value: number, currency: ProjectCurrency = 'PHP'): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export default function ClientDetailPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const params = useParams<{ id: string }>()
  const clientId = String(params?.id || '')
  const projectIdFromUrl = searchParams.get('project')
  const [client, setClient] = useState<ClientDetail | null>(null)
  const [projects, setProjects] = useState<ClientProject[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [projectTransactions, setProjectTransactions] = useState<Transaction[]>([])
  const [stats, setStats] = useState<PeriodStats | null>(null)
  const [period, setPeriod] = useState<(typeof periods)[number]>(30)
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (isLoading) return
    const projectExists = projects.some((project) => project.id === projectIdFromUrl)
    setSelectedProjectId(projectExists ? projectIdFromUrl : null)
  }, [clientId, isLoading, projectIdFromUrl, projects])

  useEffect(() => {
    let mounted = true
    const load = async () => {
      const [clientResult, transactionsResult, projectsResult] = await Promise.all([
        getClientById(clientId),
        getClientTransactions(clientId),
        getClientProjects(clientId),
      ])
      if (!mounted) return
      if (!clientResult.success || !clientResult.data) {
        setFeedback(clientResult.error || 'Client not found.')
        setIsLoading(false)
        return
      }
      setClient(clientResult.data)
      if (transactionsResult.success) setTransactions(transactionsResult.data)
      if (projectsResult.success) setProjects(projectsResult.data)
      setIsLoading(false)
    }
    void load()
    return () => {
      mounted = false
    }
  }, [clientId])

  useEffect(() => {
    setStats(null)
    if (!clientId) return
    let mounted = true
    const getStats = selectedProjectId
      ? getProjectStatsByPeriod(selectedProjectId, period)
      : getClientStatsByPeriod(clientId, period)

    void getStats.then((result) => {
      if (mounted && result.success && result.data) setStats(result.data)
    })
    return () => {
      mounted = false
    }
  }, [clientId, period, selectedProjectId])

  useEffect(() => {
    if (!selectedProjectId) {
      setProjectTransactions([])
      return
    }

    let mounted = true
    setProjectTransactions([])
    void getProjectTransactions(selectedProjectId).then((result) => {
      if (!mounted) return
      if (result.success) setProjectTransactions(result.data)
    })
    return () => {
      mounted = false
    }
  }, [selectedProjectId])

  const dashboardTransactions = selectedProjectId ? projectTransactions : transactions
  const selectedProject = projects.find((project) => project.id === selectedProjectId)
  const projectContractPrice =
    typeof selectedProject?.contractPrice === 'number' ? selectedProject.contractPrice : null
  const projectPaid = typeof selectedProject?.paid === 'number' ? selectedProject.paid : null
  const projectRemainingBalance =
    typeof selectedProject?.remainingBalance === 'number' ? selectedProject.remainingBalance : null

  const chartData = useMemo(() => {
    const grouped = new Map<string, { date: string; moneyIn: number; moneyOut: number }>()
    const cutoff = Date.now() - period * 24 * 60 * 60 * 1000
    for (const transaction of dashboardTransactions) {
      const date = new Date(transaction.transactionDate)
      if (Number.isNaN(date.getTime()) || date.getTime() < cutoff) continue
      const key = date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
      const row = grouped.get(key) || { date: key, moneyIn: 0, moneyOut: 0 }
      if (transaction.transactionType === 'credit') row.moneyIn += transaction.amount
      else row.moneyOut += transaction.amount
      grouped.set(key, row)
    }
    return [...grouped.values()]
  }, [dashboardTransactions, period])

  if (isLoading) return <Text c="dimmed">Loading client...</Text>
  if (!client) {
    return (
      <Card withBorder radius="md">
        <Stack gap="sm">
          <Text c="red">{feedback || 'Client not found.'}</Text>
          <Button variant="default" onClick={() => router.push('/app/clients')}>
            Back to Clients
          </Button>
        </Stack>
      </Card>
    )
  }

  const handleDelete = async () => {
    if (!window.confirm(`Delete ${client.name}? This cannot be undone.`)) return
    setIsDeleting(true)
    setFeedback(null)
    const result = await deleteClient(client.id)
    if (!result.success) {
      setFeedback(result.error || 'Failed to delete client.')
      setIsDeleting(false)
      return
    }
    router.push('/app/clients')
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Group gap="sm">
          <ActionIcon
            variant="default"
            size="lg"
            radius="sm"
            aria-label="Back to clients"
            onClick={() => router.push('/app/clients')}
          >
            <ArrowLeft size={16} />
          </ActionIcon>
          <Title order={4}>{client.name}</Title>
        </Group>
        <Group gap="xs">
          <Button
            size="xs"
            variant="default"
            onClick={() => router.push(`/app/clients/edit?id=${encodeURIComponent(client.id)}`)}
          >
            Edit Client
          </Button>
          <Button
            size="xs"
            color="red"
            variant="default"
            loading={isDeleting}
            onClick={handleDelete}
          >
            Delete
          </Button>
        </Group>
      </Group>

      {feedback ? <Alert color="red">{feedback}</Alert> : null}

      <Group justify="space-between" align="flex-end" gap="md" wrap="wrap">
        <Group gap="xs" align="flex-end" wrap="wrap">
          <Select
            placeholder="All projects"
            data={projects.map((project) => ({ value: project.id, label: project.name }))}
            value={selectedProjectId}
            onChange={setSelectedProjectId}
            clearable
            searchable
            w={{ base: '100%', sm: 320 }}
          />
          <Button
            variant="default"
            disabled={!selectedProject}
            onClick={() => {
              if (!selectedProject) return
              router.push(
                `/app/projects/${selectedProject.id}/edit?client=${encodeURIComponent(client.id)}`,
              )
            }}
          >
            Edit Project
          </Button>
        </Group>
        <Group gap="xs">
          <Button
            variant="default"
            onClick={() =>
              router.push(
                `/app/clients/${client.id}/preview${selectedProjectId ? `?project=${encodeURIComponent(selectedProjectId)}` : ''}`,
              )
            }
          >
            View transaction report
          </Button>
          <Button
            variant="default"
            onClick={() =>
              router.push(
                `/app/records/transactions?client=${encodeURIComponent(client.id)}${selectedProjectId ? `&project=${encodeURIComponent(selectedProjectId)}` : ''}`,
              )
            }
          >
            View transactions
          </Button>
        </Group>
      </Group>

      <Title order={6}>
        {selectedProject
          ? `Transactions overview for ${selectedProject.name}`
          : 'Transactions overview'}
      </Title>

      {selectedProject ? (
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <Paper withBorder p="md" radius="md">
            <Group gap="xs">
              <BriefcaseBusiness size={16} />
              <Text size="sm" c="dimmed">
                Contract Price
              </Text>
            </Group>
            <Text fw={700} mt="xs">
              {projectContractPrice === null
                ? '-'
                : formatCurrency(projectContractPrice, selectedProject.currency)}
            </Text>
          </Paper>
          <Paper withBorder p="md" radius="md">
            <Group gap="xs">
              <TrendingUp size={16} />
              <Text size="sm" c="dimmed">
                Paid
              </Text>
            </Group>
            <Text fw={700} mt="xs">
              {projectPaid === null ? '-' : formatCurrency(projectPaid, selectedProject.currency)}
            </Text>
          </Paper>
          <Paper withBorder p="md" radius="md">
            <Group gap="xs">
              <TrendingDown size={16} />
              <Text size="sm" c="dimmed">
                Remaining Balance
              </Text>
            </Group>
            <Text fw={700} mt="xs">
              {projectRemainingBalance === null
                ? '-'
                : formatCurrency(projectRemainingBalance, selectedProject.currency)}
            </Text>
          </Paper>
        </SimpleGrid>
      ) : null}

      <Card withBorder radius="md" p="md">
        <Group justify="space-between" mb="md" align="flex-end">
          <Group gap="xs">
            <BriefcaseBusiness size={16} />
            <Text fw={600}>Activity</Text>
          </Group>
          <Group gap="xs" align="flex-end">
            <Group gap={4}>
              {periods.map((value) => (
                <Button
                  key={value}
                  size="xs"
                  variant={period === value ? 'light' : 'default'}
                  onClick={() => setPeriod(value)}
                >
                  {value}d
                </Button>
              ))}
            </Group>
          </Group>
        </Group>
        <ClientChart
          transactions={dashboardTransactions}
          timePeriod="daily"
          currency={selectedProject?.currency}
        />
        {chartData.length ? (
          <SimpleGrid cols={{ base: 1, md: 2 }} mt="md">
            <BarChart
              h={220}
              data={chartData}
              dataKey="date"
              series={[
                { name: 'moneyIn', label: 'Money in', color: 'teal' },
                { name: 'moneyOut', label: 'Money out', color: 'red' },
              ]}
              tickLine="y"
            />
            <PieChart
              h={220}
              data={[
                { name: 'Money in', value: stats?.moneyIn || 0, color: 'teal' },
                { name: 'Money out', value: stats?.moneyOut || 0, color: 'red' },
              ]}
            />
          </SimpleGrid>
        ) : null}
      </Card>
    </Stack>
  )
}
