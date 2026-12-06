import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env'), override: true });

const client = new Client({
    connectionString: process.env.DATABASE_URL,
});

async function testConnection() {
    console.log('🔌 Mencoba koneksi ke PostgreSQL lokal...');
    try {
        await client.connect();
        console.log('✅ SUKSES! Koneksi ke database PostgreSQL berhasil.');

        const dbRes = await client.query('SELECT current_database() AS db, NOW() AS server_time');
        console.log('🗄️  Database aktif:', dbRes.rows[0].db);
        console.log('⏰ Waktu Server:', dbRes.rows[0].server_time);
    } catch (err) {
        console.error('❌ GAGAL! Error koneksi:', err.message || err.code || err);
        process.exitCode = 1;
    } finally {
        await client.end();
    }
}

testConnection();
