import prisma from '../config/prisma.js';
import { openai, isOpenAIAvailable, tripOpenAICircuit } from '../config/openai.js';
import { searchRelevantCourses } from './embeddingService.js';

const MAX_HISTORY_TURNS = 10;

function inferCareerBenefit(course) {
    const text = `${course.namaMk} ${course.deskripsi} ${course.silabus}`.toLowerCase();
    if (text.includes('machine learning') || text.includes('deep learning') || text.includes('nlp')) {
        return 'Membuka jalur karir sebagai ML Engineer, Data Scientist, dan AI Engineer.';
    }
    if (text.includes('kriptografi') || text.includes('keamanan') || text.includes('hacking') || text.includes('forensik')) {
        return 'Mempersiapkan kompetensi untuk karir Cyber Security Analyst, Pentester, dan Security Engineer.';
    }
    if (text.includes('cloud') || text.includes('mlops') || text.includes('docker') || text.includes('kubernetes')) {
        return 'Sangat dicari untuk posisi MLOps Engineer, Cloud Architect, dan DevOps Engineer.';
    }
    if (text.includes('big data') || text.includes('data mining') || text.includes('business intelligence')) {
        return 'Mendukung jalur karir sebagai Data Engineer, Data Analyst, dan BI Developer.';
    }
    if (text.includes('mobile') || text.includes('web') || text.includes('perangkat lunak')) {
        return 'Memperkuat portofolio sebagai Fullstack Developer, Mobile Engineer, atau Software Engineer.';
    }
    if (text.includes('iot') || text.includes('embedded')) {
        return 'Membuka peluang di bidang IoT Engineer dan Smart Systems Developer.';
    }
    return `Memperkuat fondasi teknis di bidang ${course.namaMk} untuk kesiapan industri TI.`;
}

function buildSystemPrompt(student, topCourses, conversationHistory, userQuery) {
    const kbSummary = topCourses.map((c) => ({
        kode_mk: c.kodeMk,
        nama_mk: c.namaMk,
        sks: c.sks,
        semester_ideal: c.semesterIdeal,
        kategori: c.kategori,
        deskripsi: c.deskripsi,
        silabus: c.silabus,
        prasyarat: c.prerequisites.map((p) => `${p.kodeMk} - ${p.namaMk} (${p.isFulfilled ? 'TERPENUHI' : 'BELUM'})`),
    }));

    return `Anda adalah Academic Advisor AI untuk Program Studi S1 Teknologi Informasi.
Tugas Anda adalah membantu mahasiswa memilih mata kuliah yang sesuai dengan profil akademik, minat karir, dan progress studi mereka.

ATURAN:
1. Hanya rekomendasikan mata kuliah yang ada dalam KNOWLEDGE BASE yang diberikan.
2. Setiap rekomendasi WAJIB disertai minimal 2 alasan spesifik.
3. Alasan harus merujuk pada: (a) kesesuaian minat, (b) status prasyarat, (c) manfaat karir.
4. Berikan confidence score 0-1 berdasarkan keyakinan Anda.
5. Gunakan bahasa Indonesia yang formal tapi ramah.
6. JANGAN mengarang mata kuliah yang tidak ada di knowledge base.

PROFIL MAHASISWA:
- Nama: ${student.nama}
- Semester: ${student.semester}
- IPK: ${student.ipk}
- Minat Karir: ${student.minatKarir || 'Teknologi Informasi'}

KNOWLEDGE BASE (Mata Kuliah Relevan):
${JSON.stringify(kbSummary, null, 2)}

RIWAYAT PERCAKAPAN SEBELUMNYA:
${JSON.stringify(conversationHistory.slice(-MAX_HISTORY_TURNS))}

PERTANYAAN MAHASISWA:
${userQuery}

FORMAT OUTPUT (JSON valid):
{
  "recommendations": [
    {
      "kode_mk": "TI301",
      "nama_mk": "Machine Learning",
      "alasan": ["Alasan spesifik 1", "Alasan spesifik 2"],
      "manfaat_karir": "Manfaat karir spesifik",
      "confidence": 0.92
    }
  ],
  "general_advice": "Saran umum yang kontekstual...",
  "study_path_impact": "Dampak terhadap study path..."
}`;
}

