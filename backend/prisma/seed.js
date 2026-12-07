import '../src/config/env.js';
import bcrypt from 'bcryptjs';
import prisma, { pool } from '../src/config/prisma.js';
import {
    generateEmbedding,
    buildCourseEmbeddingText,
    buildStudentEmbeddingText,
} from '../src/services/embeddingService.js';

const COURSES_DATA = [
    // Semester 1
    { kodeMk: 'IF101', namaMk: 'Dasar Pemrograman', sks: 4, kategori: 'Wajib', semesterIdeal: 1, deskripsi: 'Pengenalan logika pemrograman, variabel, percabangan, perulangan, dan fungsi.', silabus: 'Algoritma dasar, flowchart, tipe data, kontrol alur, array, rekursi, pengantar Python dan C.', prereqs: [] },
    { kodeMk: 'MAT101', namaMk: 'Kalkulus I', sks: 3, kategori: 'Wajib', semesterIdeal: 1, deskripsi: 'Konsep limit, turunan, dan integral untuk komputasi teknik.', silabus: 'Fungsi real, limit, kontinuitas, diferensiasi, aplikasi turunan, optimasi dasar, integral tak tentu dan tentu.', prereqs: [] },
    { kodeMk: 'IF102', namaMk: 'Sistem Komputer', sks: 3, kategori: 'Wajib', semesterIdeal: 1, deskripsi: 'Arsitektur perangkat keras, representasi data biner, dan organisasi komputer.', silabus: 'Sistem bilangan, gerbang logika, ALU, CPU, memori cache, pipeline instruksi, bahasa assembly dasar.', prereqs: [] },
    { kodeMk: 'TI103', namaMk: 'Matematika Diskrit', sks: 3, kategori: 'Wajib', semesterIdeal: 1, deskripsi: 'Logika proposisional, himpunan, relasi, graf, dan kombinatorika.', silabus: 'Logika matematika, induksi, teori himpunan, relasi & fungsi, teori graf, pohon, kombinatorika.', prereqs: [] },

    // Semester 2
    { kodeMk: 'TI201', namaMk: 'Struktur Data & Algoritma', sks: 4, kategori: 'Wajib', semesterIdeal: 2, deskripsi: 'Implementasi struktur data fundamental dan analisis kompleksitas algoritma.', silabus: 'Linked list, stack, queue, binary tree, BST, AVL, hash table, graph traversal BFS/DFS, sorting, Big-O.', prereqs: ['IF101'] },
    { kodeMk: 'MAT202', namaMk: 'Statistika & Probabilitas', sks: 3, kategori: 'Wajib', semesterIdeal: 2, deskripsi: 'Distribusi probabilitas, inferensi statistik, dan pengujian hipotesis untuk data.', silabus: 'Probabilitas bersyarat, Teorema Bayes, distribusi normal/binomial/Poisson, estimasi parameter, uji-t, regresi linear.', prereqs: ['MAT101'] },
    { kodeMk: 'IF203', namaMk: 'Aljabar Linear Matriks', sks: 3, kategori: 'Wajib', semesterIdeal: 2, deskripsi: 'Vektor, matriks, determinan, nilai eigen, dan transformasi linear untuk komputasi AI.', silabus: 'Operasi matriks, sistem persamaan linear, ruang vektor, ortogonalitas, eigenvalue, eigenvector, SVD.', prereqs: ['MAT101'] },
    { kodeMk: 'TI202', namaMk: 'Pemrograman Berorientasi Objek', sks: 3, kategori: 'Wajib', semesterIdeal: 2, deskripsi: 'Paradigma OOP menggunakan Java/TypeScript untuk pengembangan perangkat lunak modular.', silabus: 'Class, object, encapsulation, inheritance, polymorphism, interface, SOLID principles, design patterns dasar.', prereqs: ['IF101'] },

    // Semester 3
    { kodeMk: 'TI204', namaMk: 'Basis Data Relasional', sks: 4, kategori: 'Wajib', semesterIdeal: 3, deskripsi: 'Perancangan ERD, normalisasi, dan manipulasi data menggunakan SQL.', silabus: 'Model relasional, ERD, normalisasi 1NF-BCNF, DDL/DML SQL, join, indexing, transaksi ACID, PostgreSQL.', prereqs: ['TI201'] },
    { kodeMk: 'TI208', namaMk: 'Kecerdasan Buatan Dasar', sks: 3, kategori: 'Wajib', semesterIdeal: 3, deskripsi: 'Konsep fundamental Artificial Intelligence, pencarian heuristik, dan representasi pengetahuan.', silabus: 'Intelligent agents, state-space search, A*, minimax, constraint satisfaction, fuzzy logic, pengantar machine learning.', prereqs: ['TI201', 'MAT202'] },
    { kodeMk: 'IF206', namaMk: 'Pemrograman Web', sks: 3, kategori: 'Wajib', semesterIdeal: 3, deskripsi: 'Pengembangan aplikasi web modern frontend dan backend REST API.', silabus: 'HTML5, CSS3, JavaScript ES6+, DOM, RESTful API, React/Next.js, Express.js, autentikasi web.', prereqs: ['TI201'] },
    { kodeMk: 'TI205', namaMk: 'Sistem Operasi', sks: 3, kategori: 'Wajib', semesterIdeal: 3, deskripsi: 'Manajemen proses, memori, sistem berkas, dan konkurensi pada OS modern.', silabus: 'Process scheduling, multithreading, deadlock, virtual memory, paging, Linux shell, file system.', prereqs: ['IF102'] },

    // Semester 4
    { kodeMk: 'TI210', namaMk: 'Rekayasa Perangkat Lunak', sks: 3, kategori: 'Wajib', semesterIdeal: 4, deskripsi: 'Metodologi pengembangan software, Agile/Scrum, analisis kebutuhan, dan pengujian.', silabus: 'SDLC, Agile Scrum, UML diagrams, requirement engineering, software architecture, unit & integration testing.', prereqs: ['IF206'] },
    { kodeMk: 'TI212', namaMk: 'Jaringan Komputer', sks: 3, kategori: 'Wajib', semesterIdeal: 4, deskripsi: 'Arsitektur protokol jaringan TCP/IP, routing, switching, dan manajemen jaringan.', silabus: 'Model OSI, TCP/IP, subnetting, routing OSPF/BGP, DNS, HTTP/HTTPS, Wireshark packet analysis.', prereqs: ['IF102'] },
    { kodeMk: 'TI214', namaMk: 'Interaksi Manusia & Komputer', sks: 3, kategori: 'Wajib', semesterIdeal: 4, deskripsi: 'Prinsip desain UI/UX, usability testing, dan prototyping antarmuka digital.', silabus: 'User research, persona, wireframe, Figma prototyping, heuristic evaluation, accessibility WCAG.', prereqs: ['IF206'] },
    { kodeMk: 'TI215', namaMk: 'Keamanan Informasi Dasar', sks: 3, kategori: 'Wajib', semesterIdeal: 4, deskripsi: 'Dasar keamanan siber, triad CIA, ancaman aplikasi, dan manajemen risiko.', silabus: 'CIA triad, OWASP Top 10, autentikasi & otorisasi, firewall, IDS/IPS, dasar keamanan jaringan.', prereqs: ['TI212'] },

    // Semester 5
    { kodeMk: 'TI301', namaMk: 'Machine Learning', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 5, deskripsi: 'Algoritma pembelajaran mesin supervised dan unsupervised untuk prediksi dan klasifikasi data.', silabus: 'Supervised Learning (Linear/Logistic Regression, Decision Tree, Random Forest, SVM), Unsupervised Learning (K-Means, PCA), evaluasi model, Scikit-Learn.', prereqs: ['TI201', 'MAT202'] },
    { kodeMk: 'TI305', namaMk: 'Pemrosesan Bahasa Alami (NLP)', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 5, deskripsi: 'Teknik komputasi untuk memahami, menganalisis, dan menghasilkan teks bahasa manusia.', silabus: 'Tokenization, N-Gram, TF-IDF, Word Embeddings (Word2Vec), RNN/LSTM, Attention Mechanism, Transformer, BERT, RAG & LLM.', prereqs: ['TI208'] },
    { kodeMk: 'TI303', namaMk: 'Analisis & Perancangan Algoritma', sks: 3, kategori: 'Wajib', semesterIdeal: 5, deskripsi: 'Strategi perancangan algoritma tingkat lanjut untuk optimasi dan pemecahan masalah kompleks.', silabus: 'Divide and conquer, greedy algorithms, dynamic programming, backtracking, NP-completeness.', prereqs: ['TI201'] },
    { kodeMk: 'TI304', namaMk: 'Sistem Basis Data Lanjut', sks: 3, kategori: 'Wajib', semesterIdeal: 5, deskripsi: 'Optimasi query, NoSQL, data warehousing, dan basis data terdistribusi.', silabus: 'Query optimization, B-Tree & GIN indexing, partitioning, NoSQL (MongoDB/Redis), data warehouse, vector database.', prereqs: ['TI204'] },
    { kodeMk: 'TI306', namaMk: 'Pengembangan Aplikasi Mobile', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 5, deskripsi: 'Perancangan dan implementasi aplikasi mobile lintas platform Android & iOS.', silabus: 'React Native / Flutter, state management, REST API consumption, local storage, push notifications, deployment.', prereqs: ['IF206', 'TI202'] },
    { kodeMk: 'TI307', namaMk: 'Kriptografi & Keamanan Jaringan', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 5, deskripsi: 'Algoritma enkripsi simetris, asimetris, digital signature, dan protokol keamanan jaringan.', silabus: 'AES, RSA, ECC, hashing SHA-256, PKI, TLS/SSL, VPN, analisis kerentanan jaringan.', prereqs: ['TI212', 'TI215'] },
    { kodeMk: 'TI308', namaMk: 'Data Mining & Business Intelligence', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 5, deskripsi: 'Ekstraksi pola bisnis dari dataset besar dan visualisasi dashboard analitik.', silabus: 'CRISP-DM, data preprocessing, association rules Apriori, clustering, anomaly detection, visualisasi BI.', prereqs: ['TI204', 'MAT202'] },

    // Semester 6
    { kodeMk: 'TI401', namaMk: 'Deep Learning & Computer Vision', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 6, deskripsi: 'Jaringan saraf tiruan mendalam untuk pengolahan citra, deteksi objek, dan generative AI.', silabus: 'MLP, Backpropagation, CNN (ResNet, YOLO), Transfer Learning, GAN, Diffusion Models, PyTorch.', prereqs: ['TI301'] },
    { kodeMk: 'TI402', namaMk: 'Big Data Analytics', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 6, deskripsi: 'Pemrosesan data berskala besar menggunakan arsitektur terdistribusi dan streaming.', silabus: 'Hadoop ecosystem, Apache Spark, Kafka streaming, data lakehouse, scalable analytics pipeline.', prereqs: ['TI304'] },
    { kodeMk: 'TI403', namaMk: 'Cloud Computing & MLOps Pipeline', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 6, deskripsi: 'Infrastruktur cloud, kontainerisasi, CI/CD, dan deployment model Machine Learning di produksi.', silabus: 'AWS/GCP fundamentals, Docker, Kubernetes, CI/CD GitHub Actions, MLflow, model monitoring, MLOps.', prereqs: ['TI205', 'TI212'] },
    { kodeMk: 'TI404', namaMk: 'Ethical Hacking & Digital Forensics', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 6, deskripsi: 'Pengujian penetrasi legal, analisis insiden siber, dan investigasi bukti digital.', silabus: 'Penetration testing methodology, reconnaissance, exploitation, Metasploit, forensik memori & disk.', prereqs: ['TI307'] },
    { kodeMk: 'TI405', namaMk: 'Internet of Things (IoT)', sks: 3, kategori: 'Pilihan Peminatan', semesterIdeal: 6, deskripsi: 'Integrasi sensor mikrokontroler, protokol MQTT, dan analitik data perangkat IoT.', silabus: 'ESP32/Arduino, sensor & aktuator, protokol MQTT/CoAP, edge computing, cloud IoT dashboard.', prereqs: ['TI212'] },
    { kodeMk: 'TI406', namaMk: 'Metodologi Penelitian & Penulisan Ilmiah', sks: 2, kategori: 'Wajib', semesterIdeal: 6, deskripsi: 'Metode riset ilmiah bidang teknologi informasi, studi literatur, dan penulisan proposal skripsi.', silabus: 'Perumusan masalah, literature review IEEE, desain eksperimen, evaluasi metrik, etika publikasi.', prereqs: ['MAT202', 'TI210'] },

    // Semester 7-8
    { kodeMk: 'TI499', namaMk: 'Tugas Akhir / Skripsi', sks: 6, kategori: 'Wajib', semesterIdeal: 8, deskripsi: 'Proyek penelitian mandiri komprehensif sebagai syarat kelulusan Sarjana Teknologi Informasi.', silabus: 'Proposal riset, implementasi sistem/model, pengujian empiris, penulisan laporan skripsi, sidang tugas akhir.', prereqs: ['TI406', 'TI210'] },
];

