import PageClient from '@/app/(app)/app/page.client'
import { getTransactions } from './records/transactions/actions'

export default async function Page() {
  const transactionsResult = await getTransactions()

  const recentTransactions = (transactionsResult.success ? transactionsResult.data : []).slice(0, 5)

  return <PageClient recentTransactions={recentTransactions} />
}