function generateLocalStructuredResponse(student, candidateCourses, userQuery) {
    const selected = candidateCourses.slice(0, 3);

    const recommendations = selected.map((course) => {
        const fulfilledPrereqs = course.prerequisites.filter((p) => p.isFulfilled);
        const missingPrereqs = course.prerequisites.filter((p) => !p.isFulfilled);

        const prereqReason =
            course.prerequisites.length === 0
                ? 'Tidak memiliki prasyarat khusus sehingga dapat langsung diambil sesuai rencana studi Anda.'
                : missingPrereqs.length === 0
                    ? `Seluruh prasyarat (${fulfilledPrereqs.map((p) => `${p.name}${p.grade ? ` (${p.grade})` : ''}`).join(', ')}) sudah Anda lulusi.`
                    : `Perlu memperhatikan prasyarat ${missingPrereqs.map((p) => `${p.code} - ${p.name}`).join(', ')} yang belum lulus sebelum mengambil mata kuliah ini.`;

        const interestReason = student.minatKarir
            ? `Sangat relevan dengan minat karir Anda di bidang ${student.minatKarir} serta pertanyaan mengenai "${userQuery.slice(0, 70)}${userQuery.length > 70 ? '...' : ''}".`
            : `Sesuai dengan topik yang Anda tanyakan dan ideal diambil di sekitar semester ${course.semesterIdeal}.`;

        const syllabusReason = `Silabus mencakup materi kunci: ${course.silabus.split(',').slice(0, 3).join(', ')}.`;

        const prereqRatio =
            course.prerequisites.length === 0
                ? 1
                : fulfilledPrereqs.length / course.prerequisites.length;

        const interestFit = 0.85;
        const computedConfidence = Number(
            Math.min(0.98, Math.max(0.55, course.similarityScore * 0.4 + prereqRatio * 0.3 + interestFit * 0.3)).toFixed(2)
        );

        return {
            kode_mk: course.kodeMk,
            nama_mk: course.namaMk,
            alasan: [interestReason, prereqReason, syllabusReason],
            manfaat_karir: inferCareerBenefit(course),
            confidence: computedConfidence,
        };
    });

    const totalRecSks = selected.reduce((sum, c) => sum + c.sks, 0);
    const primaryNames = selected.map((c) => `${c.kodeMk} (${c.namaMk})`).join(', ');

    return {
        recommendations,
        general_advice: `Halo ${student.nama}, berdasarkan profil Anda (Semester ${student.semester}, IPK ${student.ipk}, minat ${student.minatKarir || 'Teknologi Informasi'}), saya merekomendasikan ${primaryNames}. Kombinasi ini selaras dengan kurikulum resmi dan kesiapan prasyarat Anda.`,
        study_path_impact: `Mengambil ${selected.length} mata kuliah rekomendasi ini (${totalRecSks} SKS) akan mempercepat pencapaian fokus peminatan Anda dan membuka akses ke mata kuliah lanjutan serta Tugas Akhir.`,
    };
}

/**
 * Full 5-step RAG Pipeline:
 * 1. Query Embedding
 * 2. Vector Similarity Search (Top-K)
 * 3. Context Assembly (Profile + Prerequisites + Multi-turn History)
 * 4. LLM Generation (OpenAI gpt-4o-mini JSON mode OR Local Fallback)
 * 5. Post-Processing, Anti-Hallucination DB Validation & Persistence
 */