const EXTRA_STUDENTS = [
    { nama: 'Siti Rahmawati', nim: '2021080113', email: 'siti@student.ac.id', semester: 5, ipk: 3.71, minatKarir: 'Data Analyst & Business Intelligence' },
    { nama: 'Andi Pratama', nim: '2021080114', email: 'andi@student.ac.id', semester: 5, ipk: 3.35, minatKarir: 'Cyber Security & Ethical Hacking' },
    { nama: 'Dewi Lestari', nim: '2021080115', email: 'dewi@student.ac.id', semester: 5, ipk: 3.82, minatKarir: 'Fullstack Web Developer' },
    { nama: 'Rizky Hidayat', nim: '2021080116', email: 'rizky@student.ac.id', semester: 6, ipk: 3.45, minatKarir: 'Cloud Engineer & DevOps' },
    { nama: 'Putri Amanda', nim: '2021080117', email: 'putri@student.ac.id', semester: 4, ipk: 3.60, minatKarir: 'UI/UX Designer & Product Design' },
    { nama: 'Fajar Nugroho', nim: '2021080118', email: 'fajar@student.ac.id', semester: 6, ipk: 3.28, minatKarir: 'Mobile App Developer (Flutter)' },
    { nama: 'Nadia Kusuma', nim: '2021080119', email: 'nadia@student.ac.id', semester: 5, ipk: 3.66, minatKarir: 'NLP & Generative AI Engineer' },
    { nama: 'Bayu Saputra', nim: '2021080120', email: 'bayu@student.ac.id', semester: 3, ipk: 3.15, minatKarir: 'Backend Software Engineer' },
    { nama: 'Rina Marlina', nim: '2021080121', email: 'rina@student.ac.id', semester: 7, ipk: 3.78, minatKarir: 'AI Researcher & Computer Vision' },
    { nama: 'Dimas Setiawan', nim: '2021080122', email: 'dimas@student.ac.id', semester: 4, ipk: 3.40, minatKarir: 'IoT & Embedded Systems Engineer' },
    { nama: 'Ayu Wulandari', nim: '2021080123', email: 'ayu@student.ac.id', semester: 5, ipk: 3.55, minatKarir: 'Data Scientist' },
    { nama: 'Hendra Gunawan', nim: '2021080124', email: 'hendra@student.ac.id', semester: 6, ipk: 3.22, minatKarir: 'Network Security Specialist' },
    { nama: 'Laila Fitriani', nim: '2021080125', email: 'laila@student.ac.id', semester: 3, ipk: 3.68, minatKarir: 'Frontend Web Developer' },
    { nama: 'Reza Mahendra', nim: '2021080126', email: 'reza@student.ac.id', semester: 5, ipk: 3.49, minatKarir: 'MLOps & Data Engineering' },
    { nama: 'Tari Permata', nim: '2021080127', email: 'tari@student.ac.id', semester: 4, ipk: 3.74, minatKarir: 'Software Architect' },
    { nama: 'Ilham Ramadhan', nim: '2021080128', email: 'ilham@student.ac.id', semester: 6, ipk: 3.31, minatKarir: 'Big Data Engineer' },
    { nama: 'Maya Sari', nim: '2021080129', email: 'maya@student.ac.id', semester: 5, ipk: 3.59, minatKarir: 'Artificial Intelligence & Robotics' },
    { nama: 'Yoga Pranata', nim: '2021080130', email: 'yoga@student.ac.id', semester: 3, ipk: 3.25, minatKarir: 'Game & Mobile Developer' },
    { nama: 'Citra Anggraini', nim: '2021080131', email: 'citra@student.ac.id', semester: 7, ipk: 3.85, minatKarir: 'Deep Learning Engineer' },
    { nama: 'Galih Wibowo', nim: '2021080132', email: 'galih@student.ac.id', semester: 5, ipk: 3.42, minatKarir: 'Cloud Solutions Architect' },
    { nama: 'Wulan Dari', nim: '2021080133', email: 'wulan@student.ac.id', semester: 4, ipk: 3.63, minatKarir: 'Business Intelligence Analyst' },
    { nama: 'Taufik Hidayat', nim: '2021080134', email: 'taufik@student.ac.id', semester: 6, ipk: 3.38, minatKarir: 'Cyber Forensics Analyst' },
    { nama: 'Indah Permatasari', nim: '2021080135', email: 'indah@student.ac.id', semester: 5, ipk: 3.70, minatKarir: 'Fullstack & Cloud Developer' },
    { nama: 'Arif Budiman', nim: '2021080136', email: 'arif@student.ac.id', semester: 2, ipk: 3.50, minatKarir: 'Software Engineering' },
];

