import './env.js';

const GOOGLE_AI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export const GEMMA_MODEL = process.env.GEMMA_MODEL?.trim() || 'gemma-4-26b-a4b-it';
export const GOOGLE_EMBEDDING_MODEL =
    process.env.GOOGLE_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
export const EMBEDDING_DIMENSIONS = 768;

let circuitOpenUntil = 0;

function getApiKey() {
    return process.env.GOOGLE_AI_API_KEY?.trim() || '';
}

export function isGoogleAIAvailable() {
    const useLocalFlag = String(process.env.USE_LOCAL_AI || '').toLowerCase() === 'true';
    if (useLocalFlag) return false;
    if (Date.now() < circuitOpenUntil) return false;

    const apiKey = getApiKey();
    if (!apiKey || apiKey.length < 15) return false;
    if (apiKey.startsWith('GANTI_') || apiKey.startsWith('YOUR_')) return false;
    return true;
}

export function tripGoogleAICircuit(reason) {
    const cooldownMs = 60000;
    const wasOpen = Date.now() < circuitOpenUntil;
    circuitOpenUntil = Date.now() + cooldownMs;
    if (!wasOpen) {
        console.warn(
            `⚠️ Google AI Studio dinonaktifkan sementara 60 detik (beralih ke local fallback): ${reason}`
        );
    }
}

export function extractJsonFromText(rawText) {
    if (!rawText || typeof rawText !== 'string') {
        throw new Error('Respons teks dari Gemma kosong');
    }

    const stripped = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    try {
        return JSON.parse(stripped);
    } catch {
        const firstBrace = stripped.indexOf('{');
        const lastBrace = stripped.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
        }
        throw new Error('Respons Gemma tidak berbentuk JSON yang valid');
    }
}

export async function generateGoogleEmbedding(text) {
    const apiKey = getApiKey();
    const url = `${GOOGLE_AI_BASE_URL}/models/${GOOGLE_EMBEDDING_MODEL}:embedContent`;

    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
            model: `models/${GOOGLE_EMBEDDING_MODEL}`,
            content: {
                parts: [{ text }],
            },
            outputDimensionality: EMBEDDING_DIMENSIONS,
        }),
        signal: AbortSignal.timeout(10000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data?.error?.message || `HTTP ${res.status} dari Google Embedding API`);
    }

    const values = data?.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) {
        throw new Error('Vector embedding kosong dari Google AI Studio');
    }
    return values;
}

async function callGenerateContent(payload) {
    const apiKey = getApiKey();
    const url = `${GOOGLE_AI_BASE_URL}/models/${GEMMA_MODEL}:generateContent`;

    const res = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
    });

    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
}

export async function generateGemmaJson({ systemPrompt, history = [], userQuestion }) {
    const historyContents = history.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.content }],
    }));

    // Attempt 1: Full Gemma 4 payload with system_instruction, JSON MIME type & minimal thinking
    const primaryPayload = {
        system_instruction: {
            parts: [{ text: systemPrompt }],
        },
        contents: [
            ...historyContents,
            { role: 'user', parts: [{ text: userQuestion }] },
        ],
        generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
            thinkingConfig: {
                thinkingLevel: 'minimal',
            },
        },
    };

    let response = await callGenerateContent(primaryPayload);

    // Attempt 2: Fallback for older Gemma models (e.g. Gemma 3) that do not support system_instruction or responseMimeType
    if (!response.ok && response.status === 400) {
        const inlineContents =
            historyContents.length > 0
                ? [
                      {
                          role: 'user',
                          parts: [{ text: `${systemPrompt}\n\n${historyContents[0].parts[0].text}` }],
                      },
                      ...historyContents.slice(1),
                      { role: 'user', parts: [{ text: userQuestion }] },
                  ]
                : [
                      {
                          role: 'user',
                          parts: [{ text: `${systemPrompt}\n\nPERTANYAAN TERBARU:\n${userQuestion}` }],
                      },
                  ];

        response = await callGenerateContent({
            contents: inlineContents,
            generationConfig: {
                temperature: 0.3,
            },
        });
    }

    if (!response.ok) {
        throw new Error(
            response.data?.error?.message || `HTTP ${response.status} dari Google AI Studio (${GEMMA_MODEL})`
        );
    }

    const parts = response.data?.candidates?.[0]?.content?.parts || [];
    const text = parts
        .filter((p) => !p.thought)
        .map((p) => p.text || '')
        .join('')
        .trim();
    return extractJsonFromText(text);
}
