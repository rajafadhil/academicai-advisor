export function notFoundHandler(req, res) {
    res.status(404).json({
        success: false,
        error: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
    });
}

export function errorHandler(err, req, res, _next) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);

    if (err.name === 'ZodError') {
        const firstIssue = err.issues?.[0]?.message || 'Input tidak valid';
        return res.status(400).json({
            success: false,
            error: firstIssue,
            details: err.issues,
        });
    }

    if (err.code === 'P2002') {
        return res.status(409).json({
            success: false,
            error: 'Data sudah terdaftar (duplikat unique constraint)',
        });
    }

    if (err.code === 'P2025') {
        return res.status(404).json({
            success: false,
            error: 'Data tidak ditemukan',
        });
    }

    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
        success: false,
        error: statusCode === 500 ? 'Terjadi kesalahan internal pada server' : err.message,
    });
}
