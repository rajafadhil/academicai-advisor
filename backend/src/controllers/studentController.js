import { z } from 'zod';
import prisma from '../config/prisma.js';
import { generateEmbedding, buildStudentEmbeddingText } from '../services/embeddingService.js';
import { getStudentStudyPath } from '../services/studyPathService.js';

const updateProfileSchema = z.object({
    nama: z.string().min(2).max(100).optional(),
    semester: z.coerce.number().int().min(1).max(14).optional(),
    ipk: z.coerce.number().min(0).max(4).optional(),
    minatKarir: z.string().max(300).optional(),
    jurusan: z.string().max(100).optional(),
});

export async function getMyProfile(req, res, next) {
    try {
        const student = await prisma.student.findUnique({
            where: { id: req.user.id },
            include: {
                enrollments: {
                    include: { course: { select: { kodeMk: true, namaMk: true, sks: true } } },
                },
                _count: { select: { consultations: true } },
            },
        });

        if (!student) {
            return res.status(404).json({ success: false, error: 'Profil mahasiswa tidak ditemukan' });
        }

        const completedCredits = student.enrollments
            .filter((e) => e.status === 'COMPLETED')
            .reduce((sum, e) => sum + e.course.sks, 0);

        const { passwordHash, embedding, ...safe } = student;
        return res.json({
            success: true,
            student: {
                ...safe,
                completedCredits,
                totalConsultations: student._count.consultations,
            },
        });
    } catch (err) {
        return next(err);
    }
}

export async function updateMyProfile(req, res, next) {
    try {
        const updates = updateProfileSchema.parse(req.body);
        const existing = await prisma.student.findUnique({ where: { id: req.user.id } });
        if (!existing) {
            return res.status(404).json({ success: false, error: 'Mahasiswa tidak ditemukan' });
        }

        const merged = { ...existing, ...updates };
        const embedding = await generateEmbedding(buildStudentEmbeddingText(merged));

        const updated = await prisma.student.update({
            where: { id: req.user.id },
            data: {
                ...updates,
                embedding,
            },
        });

        const { passwordHash, embedding: _emb, ...safe } = updated;
        return res.json({
            success: true,
            message: 'Profil akademik berhasil diperbarui',
            student: safe,
        });
    } catch (err) {
        return next(err);
    }
}

export async function getMyStudyPath(req, res, next) {
    try {
        const student = await prisma.student.findUnique({
            where: { id: req.user.id },
            select: { id: true, nama: true, nim: true, semester: true, ipk: true, targetSks: true, minatKarir: true },
        });
        if (!student) {
            return res.status(404).json({ success: false, error: 'Mahasiswa tidak ditemukan' });
        }

        const studyPath = await getStudentStudyPath(req.user.id);
        return res.json({
            success: true,
            student,
            summary: {
                ...studyPath.summary,
                targetCredits: student.targetSks,
                progressPercent: Math.min(100, Math.round((studyPath.summary.completedCredits / student.targetSks) * 100)),
            },
            nodes: studyPath.nodes,
        });
    } catch (err) {
        return next(err);
    }
}
