import prisma from '../config/prisma.js';
import { runConsultationRAG } from '../services/ragService.js';

export async function createConsultation(req, res, next) {
    try {
        const rawQuestion = req.body?.question ?? req.body?.pertanyaan ?? req.body?.message ?? '';
        const question = typeof rawQuestion === 'string' ? rawQuestion.trim() : '';

        // Strict validation per FR-01 & TC-02
        if (!question || question.length < 10) {
            return res.status(400).json({
                success: false,
                error: 'Pertanyaan tidak boleh kosong atau terlalu pendek (minimal 10 karakter)',
            });
        }

        if (question.length > 500) {
            return res.status(400).json({
                success: false,
                error: 'Pertanyaan terlalu panjang (maksimal 500 karakter)',
            });
        }

        const consultationId = req.body?.consultationId || null;

        const result = await runConsultationRAG({
            studentId: req.user.id,
            question,
            consultationId,
        });

        return res.status(201).json({
            success: true,
            data: result,
        });
    } catch (err) {
        return next(err);
    }
}

export async function getMyConsultationHistory(req, res, next) {
    try {
        const consultations = await prisma.consultation.findMany({
            where: { studentId: req.user.id },
            orderBy: { createdAt: 'desc' },
            include: {
                course: { select: { kodeMk: true, namaMk: true } },
            },
        });

        const formatted = consultations.map((c) => ({
            id: c.id,
            code: `CONS-${String(c.id).padStart(3, '0')}`,
            date: c.createdAt,
            question: c.pertanyaan,
            responsePreview: c.aiRecommendation,
            status: c.statusValidasi,
            confidenceScore: Math.round((c.confidenceScore || 0) * 100),
            dosenNotes: c.catatanRevisi || undefined,
            dosenName: c.validatedBy || undefined,
            responseTimeMs: c.responseTimeMs,
            recommendations: c.aiReasoning?.recommendations || [],
            studyPathImpact: c.aiReasoning?.study_path_impact || '',
        }));

        return res.json({
            success: true,
            total: formatted.length,
            history: formatted,
        });
    } catch (err) {
        return next(err);
    }
}

export async function getConsultationById(req, res, next) {
    try {
        const id = Number(req.params.id);
        if (Number.isNaN(id)) {
            return res.status(400).json({ success: false, error: 'ID konsultasi tidak valid' });
        }

        const consultation = await prisma.consultation.findUnique({
            where: { id },
            include: {
                student: { select: { id: true, nama: true, nim: true, semester: true, ipk: true, minatKarir: true } },
                course: { select: { kodeMk: true, namaMk: true } },
            },
        });

        if (!consultation) {
            return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
        }

        // Students may only view their own consultations; admins can view any
        if (req.user.role !== 'ADMIN' && consultation.studentId !== req.user.id) {
            return res.status(403).json({
                success: false,
                error: 'Anda tidak memiliki akses ke konsultasi ini',
            });
        }

        return res.json({
            success: true,
            consultation,
        });
    } catch (err) {
        return next(err);
    }
}
