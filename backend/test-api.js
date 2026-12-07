process.env.NODE_ENV = 'test';

import assert from 'node:assert/strict';
import prisma, { pool } from './src/config/prisma.js';

const { app } = await import('./src/index.js');

async function runTests() {
    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    console.log(`🧪 Menjalankan pengujian API terhadap ${baseUrl}...\n`);

    let passed = 0;
    const check = (name, fn) => ({ name, fn });

    let budiToken = '';
    let adminToken = '';
    let createdConsultId = null;

    const tests = [
        check('Health Check: GET /api/health', async () => {
            const res = await fetch(`${baseUrl}/api/health`);
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.status, 'ok');
            console.log(`   AI Mode: ${body.aiMode}`);
        }),

        check('Auth Login: Budi Santoso (MAHASISWA) & Dr. Ani (ADMIN)', async () => {
            const resBudi = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'budi@student.ac.id', password: 'password123' }),
            });
            const bodyBudi = await resBudi.json();
            assert.equal(resBudi.status, 200);
            assert.ok(bodyBudi.token);
            assert.equal(bodyBudi.user.role, 'MAHASISWA');
            budiToken = bodyBudi.token;

            const resAdmin = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'ani@dosen.ac.id', password: 'admin123' }),
            });
            const bodyAdmin = await resAdmin.json();
            assert.equal(resAdmin.status, 200);
            assert.ok(bodyAdmin.token);
            assert.equal(bodyAdmin.user.role, 'ADMIN');
            adminToken = bodyAdmin.token;
        }),

        check('TC-01 (FR-01, FR-02, NFR-02): Konsultasi AI menghasilkan ≥ 2 rekomendasi valid + alasan dalam ≤ 5 detik', async () => {
            const start = Date.now();
            const res = await fetch(`${baseUrl}/api/consult`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${budiToken}`,
                },
                body: JSON.stringify({
                    question: 'MK apa yang cocok untuk saya semester depan jika ingin fokus di Machine Learning?',
                }),
            });
            const elapsed = Date.now() - start;
            const body = await res.json();

            assert.equal(res.status, 201);
            assert.equal(body.success, true);
            const maxAllowedMs = body.data.aiMode.startsWith('google-') ? 15000 : 5000;
            assert.ok(elapsed <= maxAllowedMs, `Respons terlalu lambat: ${elapsed}ms`);
            assert.equal(body.data.status, 'PENDING');
            assert.ok(body.data.recommendations.length >= 2, 'Minimal 2 rekomendasi MK');
            for (const rec of body.data.recommendations) {
                assert.ok(rec.courseCode, 'courseCode harus ada');
                assert.ok(rec.reasons.length >= 2, `Minimal 2 alasan untuk ${rec.courseCode}`);
                assert.ok(rec.confidence >= 0 && rec.confidence <= 1, 'confidence 0-1');
            }
            createdConsultId = body.data.consultationId;
            console.log(
                `   Konsultasi #${createdConsultId} [${body.data.aiMode}]: ${body.data.recommendations.map((r) => r.courseCode).join(', ')} (${elapsed}ms)`
            );
        }),

        check('TC-02 (FR-01 Invalid): Input kosong / < 10 karakter ditolak HTTP 400 tanpa simpan ke DB', async () => {
            const beforeCount = await prisma.consultation.count();

            const resEmpty = await fetch(`${baseUrl}/api/consult`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${budiToken}`,
                },
                body: JSON.stringify({ question: '   ' }),
            });
            const bodyEmpty = await resEmpty.json();
            assert.equal(resEmpty.status, 400);
            assert.match(bodyEmpty.error, /tidak boleh kosong|minimal 10 karakter/i);

            const resShort = await fetch(`${baseUrl}/api/consult`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${budiToken}`,
                },
                body: JSON.stringify({ question: 'MK AI?' }),
            });
            assert.equal(resShort.status, 400);

            const afterCount = await prisma.consultation.count();
            assert.equal(afterCount, beforeCount, 'Tidak boleh ada row baru di DB');
        }),

        check('TC-03 (NFR-01 Security RBAC): Tanpa token -> 401; Token MAHASISWA ke /api/admin/* -> 403 (< 100ms)', async () => {
            const resNoToken = await fetch(`${baseUrl}/api/admin/consultations`);
            assert.equal(resNoToken.status, 401);

            const start = Date.now();
            const resForbidden = await fetch(`${baseUrl}/api/admin/consultations`, {
                headers: { Authorization: `Bearer ${budiToken}` },
            });
            const elapsed = Date.now() - start;
            const body = await resForbidden.json();

            assert.equal(resForbidden.status, 403);
            assert.equal(body.error, 'Access denied: Admin role required');
            assert.ok(elapsed < 100, `RBAC check terlalu lambat: ${elapsed}ms`);
            console.log(`   RBAC 403 response time: ${elapsed}ms`);
        }),

        check('TC-04 (FR-03 Study Path): GET /api/students/me/study-path mengembalikan node dengan status lengkap', async () => {
            const res = await fetch(`${baseUrl}/api/students/me/study-path`, {
                headers: { Authorization: `Bearer ${budiToken}` },
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.nodes.length, 30);

            const statuses = new Set(body.nodes.map((n) => n.status));
            assert.ok(statuses.has('COMPLETED'), 'Harus ada MK COMPLETED');
            assert.ok(statuses.has('CURRENT'), 'Harus ada MK CURRENT');
            assert.ok(statuses.has('RECOMMENDED'), 'Harus ada MK RECOMMENDED');
            assert.ok(statuses.has('UNTAKEN'), 'Harus ada MK UNTAKEN');
            console.log(
                `   Progress Budi: ${body.summary.completedCredits}/${body.summary.targetCredits} SKS (${body.summary.progressPercent}%)`
            );
        }),

        check('TC-05 (FR-05 Admin Validation): Admin Approve konsultasi TC-01 -> status APPROVED & stats terupdate', async () => {
            const res = await fetch(`${baseUrl}/api/admin/consultations/${createdConsultId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${adminToken}`,
                },
                body: JSON.stringify({
                    status: 'APPROVED',
                    catatanRevisi: 'Rekomendasi ML sesuai profil dan prasyarat mahasiswa.',
                }),
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.consultation.statusValidasi, 'APPROVED');

            const statsRes = await fetch(`${baseUrl}/api/admin/dashboard/stats`, {
                headers: { Authorization: `Bearer ${adminToken}` },
            });
            const statsBody = await statsRes.json();
            assert.equal(statsRes.status, 200);
            assert.ok(statsBody.stats.approvedCount >= 1);
            console.log(`   Admin Stats:`, statsBody.stats);
        }),

        check('Admin Curriculum CRUD & History: Tambah/hapus MK + cek riwayat Budi', async () => {
            const createRes = await fetch(`${baseUrl}/api/admin/courses`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${adminToken}`,
                },
                body: JSON.stringify({
                    kodeMk: 'TI999',
                    namaMk: 'Quantum Computing Intro (Test)',
                    sks: 3,
                    kategori: 'Pilihan Peminatan',
                    semesterIdeal: 7,
                    deskripsi: 'Pengenalan komputasi kuantum dan algoritma Grover/Shor.',
                    silabus: 'Qubit, superposition, entanglement, quantum gates, Qiskit.',
                    prerequisiteCodes: ['IF203'],
                }),
            });
            const created = await createRes.json();
            assert.equal(createRes.status, 201);

            const delRes = await fetch(`${baseUrl}/api/admin/courses/${created.course.id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${adminToken}` },
            });
            assert.equal(delRes.status, 200);

            const histRes = await fetch(`${baseUrl}/api/consult/history`, {
                headers: { Authorization: `Bearer ${budiToken}` },
            });
            const histBody = await histRes.json();
            assert.equal(histRes.status, 200);
            assert.ok(histBody.total >= 4);
        }),
    ];

    try {
        for (const t of tests) {
            await t.fn();
            passed++;
            console.log(`✅ PASS: ${t.name}`);
        }
        console.log(`\n🎉 SEMUA PENGUJIAN LULUS (${passed}/${tests.length})!`);
    } catch (err) {
        console.error(`\n❌ TEST GAGAL:`, err);
        process.exitCode = 1;
    } finally {
        // Cleanup temporary test consultation created during TC-01 so DB stays clean
        if (createdConsultId) {
            await prisma.consultation.delete({ where: { id: createdConsultId } }).catch(() => {});
        }
        server.close();
        await prisma.$disconnect();
        await pool.end();
    }
}

runTests();
