import { z } from 'zod';
import prisma from '../config/prisma.js';
import { generateEmbedding, buildCourseEmbeddingText } from '../services/embeddingService.js';

const updateStatusSchema = z.object({
    status: z.enum(['PENDING', 'APPROVED', 'REVISED']),
    catatanRevisi: z.string().max(1000).optional().nullable(),
});

const courseSchema = z.object({
    kodeMk: z.string().min(2).max(15),
    namaMk: z.string().min(2).max(150),
    sks: z.coerce.number().int().min(1).max(8),
    kategori: z.string().min(2).max(50).default('Wajib'),
    semesterIdeal: z.coerce.number().int().min(1).max(8),
    deskripsi: z.string().min(5),
    silabus: z.string().min(5),
    prerequisiteCodes: z.array(z.string()).optional().default([]),
});

export async function getDashboardStats(req, res, next) {
    try {
        const [totalStudents, totalCourses, consultations, students] = await Promise.all([
            prisma.student.count({ where: { role: 'MAHASISWA' } }),
            prisma.course.count(),
            prisma.consultation.findMany({
                select: { statusValidasi: true, responseTimeMs: true, confidenceScore: true },
            }),
            prisma.student.findMany({
                where: { role: 'MAHASISWA' },
                select: { minatKarir: true },
            }),
        ]);

        const totalConsultations = consultations.length;
        const pendingCount = consultations.filter((c) => c.statusValidasi === 'PENDING').length;
        const approvedCount = consultations.filter((c) => c.statusValidasi === 'APPROVED').length;
        const revisedCount = consultations.filter((c) => c.statusValidasi === 'REVISED').length;

        const validatedTotal = approvedCount + revisedCount;
        const approvalRate = validatedTotal > 0 ? Math.round((approvedCount / validatedTotal) * 100) : 0;

        const timed = consultations.filter((c) => typeof c.responseTimeMs === 'number');
        const avgResponseTimeMs = timed.length > 0
            ? Math.round(timed.reduce((sum, c) => sum + c.responseTimeMs, 0) / timed.length)
            : 0;

        const categoryCounts = {
            'Machine Learning & AI': 0,
            'Cyber Security & Forensic': 0,
            'Cloud, Data & IoT': 0,
            'Software, Web & Mobile': 0,
        };

        const aiKeywords = ['ai', 'machine learning', 'deep learning', 'nlp', 'data science', 'data scientist', 'mlops', 'vision', 'robotics'];
        const secKeywords = ['security', 'cyber', 'forensic', 'hacking'];
        const cloudDataKeywords = ['cloud', 'devops', 'big data', 'data analyst', 'business intelligence', 'data engineering', 'iot', 'embedded'];

        for (const s of students) {
            const interest = (s.minatKarir || '').toLowerCase();
            if (aiKeywords.some((kw) => interest.includes(kw))) {
                categoryCounts['Machine Learning & AI']++;
            } else if (secKeywords.some((kw) => interest.includes(kw))) {
                categoryCounts['Cyber Security & Forensic']++;
            } else if (cloudDataKeywords.some((kw) => interest.includes(kw))) {
                categoryCounts['Cloud, Data & IoT']++;
            } else {
                categoryCounts['Software, Web & Mobile']++;
            }
        }

        const careerDistribution = Object.entries(categoryCounts).map(([title, count]) => ({
            title,
            count,
            percentage: totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0,
        }));

        return res.json({
            success: true,
            stats: {
                totalStudents,
                totalCourses,
                totalConsultations,
                pendingCount,
                approvedCount,
                revisedCount,
                approvalRate,
                avgResponseTimeMs,
                careerDistribution,
            },
        });
    } catch (err) {
        return next(err);
    }
}

