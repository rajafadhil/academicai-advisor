import prisma from '../config/prisma.js';

/**
 * Build interactive Study Path nodes (CourseNode[]) matching frontend types/academic.ts.
 * Combines curriculum courses, student's enrollments (COMPLETED/CURRENT), and latest AI recommendations (RECOMMENDED).
 */
export async function getStudentStudyPath(studentId) {
    const [courses, enrollments, latestConsultations] = await Promise.all([
        prisma.course.findMany({
            include: {
                prerequisites: {
                    select: { kodeMk: true, namaMk: true },
                },
            },
            orderBy: [{ semesterIdeal: 'asc' }, { kodeMk: 'asc' }],
        }),
        prisma.studentCourse.findMany({
            where: { studentId },
            include: { course: { select: { kodeMk: true, sks: true } } },
        }),
        prisma.consultation.findMany({
            where: { studentId },
            orderBy: { createdAt: 'desc' },
            take: 3,
            select: { aiReasoning: true },
        }),
    ]);

    const enrollmentByCourseId = new Map();
    let completedCredits = 0;
    let currentCredits = 0;

    for (const e of enrollments) {
        enrollmentByCourseId.set(e.courseId, e);
        if (e.status === 'COMPLETED') completedCredits += e.course.sks;
        if (e.status === 'CURRENT') currentCredits += e.course.sks;
    }

    // Collect recommended course codes and reasons from recent AI consultations
    const recommendedMap = new Map();
    for (const c of latestConsultations) {
        const recs = c.aiReasoning?.recommendations;
        if (Array.isArray(recs)) {
            for (const rec of recs) {
                const code = rec.courseCode || rec.kode_mk;
                if (code && !recommendedMap.has(code)) {
                    const reason = Array.isArray(rec.reasons || rec.alasan)
                        ? (rec.reasons || rec.alasan)[0]
                        : undefined;
                    recommendedMap.set(code, reason || 'Direkomendasikan oleh AI Advisor sesuai profil Anda.');
                }
            }
        }
    }

    const nodes = courses.map((course) => {
        const enrollment = enrollmentByCourseId.get(course.id);
        let status = 'UNTAKEN';
        let grade;
        let aiReason;

        if (enrollment) {
            status = enrollment.status; // 'COMPLETED' | 'CURRENT'
            grade = enrollment.grade || undefined;
        } else if (recommendedMap.has(course.kodeMk)) {
            status = 'RECOMMENDED';
            aiReason = recommendedMap.get(course.kodeMk);
        }

        return {
            id: course.id,
            code: course.kodeMk,
            name: course.namaMk,
            credits: course.sks,
            semester: course.semesterIdeal,
            status,
            grade,
            prerequisites: course.prerequisites.map((p) => p.kodeMk),
            aiReason,
            category: course.kategori,
            description: course.deskripsi,
        };
    });

    return {
        summary: {
            completedCredits,
            currentCredits,
            totalCourses: courses.length,
            completedCourses: enrollments.filter((e) => e.status === 'COMPLETED').length,
            recommendedCourses: nodes.filter((n) => n.status === 'RECOMMENDED').length,
        },
        nodes,
    };
}
