'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Group, Paper, Grid, Stack, Text, TextInput, Title } from '@mantine/core'
import { Search, Users } from 'lucide-react'
import { getClientsList, type ClientDetail } from '@/app/(app)/app/clients/actions'
import classes from './page.module.css'
import { CONTAINER_BREAKPOINTS } from '@/constants/breakpoints'

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<ClientDetail[]>([])
  const [search, setSearch] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const clientsResult = await getClientsList()
      if (clientsResult.success) setClients(clientsResult.data)
      setIsLoading(false)
    }

    void load()
  }, [])

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return clients
    return clients.filter((client) => client.name.toLowerCase().includes(query))
  }, [clients, search])

  const goToCreate = () => {
    router.push('/app/clients/create')
  }

  if (isLoading) {
    return (
      <div>
        <Text c="dimmed">Loading clients...</Text>
      </div>
    )
  }

  if (!clients.length) {
    return (
      <Paper withBorder p="xl" radius="md" className={classes['empty-state']}>
        <Stack gap="md" align="center">
          <Title order={5}>No clients yet</Title>
          <Text size="sm" c="dimmed">
            Create your first client to organize projects and transactions.
          </Text>
          <Button onClick={goToCreate}>Create client</Button>
        </Stack>
      </Paper>
    )
  }

  return (
    <div>
      <TextInput
        placeholder="Search clients"
        leftSection={<Search size={16} />}
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
        aria-label="Search clients"
        mb="md"
      />
      <Group justify="space-between" mb="md">
        <Text size="sm" c="dimmed">
          {clients.length} {clients.length === 1 ? 'client' : 'clients'}
        </Text>
        <Group>
          <Button variant="outline" onClick={() => router.push('/app/clients/create')}>
            New client
          </Button>
        </Group>
      </Group>
      {!filteredClients.length ? (
        <Paper withBorder p="lg" radius="md">
          <Text c="dimmed">No matching clients.</Text>
        </Paper>
      ) : (
        <Grid type="container" breakpoints={CONTAINER_BREAKPOINTS} gap="lg">
          {filteredClients.map((client) => (
            <Grid.Col key={client.id} span={{ base: 12, sm: 6, md: 4, xl: 3 }}>
              <Paper withBorder p="md" radius="md" h="100%">
                <Group justify="space-between">
                  <Text
                    size="xs"
                    className={`${classes.title} ${classes['title-link']}`}
                    onClick={() => router.push(`/app/clients/${client.id}`)}
                  >
                    {client.name}
                  </Text>
                  <Users className={classes.icon} size={22} strokeWidth={1.5} />
                </Group>

                <Text size="sm" c="dimmed" mt="md">
                  Client profile
                </Text>
              </Paper>
            </Grid.Col>
          ))}
        </Grid>
      )}
    </div>
  )
}
