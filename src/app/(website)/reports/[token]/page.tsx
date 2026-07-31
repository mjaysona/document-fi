import type { Metadata } from 'next'
import { getPublicFinancialReport } from './actions'
import { PrintButton } from '@/app/(app)/app/financial-accounts/[id]/preview/PrintButton'
import { StaticTransactionReportDocument } from '@/app/(app)/app/financial-accounts/[id]/preview/components/StaticTransactionReportDocument'
import styles from './page.module.scss'

type Props = {
  params: Promise<{ token: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params
  const result = await getPublicFinancialReport(token)

  if (!result.success || !result.data) {
    return { title: 'Shared Transaction Report' }
  }

  return {
    title: `Transaction Report - ${result.data.accountName}`,
    description: `Shared transaction report for ${result.data.accountName}`,
  }
}

export default async function PublicFinancialReportPage({ params }: Props) {
  const { token } = await params
  const result = await getPublicFinancialReport(token)

  if (!result.success || !result.data) {
    return (
      <div className={styles.page}>
        <div className={styles.wrapper}>
          <div className={styles.unavailable}>
            <h1 style={{ marginBottom: 8 }}>This shared report is unavailable</h1>
            <p style={{ margin: 0, color: '#495057' }}>
              {result.error || 'The link may be invalid, revoked, or expired.'}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.wrapper}>
        <div className={styles.toolbarRow}>
          <div className={styles.toolbar}>
            <PrintButton />
          </div>
        </div>
        <div className={styles['print-area__wrapper']}>
          <main className={styles['print-area']}>
            <StaticTransactionReportDocument
              report={result.data.report}
              visibleColumns={result.data.visibleColumns}
              transactionTypeFilter={result.data.transactionTypeFilter}
              visibleReportSections={result.data.visibleReportSections}
            />
          </main>
        </div>
      </div>
    </div>
  )
}