async function main() {
    console.log('🌱 Memulai seeding database AcademicAI Advisor...');

    const studentPasswordHash = await bcrypt.hash('password123', 10);
    const adminPasswordHash = await bcrypt.hash('admin123', 10);

    // 1. Seed 30 Courses (first pass: upsert course records & embeddings)
    console.log('📚 Menambahkan 30 mata kuliah kurikulum S1 Teknologi Informasi...');
    const courseMap = new Map();

    for (const c of COURSES_DATA) {
        const embText = buildCourseEmbeddingText(c);
        const embedding = await generateEmbedding(embText);

        const course = await prisma.course.upsert({
            where: { kodeMk: c.kodeMk },
            update: {
                namaMk: c.namaMk,
                sks: c.sks,
                kategori: c.kategori,
                semesterIdeal: c.semesterIdeal,
                deskripsi: c.deskripsi,
                silabus: c.silabus,
                embedding,
            },
            create: {
                kodeMk: c.kodeMk,
                namaMk: c.namaMk,
                sks: c.sks,
                kategori: c.kategori,
                semesterIdeal: c.semesterIdeal,
                deskripsi: c.deskripsi,
                silabus: c.silabus,
                embedding,
            },
        });
        courseMap.set(c.kodeMk, course);
    }

    // Second pass: connect course prerequisites
    console.log('🔗 Menghubungkan relasi prasyarat mata kuliah...');
    for (const c of COURSES_DATA) {
        if (c.prereqs.length > 0) {
            const prereqIds = c.prereqs
                .map((code) => courseMap.get(code)?.id)
                .filter(Boolean)
                .map((id) => ({ id }));

            await prisma.course.update({
                where: { kodeMk: c.kodeMk },
                data: {
                    prerequisites: {
                        set: prereqIds,
                    },
                },
            });
        }
    }

    // 2. Seed Admin (Dr. Ani Wijaya)
    console.log('👩‍🏫 Menambahkan akun Admin / Dosen Wali (Dr. Ani Wijaya)...');
    await prisma.student.upsert({
        where: { email: 'ani@dosen.ac.id' },
        update: {
            nama: 'Dr. Ani Wijaya, M.Kom',
            role: 'ADMIN',
            passwordHash: adminPasswordHash,
        },
        create: {
            nama: 'Dr. Ani Wijaya, M.Kom',
            nim: 'DSN19840101',
            email: 'ani@dosen.ac.id',
            jurusan: 'S1 Teknologi Informasi',
            semester: 0,
            ipk: 4.0,
            minatKarir: 'Academic Advisory & AI Education',
            dosenWali: '-',
            passwordHash: adminPasswordHash,
            role: 'ADMIN',
            embedding: [],
        },
    });

    // 3. Seed Primary Student Persona (Budi Santoso) + 24 Dummy Students
    console.log('👨‍🎓 Menambahkan 25 mahasiswa dummy (termasuk Budi Santoso)...');
    const budiData = {
        nama: 'Budi Santoso',
        nim: '2021080112',
        email: 'budi@student.ac.id',
        jurusan: 'S1 Teknologi Informasi',
        semester: 5,
        ipk: 3.52,
        minatKarir: 'Artificial Intelligence & Data Science',
        dosenWali: 'Dr. Ani Wijaya, M.Kom',
        targetSks: 144,
    };

    const budiEmbedding = await generateEmbedding(buildStudentEmbeddingText(budiData));
    const budi = await prisma.student.upsert({
        where: { email: budiData.email },
        update: { ...budiData, passwordHash: studentPasswordHash, role: 'MAHASISWA', embedding: budiEmbedding },
        create: { ...budiData, passwordHash: studentPasswordHash, role: 'MAHASISWA', embedding: budiEmbedding },
    });

    const seededStudents = [budi];
    for (const s of EXTRA_STUDENTS) {
        const emb = await generateEmbedding(buildStudentEmbeddingText(s));
        const student = await prisma.student.upsert({
            where: { email: s.email },
            update: { ...s, passwordHash: studentPasswordHash, role: 'MAHASISWA', embedding: emb },
            create: { ...s, passwordHash: studentPasswordHash, role: 'MAHASISWA', embedding: emb },
        });
        seededStudents.push(student);
    }

    // 4. Seed StudentCourse enrollments for Budi (matching frontend DUMMY_STUDY_PATH)
    console.log('📝 Mengisi riwayat mata kuliah (StudentCourse) untuk Budi Santoso...');
    const budiEnrollments = [
        { kodeMk: 'IF101', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'MAT101', status: 'COMPLETED', grade: 'B+' },
        { kodeMk: 'IF102', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'TI103', status: 'COMPLETED', grade: 'A-' },
        { kodeMk: 'TI201', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'MAT202', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'IF203', status: 'COMPLETED', grade: 'B+' },
        { kodeMk: 'TI202', status: 'COMPLETED', grade: 'A-' },
        { kodeMk: 'TI204', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'TI208', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'IF206', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'TI205', status: 'COMPLETED', grade: 'B+' },
        { kodeMk: 'TI210', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'TI212', status: 'COMPLETED', grade: 'B+' },
        { kodeMk: 'TI214', status: 'COMPLETED', grade: 'A' },
        { kodeMk: 'TI303', status: 'CURRENT', grade: null },
        { kodeMk: 'TI304', status: 'CURRENT', grade: null },
    ];

    for (const e of budiEnrollments) {
        const course = courseMap.get(e.kodeMk);
        if (!course) continue;
        await prisma.studentCourse.upsert({
            where: {
                studentId_courseId: {
                    studentId: budi.id,
                    courseId: course.id,
                },
            },
            update: { status: e.status, grade: e.grade },
            create: {
                studentId: budi.id,
                courseId: course.id,
                status: e.status,
                grade: e.grade,
            },
        });
    }

    // 5. Seed 5 Dummy Consultations (idempotent check)
    const existingConsultCount = await prisma.consultation.count();
    if (existingConsultCount === 0) {
        console.log('💬 Menambahkan 5 data konsultasi dummy...');
        const ti301 = courseMap.get('TI301');
        const ti307 = courseMap.get('TI307');
        const ti403 = courseMap.get('TI403');
        const ti308 = courseMap.get('TI308');

        const dummyConsultations = [
            {
                studentId: budi.id,
                courseId: ti301?.id || null,
                pertanyaan: 'Apakah saya sebaiknya mengambil Machine Learning dan NLP sekaligus di semester 5 ini?',
                aiRecommendation: 'Direkomendasikan mengambil TI301 (Machine Learning) dan TI305 (NLP) karena keduanya menjadi fondasi utama jalur AI & Data Science Anda.',
                aiReasoning: {
                    recommendations: [
                        {
                            courseCode: 'TI301',
                            courseName: 'Machine Learning',
                            credits: 3,
                            semester: 5,
                            confidenceScore: 94,
                            reasons: [
                                'Sangat selaras dengan minat karir Anda di bidang Artificial Intelligence & Data Science.',
                                'Prasyarat Struktur Data & Algoritma (A) dan Statistika & Probabilitas (A) sudah Anda lulusi.',
                            ],
                            careerBenefit: 'Membuka jalur karir sebagai ML Engineer, Data Scientist, dan AI Researcher.',
                            prerequisites: [
                                { code: 'TI201', name: 'Struktur Data & Algoritma', isFulfilled: true },
                                { code: 'MAT202', name: 'Statistika & Probabilitas', isFulfilled: true },
                            ],
                        },
                        {
                            courseCode: 'TI305',
                            courseName: 'Pemrosesan Bahasa Alami (NLP)',
                            credits: 3,
                            semester: 5,
                            confidenceScore: 89,
                            reasons: [
                                'Mendukung fokus AI track Anda untuk riset tugas akhir di bidang LLM & Text Analytics.',
                                'Prasyarat Kecerdasan Buatan Dasar (A) telah tuntas di Semester 3.',
                            ],
                            careerBenefit: 'Kompetensi utama untuk industri LLM, Chatbot Engineer, dan NLP Specialist.',
                            prerequisites: [
                                { code: 'TI208', name: 'Kecerdasan Buatan Dasar', isFulfilled: true },
                            ],
                        },
                    ],
                    general_advice: 'Dengan IPK 3.52, Anda sangat siap mengambil kedua mata kuliah AI ini secara bersamaan.',
                    study_path_impact: 'Mengambil TI301 akan membuka akses ke TI401 (Deep Learning & Computer Vision) di semester 6.',
                },
                confidenceScore: 0.94,
                statusValidasi: 'APPROVED',
                catatanRevisi: 'Pilihan yang sangat tepat untuk persiapan skripsi bidang AI. Silakan diambil.',
                validatedBy: 'Dr. Ani Wijaya, M.Kom',
                responseTimeMs: 1240,
            },
            {
                studentId: budi.id,
                courseId: ti307?.id || null,
                pertanyaan: 'Bagaimana jika saya ingin beralih fokus ke Cyber Security daripada Data Science?',
                aiRecommendation: 'Jika berpindah ke Cyber Security, Anda perlu mengambil TI215 (Keamanan Informasi Dasar) terlebih dahulu sebelum TI307 (Kriptografi & Keamanan Jaringan).',
                aiReasoning: {
                    recommendations: [
                        {
                            courseCode: 'TI215',
                            courseName: 'Keamanan Informasi Dasar',
                            credits: 3,
                            semester: 4,
                            confidenceScore: 82,
                            reasons: [
                                'Menjadi fondasi wajib sebelum mengambil mata kuliah peminatan Cyber Security.',
                                'Prasyarat Jaringan Komputer (B+) sudah Anda lulusi di semester 4.',
                            ],
                            careerBenefit: 'Langkah awal menuju karir Security Analyst dan Penetration Tester.',
                            prerequisites: [
                                { code: 'TI212', name: 'Jaringan Komputer', isFulfilled: true },
                            ],
                        },
                    ],
                    general_advice: 'Peralihan fokus masih memungkinkan, namun perhatikan prasyarat berjenjang di jalur keamanan.',
                    study_path_impact: 'Menambah 6 SKS prasyarat keamanan sebelum bisa mengambil TI404 di semester 6.',
                },
                confidenceScore: 0.82,
                statusValidasi: 'REVISED',
                catatanRevisi: 'Pertimbangkan beban SKS karena rekam jejak Anda jauh lebih kuat di track AI/Statistika (nilai A).',
                validatedBy: 'Dr. Ani Wijaya, M.Kom',
                responseTimeMs: 1480,
            },
            {
                studentId: budi.id,
                courseId: ti403?.id || null,
                pertanyaan: 'Rekomendasi mata kuliah pilihan untuk mendukung karir MLOps Engineer di semester 6',
                aiRecommendation: 'Disarankan mengambil TI403 (Cloud Computing & MLOps Pipeline) serta TI402 (Big Data Analytics) untuk memperkuat skill deployment model.',
                aiReasoning: {
                    recommendations: [
                        {
                            courseCode: 'TI403',
                            courseName: 'Cloud Computing & MLOps Pipeline',
                            credits: 3,
                            semester: 6,
                            confidenceScore: 92,
                            reasons: [
                                'Langsung membahas Docker, Kubernetes, CI/CD, dan MLflow untuk karir MLOps Engineer.',
                                'Seluruh prasyarat Sistem Operasi dan Jaringan Komputer sudah terpenuhi.',
                            ],
                            careerBenefit: 'Membuka peluang karir sebagai MLOps Engineer dan Cloud AI Architect.',
                            prerequisites: [
                                { code: 'TI205', name: 'Sistem Operasi', isFulfilled: true },
                                { code: 'TI212', name: 'Jaringan Komputer', isFulfilled: true },
                            ],
                        },
                    ],
                    general_advice: 'Kombinasi ML dan MLOps sangat dicari di industri teknologi saat ini.',
                    study_path_impact: 'Melengkapi kompetensi produksi model AI sebelum Tugas Akhir.',
                },
                confidenceScore: 0.92,
                statusValidasi: 'PENDING',
                responseTimeMs: 1120,
            },
            {
                studentId: seededStudents[1].id, // Siti Rahmawati
                courseId: ti308?.id || null,
                pertanyaan: 'Mata kuliah apa yang paling cocok untuk memperkuat portofolio Data Analyst saya?',
                aiRecommendation: 'TI308 (Data Mining & Business Intelligence) dan TI304 (Sistem Basis Data Lanjut) sangat ideal untuk jalur Data Analyst.',
                aiReasoning: {
                    recommendations: [
                        {
                            courseCode: 'TI308',
                            courseName: 'Data Mining & Business Intelligence',
                            credits: 3,
                            semester: 5,
                            confidenceScore: 91,
                            reasons: [
                                'Sesuai dengan minat karir Anda di Data Analyst & Business Intelligence.',
                                'Mengajarkan CRISP-DM, clustering, dan visualisasi dashboard analitik.',
                            ],
                            careerBenefit: 'Keterampilan inti untuk posisi Data Analyst dan BI Developer.',
                            prerequisites: [
                                { code: 'TI204', name: 'Basis Data Relasional', isFulfilled: true },
                                { code: 'MAT202', name: 'Statistika & Probabilitas', isFulfilled: true },
                            ],
                        },
                    ],
                    general_advice: 'Fokus pada pengolahan SQL lanjutan dan visualisasi data bisnis.',
                    study_path_impact: 'Mempersiapkan dasar kuat untuk Big Data Analytics di semester 6.',
                },
                confidenceScore: 0.91,
                statusValidasi: 'PENDING',
                responseTimeMs: 1310,
            },
            {
                studentId: seededStudents[2].id, // Andi Pratama
                courseId: ti307?.id || null,
                pertanyaan: 'Saya ingin fokus di bidang Cyber Security dan Penetration Testing, ambil MK apa semester ini?',
                aiRecommendation: 'Ambil TI307 (Kriptografi & Keamanan Jaringan) sebagai batu loncatan menuju Ethical Hacking di semester 6.',
                aiReasoning: {
                    recommendations: [
                        {
                            courseCode: 'TI307',
                            courseName: 'Kriptografi & Keamanan Jaringan',
                            credits: 3,
                            semester: 5,
                            confidenceScore: 90,
                            reasons: [
                                'Sangat sesuai dengan minat Cyber Security & Ethical Hacking.',
                                'Menjadi prasyarat langsung untuk mata kuliah TI404 (Ethical Hacking & Digital Forensics).',
                            ],
                            careerBenefit: 'Pondasi wajib bagi Cyber Security Engineer dan Pentester.',
                            prerequisites: [
                                { code: 'TI212', name: 'Jaringan Komputer', isFulfilled: true },
                                { code: 'TI215', name: 'Keamanan Informasi Dasar', isFulfilled: true },
                            ],
                        },
                    ],
                    general_advice: 'Pastikan pemahaman jaringan dan Linux Anda kuat sebelum masuk ke modul pentesting.',
                    study_path_impact: 'Membuka akses ke TI404 di semester berikutnya.',
                },
                confidenceScore: 0.90,
                statusValidasi: 'APPROVED',
                catatanRevisi: 'Disetujui, lanjutkan di jalur keamanan siber.',
                validatedBy: 'Dr. Ani Wijaya, M.Kom',
                responseTimeMs: 1190,
            },
        ];

        for (const cons of dummyConsultations) {
            await prisma.consultation.create({ data: cons });
        }
    }

    const counts = {
        students: await prisma.student.count(),
        courses: await prisma.course.count(),
        enrollments: await prisma.studentCourse.count(),
        consultations: await prisma.consultation.count(),
    };

    console.log('✅ Seeding selesai! Ringkasan data di academicai_db:', counts);
}

main()
    .catch((err) => {
        console.error('❌ Gagal menjalankan seed:', err);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
        await pool.end();
    });
