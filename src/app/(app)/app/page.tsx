import PageClient from '@/app/(app)/app/page.client'
import { getClients, getProjects, getTransactions } from './records/transactions/actions'

export default async function Page() {
  const [transactionsResult, clientsResult, projectsResult] = await Promise.all([
    getTransactions(),
    getClients(),
    getProjects(),
  ])

  const recentTransactions = (transactionsResult.success ? transactionsResult.data : []).slice(0, 5)
  const recentClients = (clientsResult.success ? clientsResult.data : []).slice(0, 5)
  const recentProjects = (projectsResult.success ? projectsResult.data : []).slice(0, 5)

  return (
    <PageClient
      recentTransactions={recentTransactions}
      recentClients={recentClients}
      recentProjects={recentProjects}
    />
  )
}