export async function listAllConsultations(req, res, next) {
    try {
        const { status, studentId, from, to, search } = req.query;

        const where = {};
        if (status && ['PENDING', 'APPROVED', 'REVISED'].includes(String(status).toUpperCase())) {
            where.statusValidasi = String(status).toUpperCase();
        }
        if (studentId) {
            where.studentId = Number(studentId);
        }
        if (from || to) {
            where.createdAt = {};
            if (from) where.createdAt.gte = new Date(String(from));
            if (to) where.createdAt.lte = new Date(String(to));
        }
        if (search) {
            where.OR = [
                { pertanyaan: { contains: String(search), mode: 'insensitive' } },
                { student: { nama: { contains: String(search), mode: 'insensitive' } } },
                { student: { nim: { contains: String(search), mode: 'insensitive' } } },
            ];
        }

        const consultations = await prisma.consultation.findMany({
            where,
            include: {
                student: {
                    select: { id: true, nama: true, nim: true, email: true, semester: true, ipk: true, minatKarir: true },
                },
                course: {
                    select: { id: true, kodeMk: true, namaMk: true },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        return res.json({
            success: true,
            total: consultations.length,
            consultations,
        });
    } catch (err) {
        return next(err);
    }
}

export async function getAdminConsultationDetail(req, res, next) {
    try {
        const id = Number(req.params.id);
        if (Number.isNaN(id)) {
            return res.status(400).json({ success: false, error: 'ID konsultasi tidak valid' });
        }

        const consultation = await prisma.consultation.findUnique({
            where: { id },
            include: {
                student: {
                    select: { id: true, nama: true, nim: true, email: true, semester: true, ipk: true, minatKarir: true },
                },
                course: {
                    select: { id: true, kodeMk: true, namaMk: true, sks: true },
                },
            },
        });

        if (!consultation) {
            return res.status(404).json({ success: false, error: 'Konsultasi tidak ditemukan' });
        }

        return res.json({
            success: true,
            consultation,
        });
    } catch (err) {
        return next(err);
    }
}

export async function updateConsultationStatus(req, res, next) {
    try {
        const id = Number(req.params.id);
        if (Number.isNaN(id)) {
            return res.status(400).json({ success: false, error: 'ID konsultasi tidak valid' });
        }

        const { status, catatanRevisi } = updateStatusSchema.parse(req.body);

        const updated = await prisma.consultation.update({
            where: { id },
            data: {
                statusValidasi: status,
                catatanRevisi: catatanRevisi ?? null,
                validatedBy: req.user.nama || 'Admin Akademik',
            },
            include: {
                student: { select: { id: true, nama: true, nim: true } },
            },
        });

        return res.json({
            success: true,
            message: `Status konsultasi berhasil diubah menjadi ${status}`,
            consultation: updated,
        });
    } catch (err) {
        return next(err);
    }
}

export async function createCourse(req, res, next) {
    try {
        const data = courseSchema.parse(req.body);
        const embedding = await generateEmbedding(buildCourseEmbeddingText(data));

        let prereqConnect = [];
        if (data.prerequisiteCodes.length > 0) {
            const prereqs = await prisma.course.findMany({
                where: { kodeMk: { in: data.prerequisiteCodes } },
                select: { id: true },
            });
            prereqConnect = prereqs.map((p) => ({ id: p.id }));
        }

        const course = await prisma.course.create({
            data: {
                kodeMk: data.kodeMk.toUpperCase(),
                namaMk: data.namaMk,
                sks: data.sks,
                kategori: data.kategori,
                semesterIdeal: data.semesterIdeal,
                deskripsi: data.deskripsi,
                silabus: data.silabus,
                embedding,
                prerequisites: { connect: prereqConnect },
            },
            include: {
                prerequisites: { select: { id: true, kodeMk: true, namaMk: true } },
            },
        });

        const { embedding: _emb, ...safe } = course;
        return res.status(201).json({
            success: true,
            message: 'Mata kuliah berhasil ditambahkan ke knowledge base',
            course: safe,
        });
    } catch (err) {
        return next(err);
    }
}

export async function updateCourse(req, res, next) {
    try {
        const id = Number(req.params.id);
        if (Number.isNaN(id)) {
            return res.status(400).json({ success: false, error: 'ID mata kuliah tidak valid' });
        }

        const partialSchema = courseSchema.partial();
        const updates = partialSchema.parse(req.body);

        const existing = await prisma.course.findUnique({ where: { id } });
        if (!existing) {
            return res.status(404).json({ success: false, error: 'Mata kuliah tidak ditemukan' });
        }

        const merged = { ...existing, ...updates };
        const embedding = await generateEmbedding(buildCourseEmbeddingText(merged));

        const updateData = {
            ...(updates.kodeMk ? { kodeMk: updates.kodeMk.toUpperCase() } : {}),
            ...(updates.namaMk ? { namaMk: updates.namaMk } : {}),
            ...(updates.sks !== undefined ? { sks: updates.sks } : {}),
            ...(updates.kategori ? { kategori: updates.kategori } : {}),
            ...(updates.semesterIdeal !== undefined ? { semesterIdeal: updates.semesterIdeal } : {}),
            ...(updates.deskripsi ? { deskripsi: updates.deskripsi } : {}),
            ...(updates.silabus ? { silabus: updates.silabus } : {}),
            embedding,
        };

        if (updates.prerequisiteCodes) {
            const prereqs = await prisma.course.findMany({
                where: { kodeMk: { in: updates.prerequisiteCodes } },
                select: { id: true },
            });
            updateData.prerequisites = { set: prereqs.map((p) => ({ id: p.id })) };
        }

        const updated = await prisma.course.update({
            where: { id },
            data: updateData,
            include: {
                prerequisites: { select: { id: true, kodeMk: true, namaMk: true } },
            },
        });

        const { embedding: _emb, ...safe } = updated;
        return res.json({
            success: true,
            message: 'Mata kuliah berhasil diperbarui',
            course: safe,
        });
    } catch (err) {
        return next(err);
    }
}

export async function deleteCourse(req, res, next) {
    try {
        const id = Number(req.params.id);
        if (Number.isNaN(id)) {
            return res.status(400).json({ success: false, error: 'ID mata kuliah tidak valid' });
        }

        await prisma.course.delete({ where: { id } });
        return res.json({
            success: true,
            message: 'Mata kuliah berhasil dihapus',
        });
    } catch (err) {
        return next(err);
    }
}
