import type { ProjectCurrency } from '@/utilities/projectCurrency'

export type BankEntry = {
  id: string
  name: string
  shortName?: string
  code: string
}

export type ExtractedTransaction = {
  transactionDate?: string
  description?: string
  particulars?: string
  transactionType?: 'debit' | 'credit'
  referenceNumber?: string
  amount?: number
  transactionFee?: number
  subCurrencyAmounts?: Partial<Record<ProjectCurrency, number>>
  subCurrencyFees?: Partial<Record<ProjectCurrency, number>>
  transactionStatus?: 'completed' | 'failed'
  from?: string
  to?: string
}

export type TransactionExtractionResult = {
  extracted: ExtractedTransaction
  detectedSourceBankCode?: string
  detectedDestinationBankCode?: string
  confidence: number
  rawJson: unknown
}

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'

function sanitizeTransactionType(value?: string): ExtractedTransaction['transactionType'] {
  const normalized = String(value || '')
    .toLowerCase()
    .trim()

  if (normalized === 'debit' || normalized === 'credit') {
    return normalized
  }

  return undefined
}

function sanitizeTransactionStatus(value?: string): ExtractedTransaction['transactionStatus'] {
  const normalized = String(value || '')
    .toLowerCase()
    .trim()

  if (normalized === 'completed' || normalized === 'failed') {
    return normalized
  }

  return undefined
}

function asOptionalNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value.replace(/,/g, ''))
    if (Number.isFinite(parsed)) return parsed
  }

  return undefined
}

function extractExplicitCurrencyAmount(
  value: unknown,
  evidence: unknown,
  rawOcrText: string,
  currency: ProjectCurrency,
  allowWaived = false,
): number | undefined {
  const amount = asOptionalNumber(value)
  if (typeof amount !== 'number' || amount < 0 || typeof evidence !== 'string') return undefined
  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()
  const excerpt = normalize(evidence)
  const currencyMarkers: Record<ProjectCurrency, RegExp> = {
    PHP: /(?:\bphp\b|₱)/i,
    USD: /(?:\busd\b|\bus\$|\$)/i,
    CNY: /(?:\bcny\b|\brmb\b|¥|￥)/i,
  }
  if (
    !excerpt ||
    /[\r\n]/.test(evidence) ||
    !normalize(rawOcrText).includes(excerpt) ||
    !currencyMarkers[currency].test(excerpt) ||
    (Object.keys(currencyMarkers) as ProjectCurrency[]).some(
      (otherCurrency) => otherCurrency !== currency && currencyMarkers[otherCurrency].test(excerpt),
    )
  ) {
    return undefined
  }
  if (allowWaived && amount === 0 && /\b(?:free|waived|no\s+fee)\b/i.test(excerpt)) return 0
  const numbers = excerpt.match(/\d[\d,]*(?:\.\d+)?/g) ?? []
  return numbers.length === 1 && Number(numbers[0].replace(/,/g, '')) === amount
    ? amount
    : undefined
}

function asOptionalBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true') return true
    if (normalized === 'false') return false
  }

  return undefined
}

function sanitizeTransactionDateTime(value: unknown): string | undefined {
  const raw = String(value || '').trim()
  if (!raw) return undefined

  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return undefined

  return parsed.toISOString()
}

function sanitizeCounterpartyName(value: unknown): string | undefined {
  const raw = String(value || '')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()

  if (!raw) return undefined

  const cutoffPatterns = [
    /\b(?:acct(?:ount)?\s*(?:no|number)?|account\s*(?:no|number)?|iban|swift|routing|ref(?:erence)?\s*(?:no|number)?|transfer\s*(?:amount|method)|transaction\s*date|notes?)\b/i,
    /\b(?:g-?xchange|gcash|instapay|mari\s*bank|bank|wallet|e-?wallet)\b/i,
  ]

  let sanitized = raw
  for (const pattern of cutoffPatterns) {
    const match = sanitized.match(pattern)
    if (match?.index && match.index > 0) {
      sanitized = sanitized.slice(0, match.index).trim()
    }
  }

  sanitized = sanitized.replace(/[|,;:\-\s]+$/g, '').trim()
  return sanitized || undefined
}

