import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { signToken } from '../middlewares/authMiddleware.js';
import { generateEmbedding, buildStudentEmbeddingText } from '../services/embeddingService.js';

const registerSchema = z.object({
    nama: z.string().min(2, 'Nama minimal 2 karakter'),
    nim: z.string().min(5, 'NIM minimal 5 karakter'),
    email: z.string().email('Format email tidak valid'),
    password: z.string().min(6, 'Password minimal 6 karakter'),
    semester: z.coerce.number().int().min(1).max(14).default(1),
    ipk: z.coerce.number().min(0).max(4).default(0),
    minatKarir: z.string().default(''),
});

const loginSchema = z.object({
    email: z.string().min(1, 'Email atau NIM wajib diisi'),
    password: z.string().min(1, 'Password wajib diisi'),
});

function sanitizeUser(user) {
    const { passwordHash, embedding, ...safe } = user;
    return safe;
}

export async function register(req, res, next) {
    try {
        const data = registerSchema.parse(req.body);
        const passwordHash = await bcrypt.hash(data.password, 10);
        const embedding = await generateEmbedding(buildStudentEmbeddingText(data));

        const student = await prisma.student.create({
            data: {
                nama: data.nama,
                nim: data.nim,
                email: data.email.toLowerCase(),
                semester: data.semester,
                ipk: data.ipk,
                minatKarir: data.minatKarir,
                passwordHash,
                role: 'MAHASISWA',
                embedding,
            },
        });

        const token = signToken(student);
        return res.status(201).json({
            success: true,
            token,
            user: sanitizeUser(student),
        });
    } catch (err) {
        return next(err);
    }
}

export async function login(req, res, next) {
    try {
        const { email, password } = loginSchema.parse(req.body);
        const identifier = email.trim();

        const user = await prisma.student.findFirst({
            where: {
                OR: [
                    { email: identifier.toLowerCase() },
                    { nim: identifier },
                ],
            },
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                error: 'Email/NIM atau password salah',
            });
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
            return res.status(401).json({
                success: false,
                error: 'Email/NIM atau password salah',
            });
        }

        const token = signToken(user);
        return res.json({
            success: true,
            token,
            user: sanitizeUser(user),
        });
    } catch (err) {
        return next(err);
    }
}

export async function me(req, res, next) {
    try {
        const user = await prisma.student.findUnique({
            where: { id: req.user.id },
        });
        if (!user) {
            return res.status(404).json({ success: false, error: 'User tidak ditemukan' });
        }
        return res.json({
            success: true,
            user: sanitizeUser(user),
        });
    } catch (err) {
        return next(err);
    }
}