export async function runConsultationRAG({ studentId, question, consultationId = null }) {
    const startTime = Date.now();

    const [student, enrollments, existingConsultation] = await Promise.all([
        prisma.student.findUnique({ where: { id: studentId } }),
        prisma.studentCourse.findMany({
            where: { studentId },
            include: { course: { select: { id: true, kodeMk: true, namaMk: true } } },
        }),
        consultationId
            ? prisma.consultation.findFirst({
                where: { id: Number(consultationId), studentId },
            })
            : null,
    ]);

    if (!student) {
        const err = new Error('Profil mahasiswa tidak ditemukan');
        err.statusCode = 404;
        throw err;
    }

    const completedMap = new Map();
    const currentSet = new Set();
    for (const e of enrollments) {
        if (e.status === 'COMPLETED') completedMap.set(e.course.kodeMk, e.grade || 'Lulus');
        if (e.status === 'CURRENT') currentSet.add(e.course.kodeMk);
    }

    // Step 1 & 2: Embedding + Semantic Search Top-8, then prioritize untaken courses for Top-5
    const enrichedQuery = `${question} ${student.minatKarir || ''}`.trim();
    const retrievedRaw = await searchRelevantCourses(enrichedQuery, student.semester, 8);

    const untaken = retrievedRaw.filter(
        (c) => !completedMap.has(c.kodeMk) && !currentSet.has(c.kodeMk)
    );
    const topCourses = (untaken.length >= 2 ? untaken : retrievedRaw).slice(0, 5).map((course) => ({
        ...course,
        prerequisites: course.prerequisites.map((p) => ({
            code: p.kodeMk,
            name: p.namaMk,
            isFulfilled: completedMap.has(p.kodeMk),
            grade: completedMap.get(p.kodeMk) || null,
        })),
    }));

    const courseByCode = new Map(topCourses.map((c) => [c.kodeMk, c]));

    // Step 3: Multi-turn conversation history
    const prevHistory = Array.isArray(existingConsultation?.conversationCtx)
        ? existingConsultation.conversationCtx
        : [];

    // Step 4: Generate structured output (OpenAI or Local Fallback)
    let rawOutput = null;
    let aiMode = 'local-fallback';

    if (isOpenAIAvailable() && openai) {
        try {
            const prompt = buildSystemPrompt(student, topCourses, prevHistory, question);
            const completion = await openai.chat.completions.create({
                model: 'gpt-4o-mini',
                response_format: { type: 'json_object' },
                temperature: 0.3,
                messages: [
                    { role: 'system', content: prompt },
                    ...prevHistory.slice(-MAX_HISTORY_TURNS),
                    { role: 'user', content: question },
                ],
            });
            const content = completion.choices[0]?.message?.content;
            if (content) {
                rawOutput = JSON.parse(content);
                aiMode = 'openai-gpt-4o-mini';
            }
        } catch (err) {
            tripOpenAICircuit(err.message);
        }
    }

    if (!rawOutput || !Array.isArray(rawOutput.recommendations)) {
        rawOutput = generateLocalStructuredResponse(student, topCourses, question);
        aiMode = 'local-fallback';
    }

    // Step 5: Post-processing & Anti-hallucination validation (only courses in DB)
    const validatedRecommendations = [];
    for (const rec of rawOutput.recommendations) {
        const code = rec.kode_mk || rec.courseCode;
        const dbCourse = courseByCode.get(code);
        if (!dbCourse) continue; // Reject hallucinated course codes

        const prereqs = dbCourse.prerequisites.map(({ code: pCode, name, isFulfilled }) => ({
            code: pCode,
            name,
            isFulfilled,
        }));

        const prereqRatio =
            prereqs.length === 0
                ? 1
                : prereqs.filter((p) => p.isFulfilled).length / prereqs.length;

        const llmConf = typeof rec.confidence === 'number'
            ? (rec.confidence > 1 ? rec.confidence / 100 : rec.confidence)
            : 0.85;

        const finalConfidence01 = Number(
            Math.min(0.99, Math.max(0.4, dbCourse.similarityScore * 0.4 + prereqRatio * 0.3 + llmConf * 0.3)).toFixed(2)
        );

        const reasons = Array.isArray(rec.alasan || rec.reasons) && (rec.alasan || rec.reasons).length >= 2
            ? (rec.alasan || rec.reasons)
            : [
                `Sesuai dengan minat karir Anda di bidang ${student.minatKarir || 'Teknologi Informasi'}.`,
                `Relevan dengan kurikulum semester ${dbCourse.semesterIdeal} (${dbCourse.sks} SKS).`,
            ];

        validatedRecommendations.push({
            courseCode: dbCourse.kodeMk,
            courseName: dbCourse.namaMk,
            credits: dbCourse.sks,
            semester: dbCourse.semesterIdeal,
            confidenceScore: Math.round(finalConfidence01 * 100), // 0-100 for frontend
            confidence: finalConfidence01, // 0-1 per PRD
            reasons,
            careerBenefit: rec.manfaat_karir || rec.careerBenefit || inferCareerBenefit(dbCourse),
            prerequisites: prereqs,
            syllabusSnippet: dbCourse.silabus,
        });
    }

    // Ensure at least 2 recommendations if LLM filtered out too many
    if (validatedRecommendations.length === 0 && topCourses.length > 0) {
        const fallback = generateLocalStructuredResponse(student, topCourses, question);
        for (const rec of fallback.recommendations) {
            const dbCourse = courseByCode.get(rec.kode_mk);
            if (!dbCourse) continue;
            validatedRecommendations.push({
                courseCode: dbCourse.kodeMk,
                courseName: dbCourse.namaMk,
                credits: dbCourse.sks,
                semester: dbCourse.semesterIdeal,
                confidenceScore: Math.round(rec.confidence * 100),
                confidence: rec.confidence,
                reasons: rec.alasan,
                careerBenefit: rec.manfaat_karir,
                prerequisites: dbCourse.prerequisites.map(({ code, name, isFulfilled }) => ({
                    code,
                    name,
                    isFulfilled,
                })),
                syllabusSnippet: dbCourse.silabus,
            });
        }
    }

    const avgConfidence =
        validatedRecommendations.length > 0
            ? Number(
                (
                    validatedRecommendations.reduce((sum, r) => sum + r.confidence, 0) /
                    validatedRecommendations.length
                ).toFixed(2)
            )
            : 0.75;

    const generalAdvice =
        rawOutput.general_advice ||
        `Berdasarkan profil Anda (Semester ${student.semester}, IPK ${student.ipk}), berikut rekomendasi mata kuliah terbaik untuk semester berikutnya.`;

    const studyPathImpact =
        rawOutput.study_path_impact ||
        'Rekomendasi ini membantu menyelesaikan jalur peminatan Anda secara terstruktur.';

    const updatedHistory = [
        ...prevHistory,
        { role: 'user', content: question },
        { role: 'assistant', content: generalAdvice },
    ].slice(-MAX_HISTORY_TURNS * 2);

    const responseTimeMs = Date.now() - startTime;
    const primaryCourse = validatedRecommendations[0]
        ? courseByCode.get(validatedRecommendations[0].courseCode)
        : null;

    const aiReasoningPayload = {
        mode: aiMode,
        recommendations: validatedRecommendations,
        general_advice: generalAdvice,
        study_path_impact: studyPathImpact,
    };

    const consultation = await prisma.consultation.create({
        data: {
            studentId,
            courseId: primaryCourse?.id || null,
            pertanyaan: question,
            aiRecommendation: generalAdvice,
            aiReasoning: aiReasoningPayload,
            confidenceScore: avgConfidence,
            statusValidasi: 'PENDING',
            conversationCtx: updatedHistory,
            responseTimeMs,
        },
    });

    return {
        consultationId: consultation.id,
        status: consultation.statusValidasi,
        aiMode,
        responseTimeMs,
        confidenceScore: avgConfidence,
        generalAdvice,
        studyPathImpact,
        recommendations: validatedRecommendations,
        createdAt: consultation.createdAt,
    };
}