function hasWaivedFeeSignal(rawOcrText: string): boolean {
  const normalized = String(rawOcrText || '').toLowerCase()
  if (!normalized) return false

  return /(transfer\s*fee|service\s*fee|fee)[^\n|]{0,40}\b(free|waived|no\s*fee|0\.00)\b/i.test(
    normalized,
  )
}

export async function extractTransactionWithGemini(params: {
  rawOcrText: string
  banks: BankEntry[]
  projectCurrency?: 'PHP' | 'USD' | 'CNY'
  defaultFinancialAccount?: { bankCode: string; name: string }
}): Promise<TransactionExtractionResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in environment.')
  }

  const bankList = params.banks
    .map((bank) => `${bank.code}: ${bank.name} (${bank.shortName})`)
    .join('\n')

  const defaultAccountInfo = params.defaultFinancialAccount
    ? `\nDefault financial account (for sender/receiver matching):\nBank code: ${params.defaultFinancialAccount.bankCode}\nAccount name: ${params.defaultFinancialAccount.name}`
    : ''

  const prompt = `You are extracting financial transaction fields from OCR text for a Philippine account receipt or statement.

Available banks (code: name):
${bankList}
${defaultAccountInfo}

Return ONLY strict JSON with these keys:
{
  "sourceBankCode": string|null,
  "destinationBankCode": string|null,
  "transactionDate": string|null,
  "description": string|null,
  "particulars": string|null,
  "transactionType": "debit"|"credit"|null,
  "referenceNumber": string|null,
  "amount": number|null,
  "transactionFee": number|null,
  "currencyAmounts": { "PHP": { "amount": number|null, "evidence": string|null }, "USD": { "amount": number|null, "evidence": string|null }, "CNY": { "amount": number|null, "evidence": string|null } },
  "currencyFees": { "PHP": { "amount": number|null, "evidence": string|null }, "USD": { "amount": number|null, "evidence": string|null }, "CNY": { "amount": number|null, "evidence": string|null } },
  "amountIncludesFee": boolean|null,
  "transactionStatus": "completed"|"failed"|null,
  "from": string|null,
  "to": string|null,
  "confidence": number
}
Rules:
- sourceBankCode and destinationBankCode must be exactly one of the codes from the Available banks list above, or null if not identifiable
- If the receipt does not identify a destination bank, use sourceBankCode as destinationBankCode because the transaction may be to the same bank
- particulars should contain the detailed narration, merchant/payment context, or notes from the receipt text
- description must be a readable sentence derived from particulars when particulars exists (example: "Send Money via instaPay ... Notes Tennis coaching" -> "Sent money via Instapay to 099... from Maria Angelica Pascua for tennis coaching.")
- transactionType must be debit or credit only
- transactionDate should include time when the receipt provides it; return a valid ISO 8601 datetime string when possible (example: "2026-05-25T14:30:00+08:00").
- If only date is available, return date-only ISO format (example: "2026-05-25").
- If the sender (from) or receiver (to) details match the default financial account's bank code and name, infer the transactionType as follows: if sender matches, set transactionType to debit; if receiver matches, set transactionType to credit. Otherwise, use the best available information from the OCR text.
- amount and transactionFee must use ${params.projectCurrency || 'the receipt transaction currency'} and amount must exclude the transaction fee
- For each currency, currencyAmounts must contain the transaction amount excluding any fee only if explicitly stated in that currency on the receipt; never infer or convert, and use null if absent or ambiguous
- For each currency, currencyFees must contain the transaction fee only if explicitly stated in that currency on the receipt; never infer or convert, and use null if absent or ambiguous. If explicitly free or waived, use 0.
- For each currency amount or fee, evidence must be the exact receipt text containing that currency indicator and amount, or the explicitly free or waived fee; use null when absent
- transactionFee must be a non-negative number (use 0 when none)
- amountIncludesFee should be true only when extracted amount already includes transaction fee; otherwise false
- If fee text explicitly indicates FREE/waived/no fee, set transactionFee=0 and amountIncludesFee=false, even if a numeric fee is also printed (example: "Transfer Fee PHP 15.00 FREE")
- Example: if receipt says "Amount Sent 1000" and "Fee 10", then amount=1000, transactionFee=10, amountIncludesFee=false
- Example: if receipt says "Total Debited 1010" with "Fee 10", then amount=1010, transactionFee=10, amountIncludesFee=true
- Example: if receipt says "Transfer Amount 25,900", "Transfer Fee 15.00 FREE", "Total Amount 25,900", then amount=25900, transactionFee=0, amountIncludesFee=false
- transactionStatus should default to completed unless the OCR clearly indicates failure, reversal, or cancellation
- For from and to, extract ONLY the person or account holder display name.
- Do NOT include bank names, wallet brands, account numbers, labels, or metadata such as "Acct No.", "Account Number", "G-Xchange", "GCash", "MariBank", "Transfer Method", or "instaPay".
- If a line after the name contains bank/channel/account metadata, exclude that next line from from/to.
- Keep punctuation inside names when valid (e.g., "MARIA ANGELICA P.") but strip trailing metadata.
- do not hallucinate; use null when missing
- confidence must be between 0 and 100

OCR text:
${params.rawOcrText}`

  const response = await fetch(GEMINI_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json' },
    }),
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`Gemini extraction failed (${response.status}): ${message}`)
  }

  const payload = (await response.json()) as any
  const content = payload?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part?.text ?? '')
    .join('')
  if (!content) {
    throw new Error('Gemini response did not include message content.')
  }

  let parsed: any
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new Error('Gemini returned malformed JSON.')
  }

  const confidence = Math.max(0, Math.min(100, Number(parsed.confidence) || 0))
  const validCodes = new Set(params.banks.map((bank) => bank.code))

  const detectedSourceBankCode =
    typeof parsed.sourceBankCode === 'string' && validCodes.has(parsed.sourceBankCode)
      ? parsed.sourceBankCode
      : undefined

  const detectedDestinationBankCode =
    typeof parsed.destinationBankCode === 'string' && validCodes.has(parsed.destinationBankCode)
      ? parsed.destinationBankCode
      : detectedSourceBankCode

  const rawAmount = asOptionalNumber(parsed.amount)
  const rawTransactionFee = asOptionalNumber(parsed.transactionFee)
  let safeTransactionFee =
    typeof rawTransactionFee === 'number' && rawTransactionFee >= 0 ? rawTransactionFee : 0
  const feeWaived = hasWaivedFeeSignal(params.rawOcrText)
  if (feeWaived) {
    safeTransactionFee = 0
  }

  let amountExcludingFee = rawAmount
  const amountIncludesFee = asOptionalBoolean(parsed.amountIncludesFee)

  if (
    typeof rawAmount === 'number' &&
    safeTransactionFee > 0 &&
    rawAmount > safeTransactionFee &&
    amountIncludesFee === true
  ) {
    amountExcludingFee = rawAmount - safeTransactionFee
  }

  const extracted: ExtractedTransaction = {
    transactionDate: sanitizeTransactionDateTime(parsed.transactionDate),
    description: parsed.description || undefined,
    particulars: parsed.particulars || undefined,
    transactionType: sanitizeTransactionType(parsed.transactionType),
    referenceNumber: parsed.referenceNumber || undefined,
    amount: amountExcludingFee,
    transactionFee: safeTransactionFee,
    subCurrencyAmounts: Object.fromEntries(
      (['PHP', 'USD', 'CNY'] as const).flatMap((currency) => {
        const candidate = parsed.currencyAmounts?.[currency]
        const amount = extractExplicitCurrencyAmount(
          candidate?.amount,
          candidate?.evidence,
          params.rawOcrText,
          currency,
        )
        return amount === undefined ? [] : [[currency, amount]]
      }),
    ),
    subCurrencyFees: Object.fromEntries(
      (['PHP', 'USD', 'CNY'] as const).flatMap((currency) => {
        const candidate = parsed.currencyFees?.[currency]
        const fee = extractExplicitCurrencyAmount(
          candidate?.amount,
          candidate?.evidence,
          params.rawOcrText,
          currency,
          true,
        )
        return fee === undefined ? [] : [[currency, fee]]
      }),
    ),
    transactionStatus: sanitizeTransactionStatus(parsed.transactionStatus),
    from: sanitizeCounterpartyName(parsed.from),
    to: sanitizeCounterpartyName(parsed.to),
  }

  return {
    extracted,
    detectedSourceBankCode,
    detectedDestinationBankCode,
    confidence,
    rawJson: parsed,
  }
}
