import {
    isGoogleAIAvailable,
    tripGoogleAICircuit,
    generateGoogleEmbedding,
} from '../config/googleAI.js';
import prisma from '../config/prisma.js';

const LOCAL_DIM = 128;

// Domain synonym expansion for Indonesian/English academic terms in local fallback mode
const SYNONYM_MAP = {
    ai: ['ai', 'kecerdasan', 'buatan', 'machine', 'learning', 'deep', 'neural', 'nlp', 'vision', 'data'],
    ml: ['machine', 'learning', 'ml', 'ai', 'data', 'science', 'statistika', 'deep', 'neural', 'python'],
    'machine learning': ['machine', 'learning', 'ai', 'statistika', 'data', 'deep', 'nlp'],
    'deep learning': ['deep', 'learning', 'vision', 'neural', 'ai', 'machine', 'nlp'],
    data: ['data', 'science', 'analytics', 'big', 'basis', 'database', 'statistika', 'mining', 'warehouse'],
    nlp: ['nlp', 'bahasa', 'alami', 'text', 'llm', 'chatbot', 'transformer', 'ai'],
    security: ['security', 'keamanan', 'cyber', 'kriptografi', 'jaringan', 'forensik', 'ethical', 'hacking'],
    keamanan: ['keamanan', 'security', 'cyber', 'kriptografi', 'jaringan', 'forensik'],
    cyber: ['cyber', 'security', 'keamanan', 'kriptografi', 'jaringan', 'forensik'],
    web: ['web', 'frontend', 'backend', 'fullstack', 'javascript', 'react', 'api', 'software', 'rpl'],
    mobile: ['mobile', 'android', 'ios', 'flutter', 'aplikasi', 'ui', 'ux'],
    cloud: ['cloud', 'devops', 'mlops', 'docker', 'kubernetes', 'sistem', 'terdistribusi', 'jaringan'],
    mlops: ['mlops', 'cloud', 'devops', 'machine', 'learning', 'pipeline', 'big', 'data'],
    software: ['software', 'rpl', 'rekayasa', 'perangkat', 'lunak', 'web', 'mobile', 'testing', 'ui', 'ux'],
    skripsi: ['skripsi', 'tugas', 'akhir', 'metodologi', 'penelitian', 'riset'],
    ui: ['ui', 'ux', 'interaksi', 'manusia', 'komputer', 'desain', 'web', 'mobile'],
    jaringan: ['jaringan', 'komputer', 'network', 'keamanan', 'cloud', 'iot'],
    iot: ['iot', 'internet', 'things', 'embedded', 'jaringan', 'sistem'],
};

function tokenize(text) {
    const cleaned = (text || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 1);

    const expanded = [...cleaned];
    for (const token of cleaned) {
        if (SYNONYM_MAP[token]) {
            expanded.push(...SYNONYM_MAP[token]);
        }
    }
    return expanded;
}

function hashToken(token, seed = 0) {
    let h = 2166136261 ^ seed;
    for (let i = 0; i < token.length; i++) {
        h ^= token.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

/**
 * Deterministic local embedding fallback (hashed bag-of-words + character trigrams).
 * Used automatically when OPENAI_API_KEY is not configured.
 */
export function generateLocalEmbedding(text) {
    const vec = new Array(LOCAL_DIM).fill(0);
    const tokens = tokenize(text);

    for (const token of tokens) {
        const idx = hashToken(token, 17) % LOCAL_DIM;
        const sign = hashToken(token, 31) % 2 === 0 ? 1 : -1;
        vec[idx] += sign * 1.0;

        // Add character trigrams for partial word matching
        if (token.length >= 4) {
            for (let i = 0; i <= token.length - 3; i++) {
                const tri = token.slice(i, i + 3);
                const tIdx = hashToken(tri, 53) % LOCAL_DIM;
                vec[tIdx] += 0.25;
            }
        }
    }

    const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
    if (norm === 0) return vec;
    return vec.map((v) => Number((v / norm).toFixed(6)));
}

/**
 * Generate embedding via Google AI Studio (gemini-embedding-001), or local fallback if no API key.
 */
export async function generateEmbedding(text) {
    if (isGoogleAIAvailable()) {
        try {
            return await generateGoogleEmbedding(text);
        } catch (err) {
            tripGoogleAICircuit(err.message);
        }
    }
    return generateLocalEmbedding(text);
}

export function buildCourseEmbeddingText(course) {
    return `${course.kodeMk} ${course.namaMk} (${course.kategori}) - ${course.deskripsi} - Silabus: ${course.silabus}`;
}

export function buildStudentEmbeddingText(student) {
    return `${student.minatKarir || 'Teknologi Informasi'} - Semester ${student.semester} - IPK ${student.ipk}`;
}

export function cosineSimilarity(vecA, vecB) {
    if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
        return 0;
    }
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dot += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Semantic vector search for Top-K relevant courses.
 * Filters by semesterIdeal <= studentSemester + 2 (as specified in PRD 11.2).
 */
export async function searchRelevantCourses(queryText, studentSemester = 5, topK = 5) {
    const queryEmbedding = await generateEmbedding(queryText);

    const courses = await prisma.course.findMany({
        where: {
            semesterIdeal: {
                lte: Math.min(studentSemester + 2, 8),
            },
        },
        include: {
            prerequisites: {
                select: { id: true, kodeMk: true, namaMk: true },
            },
        },
    });

    const queryTokens = new Set(tokenize(queryText));
    const localQueryEmbedding = generateLocalEmbedding(queryText);

    const scored = courses.map((course) => {
        let activeQueryEmb = queryEmbedding;
        let courseEmbedding = course.embedding;

        // If stored DB vector dimension mismatches active embedding dimension (e.g. 128 local vs 768 Google before re-seed),
        // fall back cleanly to 128-dim local embeddings on both sides so cosine similarity remains accurate.
        if (!courseEmbedding || courseEmbedding.length !== activeQueryEmb.length) {
            activeQueryEmb = localQueryEmbedding;
            courseEmbedding = generateLocalEmbedding(buildCourseEmbeddingText(course));
        }

        const vecSim = Math.max(0, cosineSimilarity(activeQueryEmb, courseEmbedding));

        // Mild keyword overlap boost for local fallback precision
        const courseTokens = new Set(tokenize(buildCourseEmbeddingText(course)));
        let overlap = 0;
        for (const t of queryTokens) {
            if (courseTokens.has(t)) overlap++;
        }
        const keywordScore = queryTokens.size > 0 ? Math.min(1, overlap / Math.max(3, queryTokens.size)) : 0;

        const usingGoogle = isGoogleAIAvailable() && activeQueryEmb === queryEmbedding;
        const similarityScore = usingGoogle
            ? Number(vecSim.toFixed(4))
            : Number(Math.min(0.98, vecSim * 0.65 + keywordScore * 0.35 + 0.15).toFixed(4));

        return {
            ...course,
            similarityScore,
        };
    });

    scored.sort((a, b) => b.similarityScore - a.similarityScore);
    return scored.slice(0, topK);
}
