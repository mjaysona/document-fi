/**
 * OCR provider abstraction.
 * All transaction receipt callers use this module.
 * Swap the underlying provider here without touching callers.
 */

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'

export interface OcrResult {
  /** Concatenated markdown text from all pages */
  rawText: string
}

export class OcrProviderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OcrProviderError'
  }
}

export async function extractTextFromImageBuffer(
  imageBuffer: Buffer,
  mimeType = 'image/jpeg',
): Promise<OcrResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new OcrProviderError(
      'Receipt OCR is unavailable: the Gemini API key may be wrong, expired, or missing from the server environment.',
    )
  }

  let response: Response
  try {
    response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Transcribe all visible text from this receipt. Preserve its wording, line breaks, and table structure. Return only the transcription; do not summarize or infer missing text.',
              },
              {
                inlineData: {
                  mimeType,
                  data: imageBuffer.toString('base64'),
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0 },
      }),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network request failed.'
    throw new OcrProviderError(`Receipt OCR request could not reach Gemini: ${message}`)
  }

  if (!response.ok) {
    let providerMessage = ''
    let providerReason = ''
    try {
      const body = (await response.json()) as {
        error?: { message?: string; details?: { reason?: string }[] }
      }
      providerMessage = body.error?.message?.trim() ?? ''
      providerReason = body.error?.details?.map((detail) => detail.reason ?? '').join(' ') ?? ''
    } catch {
      // Some upstream failures do not return a JSON body.
    }
    if (
      response.status === 401 ||
      response.status === 403 ||
      (response.status === 400 && /api[ _-]?key/i.test(`${providerMessage} ${providerReason}`))
    ) {
      throw new OcrProviderError(
        `Receipt OCR is unavailable: the Gemini API key may be wrong, expired, or missing from the server environment, or may not have access (HTTP ${response.status}).`,
      )
    }
    const detail = providerMessage ? `: ${providerMessage}` : ''
    throw new OcrProviderError(`Gemini OCR request failed (${response.status})${detail}`)
  }

  const result = await response.json()
  const rawText = (result?.candidates?.[0]?.content?.parts ?? [])
    .map((part: { text?: string }) => part?.text ?? '')
    .filter(Boolean)
    .join('\n')

  if (!rawText) {
    throw new OcrProviderError('Gemini OCR returned no readable text.')
  }

  return { rawText }
}
