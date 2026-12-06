import prisma from '../config/prisma.js';

function formatCourse(course) {
    const { embedding, ...rest } = course;
    return {
        ...rest,
        prerequisites: (course.prerequisites || []).map((p) => ({
            id: p.id,
            kodeMk: p.kodeMk,
            namaMk: p.namaMk,
        })),
    };
}

export async function listCourses(req, res, next) {
    try {
        const { semester, kategori, search } = req.query;

        const where = {};
        if (semester) where.semesterIdeal = Number(semester);
        if (kategori) where.kategori = String(kategori);
        if (search) {
            where.OR = [
                { kodeMk: { contains: String(search), mode: 'insensitive' } },
                { namaMk: { contains: String(search), mode: 'insensitive' } },
                { deskripsi: { contains: String(search), mode: 'insensitive' } },
            ];
        }

        const courses = await prisma.course.findMany({
            where,
            include: {
                prerequisites: {
                    select: { id: true, kodeMk: true, namaMk: true },
                },
            },
            orderBy: [{ semesterIdeal: 'asc' }, { kodeMk: 'asc' }],
        });

        return res.json({
            success: true,
            total: courses.length,
            courses: courses.map(formatCourse),
        });
    } catch (err) {
        return next(err);
    }
}

export async function getCourseById(req, res, next) {
    try {
        const id = Number(req.params.id);
        if (Number.isNaN(id)) {
            return res.status(400).json({ success: false, error: 'ID mata kuliah tidak valid' });
        }

        const course = await prisma.course.findUnique({
            where: { id },
            include: {
                prerequisites: {
                    select: { id: true, kodeMk: true, namaMk: true },
                },
                prerequisiteOf: {
                    select: { id: true, kodeMk: true, namaMk: true },
                },
            },
        });

        if (!course) {
            return res.status(404).json({ success: false, error: 'Mata kuliah tidak ditemukan' });
        }

        return res.json({
            success: true,
            course: formatCourse(course),
        });
    } catch (err) {
        return next(err);
    }
}
