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

export async function extractTextFromImageBuffer(
  imageBuffer: Buffer,
  mimeType = 'image/jpeg',
): Promise<OcrResult> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in environment')
  }

  const response = await fetch(GEMINI_API_URL, {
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

  if (!response.ok) {
    throw new Error(`Gemini OCR request failed (${response.status})`)
  }

  const result = await response.json()
  const rawText = (result?.candidates?.[0]?.content?.parts ?? [])
    .map((part: { text?: string }) => part?.text ?? '')
    .filter(Boolean)
    .join('\n')

  if (!rawText) {
    throw new Error('Gemini OCR returned no text')
  }

  return { rawText }
}
