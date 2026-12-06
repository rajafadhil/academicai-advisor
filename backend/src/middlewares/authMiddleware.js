import '../config/env.js';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'academicai-advisor-local-jwt-secret-2026';

export function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            nim: user.nim,
            nama: user.nama,
            role: user.role,
        },
        JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
}

/**
 * Verify JWT token from Authorization: Bearer <token> header.
 * Returns HTTP 401 if token is missing or invalid (NFR-01).
 */
export function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required: Token tidak ditemukan',
        });
    }

    const token = authHeader.slice(7).trim();
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        return next();
    } catch (err) {
        return res.status(401).json({
            success: false,
            error: 'Token tidak valid atau sudah kedaluwarsa',
        });
    }
}

/**
 * Role-Based Access Control middleware (NFR-01 / TC-03).
 * Returns HTTP 403 if authenticated user does not have an allowed role.
 */
export function verifyRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: 'Authentication required',
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            const message = allowedRoles.includes('ADMIN')
                ? 'Access denied: Admin role required'
                : 'Access denied: Insufficient role permissions';
            return res.status(403).json({
                success: false,
                error: message,
            });
        }

        return next();
    };
}
