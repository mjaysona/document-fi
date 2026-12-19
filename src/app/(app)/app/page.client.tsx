'use client'

import { useAuth } from '@/app/providers/Auth'
import { Badge, Box, Button, Group, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { CalendarClock } from 'lucide-react'
import { useRouter } from 'next/navigation'
import classes from './page.module.css'

type DashboardTransactionItem = {
  id: string
  description: string
  amount?: number
  transactionDate?: string
  referenceNumber?: string
  transactionType?: 'debit' | 'credit'
}

type DashboardClientItem = {
  id: string
  name: string
}

type DashboardProjectItem = {
  id: string
  name: string
  clientName?: string
  currency?: string
}

type PageClientProps = {
  recentTransactions: DashboardTransactionItem[]
  recentClients: DashboardClientItem[]
  recentProjects: DashboardProjectItem[]
}

const PageClient: React.FC<PageClientProps> = ({
  recentTransactions,
  recentClients,
  recentProjects,
}) => {
  const router = useRouter()
  const { user } = useAuth()

  return (
    <>
      <Title order={1} mb="md">
        {user?.isFresh ? 'Welcome' : 'Hello'}, {user?.name || user?.email} 👋
      </Title>
      <Text>{user?.isFresh ? "Let's get you started!" : 'We got everything ready for you!'}</Text>

      <div className={classes['masonry-grid']}>
        <div className={classes['masonry-grid__item']}>
          <Paper
            withBorder
            p="md"
            radius="md"
            style={{ cursor: 'pointer' }}
            onClick={() => router.push('/app/tooling/time-clock')}
          >
            <Stack gap="sm">
              <Group justify="space-between" align="center">
                <Text size="xs" c="blue" fw={700} tt="uppercase">
                  Time Clock
                </Text>
                <CalendarClock size={16} />
              </Group>
              <Text size="sm" c="dimmed">
                Clock in and out and review attendance entries.
              </Text>
              <Button
                variant="light"
                size="sm"
                w="fit-content"
                onClick={(e) => {
                  e.stopPropagation()
                  router.push('/app/tooling/time-clock')
                }}
              >
                Open time clock
              </Button>
            </Stack>
          </Paper>
        </div>

        <div className={classes['masonry-grid__item']}>
          <Paper withBorder p="md" radius="md">
            <Box>
              <Text
                span
                size="xs"
                c="blue"
                fw={700}
                tt="uppercase"
                style={{ cursor: 'pointer' }}
                onClick={() => router.push('/app/records/transactions')}
              >
                Transactions
              </Text>
            </Box>
            <Box mt="sm">
              <Stack gap="xs">
                {recentTransactions.length > 0 ? (
                  <Table horizontalSpacing="xs" highlightOnHover>
                    <Table.Thead style={{ verticalAlign: 'top' }}>
                      <Table.Tr>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Date
                          </Text>
                        </Table.Th>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Reference #
                          </Text>
                        </Table.Th>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Type
                          </Text>
                        </Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody style={{ verticalAlign: 'top' }}>
                      {recentTransactions.map((transaction) => (
                        <Table.Tr
                          key={transaction.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => router.push('/app/records/transactions')}
                        >
                          <Table.Td>
                            <Text size="xs">
                              {transaction.transactionDate
                                ? new Date(transaction.transactionDate).toLocaleDateString()
                                : '—'}
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs">{transaction.referenceNumber || '—'}</Text>
                          </Table.Td>
                          <Table.Td>
                            {transaction.transactionType ? (
                              <Badge
                                color={transaction.transactionType === 'debit' ? 'blue' : 'grape'}
                                variant="light"
                                size="xs"
                              >
                                {transaction.transactionType}
                              </Badge>
                            ) : (
                              '—'
                            )}
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                ) : (
                  <Text size="sm" c="dimmed">
                    No transactions yet.
                  </Text>
                )}
              </Stack>
            </Box>
            <Button
              mt="sm"
              variant="light"
              size="sm"
              onClick={() => router.push('/app/records/transactions')}
            >
              View all transactions
            </Button>
          </Paper>
        </div>

        <div className={classes['masonry-grid__item']}>
          <Paper withBorder p="md" radius="md">
            <Box>
              <Text
                span
                size="xs"
                c="blue"
                fw={700}
                tt="uppercase"
                style={{ cursor: 'pointer' }}
                onClick={() => router.push('/app/clients')}
              >
                Clients
              </Text>
            </Box>
            <Box mt="sm">
              <Stack gap="xs">
                {recentClients.length > 0 ? (
                  <Table horizontalSpacing="xs" highlightOnHover>
                    <Table.Thead style={{ verticalAlign: 'top' }}>
                      <Table.Tr>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Name
                          </Text>
                        </Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody style={{ verticalAlign: 'top' }}>
                      {recentClients.map((client) => (
                        <Table.Tr
                          key={client.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => router.push(`/app/clients/${client.id}`)}
                        >
                          <Table.Td>
                            <Text size="xs">{client.name || '—'}</Text>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                ) : (
                  <Text size="sm" c="dimmed">
                    No clients yet.
                  </Text>
                )}
              </Stack>
            </Box>
            <Button
              mt="sm"
              variant="light"
              size="sm"
              onClick={() => router.push('/app/clients')}
            >
              View all clients
            </Button>
          </Paper>
        </div>

        <div className={classes['masonry-grid__item']}>
          <Paper withBorder p="md" radius="md">
            <Box>
              <Text
                span
                size="xs"
                c="blue"
                fw={700}
                tt="uppercase"
                style={{ cursor: 'pointer' }}
                onClick={() => router.push('/app/projects')}
              >
                Projects
              </Text>
            </Box>
            <Box mt="sm">
              <Stack gap="xs">
                {recentProjects.length > 0 ? (
                  <Table horizontalSpacing="xs" highlightOnHover>
                    <Table.Thead style={{ verticalAlign: 'top' }}>
                      <Table.Tr>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Name
                          </Text>
                        </Table.Th>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Client
                          </Text>
                        </Table.Th>
                        <Table.Th>
                          <Text size="xs" tt="uppercase" fw={700} c="dimmed">
                            Currency
                          </Text>
                        </Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody style={{ verticalAlign: 'top' }}>
                      {recentProjects.map((project) => (
                        <Table.Tr
                          key={project.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => router.push('/app/projects')}
                        >
                          <Table.Td>
                            <Text size="xs">{project.name || '—'}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs">{project.clientName || '—'}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs">{project.currency || '—'}</Text>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                ) : (
                  <Text size="sm" c="dimmed">
                    No projects yet.
                  </Text>
                )}
              </Stack>
            </Box>
            <Button
              mt="sm"
              variant="light"
              size="sm"
              onClick={() => router.push('/app/projects')}
            >
              View all projects
            </Button>
          </Paper>
        </div>
      </div>
    </>
  )
}

export default PageClient
