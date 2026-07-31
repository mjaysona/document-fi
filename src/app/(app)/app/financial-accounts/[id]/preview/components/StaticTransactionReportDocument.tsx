'use client'

import { TransactionReportDocument } from './TransactionReportDocument'
import type { TransactionReportData } from '../reportData'
import type { TransactionReportColumnKey } from '../columns'
import type { TransactionTypeFilterValue } from '../TransactionTypeFilter'
import type { ReportSectionKey } from '../reportSections'

export type StaticTransactionReportDocumentProps = {
  report: TransactionReportData
  visibleColumns?: TransactionReportColumnKey[]
  transactionTypeFilter?: TransactionTypeFilterValue
  visibleReportSections?: ReportSectionKey[]
}

export function StaticTransactionReportDocument(props: StaticTransactionReportDocumentProps) {
  return <TransactionReportDocument {...props} />
}
