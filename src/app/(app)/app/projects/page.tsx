'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, Button, Group, Grid, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { BriefcaseBusiness, Search } from 'lucide-react'
import { getProjects, type ProjectOption } from '../records/transactions/actions'
import classes from '../clients/page.module.css'
import { CONTAINER_BREAKPOINTS } from '@/constants/breakpoints'
import type { ProjectCurrency } from '@/utilities/projectCurrency'

const formatCurrency = (value: number, currency: ProjectCurrency): string =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

export default function ProjectsPage() {
  const router = useRouter()
  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [search, setSearch] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    void getProjects().then((result) => {
      if (!mounted) return
      if (result.success) setProjects(result.data)
      else setError(result.error || 'Failed to load projects.')
      setIsLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [])

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return projects
    return projects.filter((project) =>
      `${project.name} ${project.clientName || ''}`.toLowerCase().includes(query),
    )
  }, [projects, search])

  const openProject = (project: ProjectOption) => {
    if (project.clientId) {
      router.push(
        `/app/clients/${encodeURIComponent(project.clientId)}?project=${encodeURIComponent(project.id)}`,
      )
      return
    }

    const params = new URLSearchParams({ returnTo: 'projects' })
    router.push(`/app/projects/${project.id}/edit?${params.toString()}`)
  }

  if (isLoading) {
    return (
      <div>
        <Text c="dimmed">Loading projects...</Text>
      </div>
    )
  }

  if (!projects.length) {
    return (
      <Paper withBorder p="xl" radius="md" className={classes['empty-state']}>
        <Stack gap="md" align="center">
          <Title order={5}>No projects yet</Title>
          <Text size="sm" c="dimmed">
            Projects linked to clients will appear here.
          </Text>
          <Button onClick={() => router.push('/app/projects/create')}>Create project</Button>
        </Stack>
      </Paper>
    )
  }

  return (
    <div>
      <Group justify="space-between" mb="md">
        <Title order={5}>Projects</Title>
        <Group>
          <Text size="sm" c="dimmed">
            {projects.length} {projects.length === 1 ? 'project' : 'projects'}
          </Text>
          <Button variant="outline" onClick={() => router.push('/app/projects/create')}>
            New project
          </Button>
        </Group>
      </Group>
      {error ? <Text c="red">{error}</Text> : null}
      <TextInput
        placeholder="Search projects or clients"
        leftSection={<Search size={16} />}
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
        aria-label="Search projects or clients"
        mb="md"
      />
      {!filteredProjects.length ? (
        <Paper withBorder p="lg" radius="md">
          <Text c="dimmed">No matching projects.</Text>
        </Paper>
      ) : (
        <Grid type="container" breakpoints={CONTAINER_BREAKPOINTS} gap="lg">
          {filteredProjects.map((project) => (
            <Grid.Col key={project.id} span={{ base: 12, sm: 6, md: 4, xl: 3 }}>
              <Paper withBorder p="md" radius="md" h="100%">
                <Group justify="space-between">
                  <Text
                    size="xs"
                    className={`${classes.title} ${classes['title-link']}`}
                    onClick={() => openProject(project)}
                  >
                    {project.name}
                  </Text>
                </Group>

                {project.type === 'supplier' ? (
                  <Group gap="xs" mt="xs">
                    <Badge color="blue" variant="light">
                      {project.clientName || '-'}
                    </Badge>
                    <Badge color="orange" variant="light">
                      Supplier
                    </Badge>
                  </Group>
                ) : null}

                {typeof project.remainingBalance === 'number' ? (
                  <Stack gap={2} mt="xs" align="flex-start">
                    <Text size="xs" c="dimmed">
                      Remaining Balance
                    </Text>
                    <Text size="md" fw={600}>
                      {formatCurrency(project.remainingBalance, project.currency)}
                    </Text>
                  </Stack>
                ) : null}
              </Paper>
            </Grid.Col>
          ))}
        </Grid>
      )}
    </div>
  )
}
