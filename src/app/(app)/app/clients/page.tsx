'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Group, Paper, Grid, Stack, Text, Title } from '@mantine/core'
import { Users } from 'lucide-react'
import { getClientsList, type ClientDetail } from '@/app/(app)/app/clients/actions'
import classes from './page.module.css'
import { CONTAINER_BREAKPOINTS } from '@/constants/breakpoints'

export default function ClientsPage() {
  const router = useRouter()
  const [clients, setClients] = useState<ClientDetail[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      const clientsResult = await getClientsList()
      if (clientsResult.success) setClients(clientsResult.data)
      setIsLoading(false)
    }

    void load()
  }, [])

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
      <Group justify="space-between" mb="md">
        <Title order={5}>Clients</Title>
        <Button variant="outline" onClick={goToCreate}>
          New client
        </Button>
      </Group>
      <Grid type="container" breakpoints={CONTAINER_BREAKPOINTS} gap="lg">
        {clients.map((client) => (
          <Paper withBorder p="md" radius="md" key={client.id}>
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
        ))}
      </Grid>
    </div>
  )
}
