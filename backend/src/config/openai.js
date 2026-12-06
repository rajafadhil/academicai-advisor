import 'dotenv/config';
import OpenAI from 'openai';

const useLocalFlag = String(process.env.USE_LOCAL_AI || '').toLowerCase() === 'true';
const apiKey = process.env.OPENAI_API_KEY?.trim();

let circuitOpen = false;

export function isOpenAIAvailable() {
    if (useLocalFlag || circuitOpen) return false;
    return Boolean(apiKey && apiKey.length > 10 && !apiKey.startsWith('sk-your'));
}

export function tripOpenAICircuit(reason) {
    if (!circuitOpen) {
        circuitOpen = true;
        console.warn(`⚠️ OpenAI dinonaktifkan sementara (beralih ke local fallback): ${reason}`);
    }
}

export const hasOpenAIKey = isOpenAIAvailable();

export const openai = isOpenAIAvailable()
    ? new OpenAI({ apiKey, maxRetries: 1, timeout: 4500 })
    : null;
