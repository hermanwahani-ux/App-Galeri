import { LearningApp } from '../types';

export const PRELOADED_APPS: LearningApp[] = [
  {
    id: 'pre-raport-calc',
    title: 'Kalkulator Nilai Raport Kurikulum Merdeka',
    description: 'Aplikasi pembantu guru untuk menghitung rata-rata nilai penilaian harian (formatif & sumatif), bobot nilai, dan otomatis memberikan rekomendasi deskripsi capaian kompetensi.',
    category: 'Raport',
    type: 'code',
    icon: 'Calculator',
    color: 'emerald',
    createdAt: '2026-05-30T00:00:00.000Z',
    isFavorite: true,
    content: `<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kalkulator Raport</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            margin: 0;
            padding: 24px;
            background-color: #f8fafc;
            color: #1e293b;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
            padding: 24px;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #f1f5f9;
            padding-bottom: 16px;
            margin-bottom: 24px;
        }
        .header h1 {
            font-size: 24px;
            color: #0f172a;
            margin: 0 0 8px 0;
        }
        .header p {
            font-size: 14px;
            color: #64748b;
            margin: 0;
        }
        .row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            margin-bottom: 16px;
        }
        .form-group {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }
        label {
            font-size: 14px;
            font-weight: 600;
            color: #334155;
        }
        input, select {
            padding: 10px;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            font-size: 14px;
            background-color: #ffffff;
            transition: border-color 0.15s ease;
        }
        input:focus, select:focus {
            outline: none;
            border-color: #10b981;
            box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15);
        }
        .table-container {
            margin-top: 24px;
            overflow-x: auto;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        th {
            background-color: #f1f5f9;
            color: #475569;
            text-align: left;
            padding: 12px;
            font-size: 13px;
            font-weight: 700;
        }
        td {
            padding: 12px;
            border-bottom: 1px solid #f1f5f9;
        }
        .btn {
            background-color: #10b981;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
            width: 100%;
            font-size: 15px;
            transition: background-color 0.15s ease;
        }
        .btn:hover {
            background-color: #059669;
        }
        .result-box {
            margin-top: 24px;
            background-color: #f0fdf4;
            border: 1px solid #bbf7d0;
            border-radius: 12px;
            padding: 20px;
            display: none;
        }
        .result-box h2 {
            font-size: 18px;
            color: #166534;
            margin-top: 0;
            margin-bottom: 12px;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .grade-badge {
            display: inline-block;
            background-color: #15803d;
            color: white;
            font-size: 28px;
            font-weight: 800;
            padding: 10px 20px;
            border-radius: 10px;
            margin-right: 16px;
        }
        .flex-center {
            display: flex;
            align-items: center;
            margin-bottom: 16px;
        }
        .desc-title {
            font-weight: bold;
            color: #166534;
            margin-bottom: 4px;
        }
        .desc-text {
            color: #14532d;
            font-size: 14px;
            line-height: 1.5;
        }
        .tag-info {
            background-color: #e2e8f0;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: bold;
            color: #475569;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Kalkulator Raport SD/SMP/SMA</h1>
            <p>Sistem Pengolahan Nilai Formatif & Sumatif Kurikulum Merdeka</p>
        </div>

        <div class="row">
            <div class="form-group">
                <label for="studentName">Nama Siswa</label>
                <input type="text" id="studentName" placeholder="Masukkan nama siswa" value="Budi Santoso">
            </div>
            <div class="form-group">
                <label for="subject">Mata Pelajaran</label>
                <select id="subject">
                    <option value="Informatika">Informatika</option>
                    <option value="Matematika">Matematika</option>
                    <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                    <option value="Ilmu Pengetahuan Alam (IPA)">IPA</option>
                    <option value="Pendidikan Pancasila">Pendidikan Pancasila</option>
                </select>
            </div>
        </div>

        <h3>Input Nilai Formatif (Tugas, Proyek, Diskusi)</h3>
        <div class="row">
            <div class="form-group">
                <label for="f1">Formatif 1 (Pengetahuan)</label>
                <input type="number" id="f1" min="0" max="100" value="85">
            </div>
            <div class="form-group">
                <label for="f2">Formatif 2 (Proyek/Keterampilan)</label>
                <input type="number" id="f2" min="0" max="100" value="90">
            </div>
        </div>

        <h3>Input Nilai Sumatif (Asesmen Tengah & Akhir)</h3>
        <div class="row">
            <div class="form-group">
                <label for="sts">Sumatif Tengah Semester (STS)</label>
                <input type="number" id="sts" min="0" max="100" value="78">
            </div>
            <div class="form-group">
                <label for="sas">Sumatif Akhir Semester (SAS)</label>
                <input type="number" id="sas" min="0" max="100" value="82">
            </div>
        </div>

        <div class="row">
            <div class="form-group" style="grid-column: span 2">
                <label>Bobot Penilaian</label>
                <div style="font-size: 12px; color: #64748b; margin-top: 4px; display: flex; gap: 12px;">
                    <span>Formatif: 50%</span> <span>STS: 25%</span> <span>SAS: 25%</span>
                </div>
            </div>
        </div>

        <button class="btn" onclick="hitungNilai()">Hitung & Generate Deskripsi Raport</button>

        <div class="result-box" id="resultBox">
            <h2>Hasil Pengolahan Nilai Raport</h2>
            <div class="flex-center">
                <div class="grade-badge" id="rFinalScore">85</div>
                <div>
                    <div style="font-weight: 700; font-size: 16px; color: #1e293b;" id="rName">Budi Santoso</div>
                    <div style="color: #64748b; font-size: 14px;"><span id="rSubject">Informatika</span> - Predikat: <strong id="rPredikat" style="color:#15803d">SANGAT BAIK</strong></div>
                </div>
            </div>

            <div style="border-top: 1px solid #bbf7d0; padding-top: 16px;">
                <div class="desc-title">Deskripsi Capaian Kompetensi (Otomatis):</div>
                <div class="desc-text" id="rDescription">
                    Menunjukkan penguasaan materi yang sangat baik dalam menganalisis data, merancang algoritma pemrograman sederhana, serta menyusun laporan proyek dengan sangat sistematis.
                </div>
            </div>
        </div>
    </div>

    <script>
        function hitungNilai() {
            const nama = document.getElementById('studentName').value || 'Siswa';
            const mapel = document.getElementById('subject').value;
            const f1 = parseFloat(document.getElementById('f1').value) || 0;
            const f2 = parseFloat(document.getElementById('f2').value) || 0;
            const sts = parseFloat(document.getElementById('sts').value) || 0;
            const sas = parseFloat(document.getElementById('sas').value) || 0;

            const rerataFormatif = (f1 + f2) / 2;
            const nilaiAkhir = Math.round((rerataFormatif * 0.50) + (sts * 0.25) + (sas * 0.25));

            let predikat = 'Cukup';
            let predikatColor = '#854d0e';
            let desc = '';

            if (nilaiAkhir >= 90) {
                predikat = 'Sangat Baik (A)';
                predikatColor = '#15803d';
                desc = 'Menunjukkan penguasaan hasil pembelajaran yang luar biasa dalam seluruh lingkup kompetensi mata pelajaran ' + mapel + '. Siswa ini mandiri dan kreatif dalam menuntaskan tantangan pembelajaran.';
            } else if (nilaiAkhir >= 80) {
                predikat = 'Baik (B)';
                predikatColor = '#166534';
                desc = 'Menunjukkan penguasaan yang mapan dan optimal dalam lingkup kompetensi ' + mapel + '. Perlu mempertahankan konsistensi belajar pada materi sumatif kedepannya.';
            } else if (nilaiAkhir >= 70) {
                predikat = 'Cukup (C)';
                predikatColor = '#a16207';
                desc = 'Menunjukkan penguasaan kompetensi dasar yang cukup dalam mapel ' + mapel + '. Masih memerlukan sedikit bimbingan intensif dan latihan reguler untuk memaksimalkan capaian.';
            } else {
                predikat = 'Perlu Pendampingan (D)';
                predikatColor = '#b91c1c';
                desc = 'Belum memenuhi kriteria ketercapaian minimum pada mata pelajaran ' + mapel + '. Sangat disarankan untuk segera melakukan pendampingan belajar mendalam dan program remedial komprehensif.';
            }

            document.getElementById('rName').textContent = nama;
            document.getElementById('rSubject').textContent = mapel;
            document.getElementById('rFinalScore').textContent = nilaiAkhir;
            document.getElementById('rPredikat').textContent = predikat;
            document.getElementById('rPredikat').style.color = predikatColor;
            document.getElementById('rDescription').textContent = desc;

            const resBox = document.getElementById('resultBox');
            resBox.style.display = 'block';
            resBox.scrollIntoView({ behavior: 'smooth' });
        }
    </script>
</body>
</html>`
  },
  {
    id: 'pre-soal-quiz',
    title: 'Kuis Interaktif Sains (Sistem Tata Surya & Jagat Raya)',
    description: 'Aplikasi latihan soal interaktif dengan bank soal materi astronomi dasar. Fitur feedback instan, pencatat skor rel-time, visualisasi planet menarik, serta ringkasan evaluasi akhir.',
    category: 'Soal',
    type: 'code',
    icon: 'Brain',
    color: 'indigo',
    createdAt: '2026-05-30T00:01:00.000Z',
    isFavorite: false,
    content: `<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kuis Sains Tata Surya</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
            margin: 0;
            padding: 20px;
            background-color: #0f172a;
            color: #f8fafc;
        }
        .container {
            max-width: 650px;
            margin: 20px auto;
            background: #1e293b;
            border-radius: 16px;
            box-shadow: 0 10px 15px -3px rgba(0,0,0,0.3);
            padding: 24px;
            border: 1px solid #334155;
        }
        .quiz-header {
            text-align: center;
            border-bottom: 1px solid #334155;
            padding-bottom: 16px;
            margin-bottom: 24px;
        }
        h1 {
            font-size: 22px;
            color: #38bdf8;
            margin: 0 0 8px 0;
        }
        .progress-bar {
            height: 6px;
            background-color: #334155;
            border-radius: 3px;
            overflow: hidden;
            margin-bottom: 16px;
        }
        .progress-inner {
            height: 100%;
            background-color: #38bdf8;
            width: 25%;
            transition: width 0.3s ease;
        }
        .score-box {
            display: flex;
            justify-content: space-between;
            font-size: 14px;
            color: #94a3b8;
            margin-bottom: 12px;
        }
        .question {
            font-size: 18px;
            line-height: 1.5;
            margin-bottom: 20px;
            font-weight: 600;
        }
        .options {
            display: grid;
            gap: 12px;
        }
        .option-btn {
            background-color: #334155;
            color: #f1f5f9;
            border: 1px solid #475569;
            border-radius: 8px;
            padding: 14px;
            text-align: left;
            font-size: 15px;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .option-btn:hover {
            background-color: #475569;
            border-color: #38bdf8;
        }
        .option-btn.correct {
            background-color: #064e3b;
            border-color: #059669;
            color: #a7f3d0;
        }
        .option-btn.wrong {
            background-color: #7f1d1d;
            border-color: #dc2626;
            color: #fecaca;
        }
        .feedback {
            margin-top: 16px;
            padding: 12px;
            border-radius: 8px;
            font-size: 14px;
            display: none;
        }
        .feedback.success {
            background-color: rgba(16, 185, 129, 0.1);
            border: 1px dashed #10b981;
            color: #34d399;
        }
        .feedback.danger {
            background-color: rgba(239, 68, 68, 0.1);
            border: 1px dashed #ef4444;
            color: #f87171;
        }
        .next-btn {
            background-color: #38bdf8;
            color: #0f172a;
            border: none;
            border-radius: 8px;
            padding: 12px 24px;
            font-weight: bold;
            font-size: 15px;
            cursor: pointer;
            display: block;
            margin: 20px auto 0 auto;
            transition: background-color 0.15s ease;
        }
        .next-btn:hover {
            background-color: #7dd3fc;
        }
        .score-summary {
            text-align: center;
            display: none;
        }
        .score-summary h2 {
            font-size: 24px;
            color: #fbbf24;
            margin-bottom: 8px;
        }
        .score-number {
            font-size: 48px;
            font-weight: 800;
            color: #38bdf8;
            margin: 16px 0;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="quiz-header">
            <h1>Astronomi Kuis Tata Surya</h1>
            <p style="color: #94a3b8; margin:0; font-size:13px;">Uji pemahaman materi sains jagat raya Anda</p>
        </div>

        <div id="quiz-screen">
            <div class="score-box">
                <span id="question-index">Pertanyaan 1 dari 4</span>
                <span id="score-counter">Skor: 0</span>
            </div>
            <div class="progress-bar">
                <div class="progress-inner" id="progress"></div>
            </div>

            <div class="question" id="question-text">Loading...</div>
            <div class="options" id="options-container"></div>
            <div class="feedback" id="feedback-box"></div>
            <button class="next-btn" id="next-btn" onclick="nextQuestion()" style="display: none;">Asesmen Berikutnya</button>
        </div>

        <div class="score-summary" id="summary-screen">
            <h2>Selamat! Anda Selesai</h2>
            <p>Anda telah menyelesaikan seluruh modul kuis sains ini.</p>
            <div class="score-number" id="final-score">100</div>
            <p id="evaluation-text">Sangat mengagumkan! Pemahaman planet dan tata surya Anda profesional!</p>
            <button class="next-btn" onclick="restartQuiz()">Ulangi Kuis</button>
        </div>
    </div>

    <script>
        const quizData = [
            {
                question: "Apakah nama planet terkecil di luar orbit bumi yang sekaligus dijuluki sebagai 'Planet Merah'?",
                options: ["Venus", "Merkurius", "Mars", "Jupiter"],
                correct: 2,
                explanation: "Ya! Mars dijuluki sebagai 'Planet Merah' karena tingginya kandungan oksida besi di permukaannya."
            },
            {
                question: "Planet manakah di tata surya kita yang memiliki cincin es raksasa paling padat dan menonjol?",
                options: ["Saturnus", "Uranus", "Neptunus", "Jupiter"],
                correct: 0,
                explanation: "Tepat sekali! Saturnus terkenal dengan cincinnya yang tersusun atas bongkahan es dan debu kosmik."
            },
            {
                question: "Satu-satunya benda langit buatan luar angkasa yang menjadi satelit alami Bumi kita adalah...",
                options: ["Hubble Telescope", "ISS", "Bulan", "Komet Halley"],
                correct: 2,
                explanation: "Bulan adalah satu-satunya satelit alami milik planet Bumi."
            },
            {
                question: "Gaya yang membuat planet-planet terus mengorbit mengelilingi Matahari dengan seimbang disebut...",
                options: ["Gaya Magnetik", "Gaya Sentrifugal", "Arus Konveksi", "Gaya Gravitasi"],
                correct: 3,
                explanation: "Betul! Gaya gravitasi Matahari yang sangat kuat menarik dan menyeimbangkan gerakan orbit semua planet."
            }
        ];

        let currentQuestionIndex = 0;
        let score = 0;
        let hasAnswered = false;

        function handleAnswer(index) {
            if (hasAnswered) return;
            hasAnswered = true;

            const current = quizData[currentQuestionIndex];
            const buttons = document.querySelectorAll('.option-btn');
            const feedbackBox = document.getElementById('feedback-box');

            if (index === current.correct) {
                buttons[index].classList.add('correct');
                score += 25;
                feedbackBox.className = 'feedback success';
                feedbackBox.textContent = 'Benar! ' + current.explanation;
            } else {
                buttons[index].classList.add('wrong');
                buttons[current.correct].classList.add('correct');
                feedbackBox.className = 'feedback danger';
                feedbackBox.textContent = 'Salah! ' + current.explanation;
            }

            document.getElementById('score-counter').textContent = 'Skor: ' + score;
            feedbackBox.style.display = 'block';
            document.getElementById('next-btn').style.display = 'block';
        }

        function loadQuestion() {
            hasAnswered = false;
            const current = quizData[currentQuestionIndex];
            document.getElementById('question-index').textContent = \`Pertanyaan \${currentQuestionIndex + 1} dari \${quizData.length}\`;
            document.getElementById('progress').style.width = \`\${((currentQuestionIndex + 1) / quizData.length) * 100}%\`;
            document.getElementById('question-text').textContent = current.question;
            document.getElementById('feedback-box').style.display = 'none';
            document.getElementById('next-btn').style.display = 'none';

            const container = document.getElementById('options-container');
            container.innerHTML = '';
            
            current.options.forEach((opt, idx) => {
                const button = document.createElement('button');
                button.className = 'option-btn';
                button.textContent = opt;
                button.onclick = () => handleAnswer(idx);
                container.appendChild(button);
            });
        }

        function nextQuestion() {
            currentQuestionIndex++;
            if (currentQuestionIndex < quizData.length) {
                loadQuestion();
            } else {
                showSummary();
            }
        }

        function showSummary() {
            document.getElementById('quiz-screen').style.display = 'none';
            document.getElementById('summary-screen').style.display = 'block';
            document.getElementById('final-score').textContent = score;

            let evalText = '';
            if (score >= 90) {
                evalText = 'Sempurna! Anda memiliki pengetahuan sains astronomi yang sangat mendalam dan luar biasa!';
            } else if (score >= 70) {
                evalText = 'Hebat! Anda menguasai dasarnya dengan sangat baik. Teruslah membaca dan belajar!';
            } else {
                evalText = 'Jangan berkecil hati! Silakan ulas kembali materi tata surya dan ulangi kuis ini kapan saja.';
            }
            document.getElementById('evaluation-text').textContent = evalText;
        }

        function restartQuiz() {
            currentQuestionIndex = 0;
            score = 0;
            document.getElementById('score-counter').textContent = 'Skor: 0';
            document.getElementById('quiz-screen').style.display = 'block';
            document.getElementById('summary-screen').style.display = 'none';
            loadQuestion();
        }

        // Jalankan kuis pertama kali
        loadQuestion();
    </script>
</body>
</html>`
  },
  {
    id: 'pre-modul-geology',
    title: 'E-Modul Interaktif: Struktur Interior Bumi',
    description: 'Buku saku digital interaktif yang membahas lapisan-lapisan pembentuk Bumi. Pembelajaran visual mandiri bebas kuota (offline) dengan navigasi bab, ilustrasi interaktif, dan kuis ringkas.',
    category: 'Modul',
    type: 'code',
    icon: 'BookOpen',
    color: 'amber',
    createdAt: '2026-05-30T00:02:00.000Z',
    isFavorite: true,
    content: `<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>E-Modul Struktur Lapisan Bumi</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0;
            padding: 0;
            background-color: #f8fafc;
            color: #334155;
        }
        .app-bar {
            background-color: #d97706;
            color: white;
            padding: 16px 24px;
            font-size: 18px;
            font-weight: bold;
            display: flex;
            justify-content: space-between;
            align-items: center;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .main-container {
            max-width: 800px;
            margin: 20px auto;
            display: grid;
            grid-template-columns: 220px 1fr;
            gap: 20px;
            padding: 0 16px;
        }
        .sidebar {
            background: white;
            border-radius: 10px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
            padding: 12px;
            height: fit-content;
        }
        .nav-item {
            padding: 10px 14px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 14px;
            margin-bottom: 4px;
            color: #475569;
            transition: all 0.15s ease;
        }
        .nav-item:hover {
            background-color: #f1f5f9;
        }
        .nav-item.active {
            background-color: #fef3c7;
            color: #b45309;
            font-weight: bold;
        }
        .content-card {
            background: white;
            border-radius: 12px;
            box-shadow: 0 1px 4px rgba(0,0,0,0.1);
            padding: 24px;
        }
        h2 {
            margin-top: 0;
            color: #1e293b;
        }
        p {
            line-height: 1.6;
            font-size: 15px;
        }
        .earth-layer {
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 16px;
            margin-bottom: 12px;
            cursor: pointer;
            transition: transform 0.2s, background-color 0.2s;
        }
        .earth-layer:hover {
            transform: translateX(4px);
            background-color: #fffbeb;
        }
        .layer-title {
            font-weight: bold;
            font-size: 16px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .badge {
            font-size: 12px;
            padding: 2px 8px;
            border-radius: 12px;
            color: white;
        }
        .crust { background-color: #854d0e; }
        .mantle { background-color: #dc2626; }
        .core { background-color: #eab308; }
        .details {
            margin-top: 10px;
            font-size: 14px;
            line-height: 1.5;
            color: #475569;
            display: none;
        }
        @media(max-width: 600px) {
            .main-container {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>
    <div class="app-bar">
        <span>E-Modul Dinamika Bumi</span>
        <span style="font-size: 12px; opacity: 0.8;">Modul VII IPS Geografi</span>
    </div>

    <div class="main-container">
        <div class="sidebar">
            <h4 style="margin: 0 0 12px 6px;">Bab Pembelajaran</h4>
            <div class="nav-item active" onclick="showTab('pengantar', this)">💡 Pengantar</div>
            <div class="nav-item" onclick="showTab('lapisan', this)">🌎 Lapisan Interior</div>
            <div class="nav-item" onclick="showTab('tektonik', this)">🧱 Lempeng Tektonik</div>
        </div>

        <div class="content-card">
            <div id="pengantar-content">
                <h2>Pengantar Ilmu Kebumian</h2>
                <p>Pernahkah kalian membayangkan apa saja struktur penyusun yang ada jauh di bawah kaki kita? Bumi kita bukanlah sebuah bola padat homogen yang membosankan. Bumi tersusun atas lapisan konsentris konsentris dengan karakteristik fisis yang sangat berbeda satu sama lain.</p>
                <p>Layaknya buah persik atau apel, lapisan pembentuk terluar Bumi sangatlah tipis, sedangkan bagian intinya menampung suhu yang luar biasa panas menyamai permukaan Matahari!</p>
                <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px; font-size: 14px; margin-top:20px;">
                    <strong>Petunjuk Belajar:</strong> Klik menu <strong>Lapisan Interior</strong> di sebelah kiri untuk berinteraksi langsung dengan spesifikasi tiap bagian struktur interior Bumi secara interaktif.
                </div>
            </div>

            <div id="lapisan-content" style="display: none;">
                <h2>Klik Struktur Lapisan Interior Bumi</h2>
                <p>Klik salah satu lapisan penyusun Bumi di bawah ini untuk melihat ketebalan, komposisi unsur kimia, dan deskripsi detailnya:</p>
                
                <div class="earth-layer" onclick="toggleLayer('crust-details')">
                    <div class="layer-title">
                        <span>1. Kerak Bumi (Crust)</span>
                        <span class="badge crust">Kedalaman < 70 KM</span>
                    </div>
                    <div class="details" id="crust-details">
                        Lapisan terluar padat yang tipis tempat kehidupan bersandar. Dibagi menjadi dua tipe utama yaitu: <strong>Kerak Samudra</strong> (didominasi batuan basal padat) dan <strong>Kerak Benua</strong> (didominasi batuan granit ringan). Sangat kaya akan Silikon (Si) dan Alumunium (Al).
                    </div>
                </div>

                <div class="earth-layer" onclick="toggleLayer('mantle-details')">
                    <div class="layer-title">
                        <span>2. Mantel Bumi (Mantle)</span>
                        <span class="badge mantle">Ketebalan ~2.900 KM</span>
                    </div>
                    <div class="details" id="mantle-details">
                        Menyusun hampir 84% dari total volume planet Bumi. Terdiri dari batuan silikat setengah leleh semisolid yang super elastis. Di sinilah terjadi <strong>arus konveksi magma</strong> raksasa yang mendorong pergeseran benua di atasnya.
                    </div>
                </div>

                <div class="earth-layer" onclick="toggleLayer('core-details')">
                    <div class="layer-title">
                        <span>3. Inti Bumi (Core)</span>
                        <span class="badge core">Suhu ~6.000° C</span>
                    </div>
                    <div class="details" id="core-details">
                        Terbagi atas <strong>Inti Luar</strong> yang berwujud cair (menghasilkan medan magnet bumi pelindung radiasi kosmik) dan <strong>Inti Dalam</strong> yang berwujud padat murni karena tekanan gravitasi gravitasi yang sangat ekstrem. Berkomposisi utama Nikel dan Besi (NiFe).
                    </div>
                </div>
            </div>

            <div id="tektonik-content" style="display: none;">
                <h2>Lempeng Tektonik & Gempa</h2>
                <p>Karena bumi kita dilapisi oleh kerak padat tipis yang bermigrasi konstan di atas mantel yang cair, kerak bumi pecah menjadi beberapa puzzle raksasa yang disebut <strong>Lempeng Tektonik</strong>.</p>
                <p>Setiap kali lempeng-lempeng puzzle ini bergerak saling menjauh (divergen), bertabrakan (konvergen), atau bergeser menyamping (transform), tumpukan energi magnetik dilepaskan memicu peristiwa dahsyat: <strong>Gempa Bumi dan Erupsi Gunung Api</strong>.</p>
                <p style="font-weight: bold; color: #b45309;">Indonesia adalah salah satu wilayah dengan aktivitas seismik teraktif karena terletak tepat di garis lingkar tektonik "Ring of Fire".</p>
            </div>
        </div>
    </div>

    <script>
        function showTab(tabId, element) {
            // Hide all contents
            document.getElementById('pengantar-content').style.display = 'none';
            document.getElementById('lapisan-content').style.display = 'none';
            document.getElementById('tektonik-content').style.display = 'none';
            
            // Show target content
            document.getElementById(tabId + '-content').style.display = 'block';

            // Reset active menu state
            const items = document.querySelectorAll('.nav-item');
            items.forEach(it => it.classList.remove('active'));
            element.classList.add('active');
        }

        function toggleLayer(detailsId) {
            const el = document.getElementById(detailsId);
            const isVisible = el.style.display === 'block';
            
            // Close all details
            document.querySelectorAll('.details').forEach(d => d.style.display = 'none');
            
            // Toggle clicked
            el.style.display = isVisible ? 'none' : 'block';
        }
    </script>
</body>
</html>`
  },
  {
    id: 'pre-media-fractions',
    title: 'Visualisasi Simulasi Pecahan Matematika',
    description: 'Media pembelajaran matematika visual interaktif menggunakan grafik pie chart dinamis dan balok pecahan. Siswa dapat menaik-turunkan pembilang dan penyebut dengan kontrol slider interaktif.',
    category: 'Media',
    type: 'code',
    icon: 'Component',
    color: 'teal',
    createdAt: '2026-05-30T00:03:00.000Z',
    isFavorite: false,
    content: `<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Visualisasi Simulasi Pecahan</title>
    <style>
        body {
            font-family: system-ui, -apple-system, sans-serif;
            background-color: #f0fdfa;
            color: #115e59;
            margin: 0;
            padding: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            box-sizing: border-box;
        }
        .fraction-card {
            background-color: white;
            border-radius: 16px;
            box-shadow: 0 4px 12px rgba(13, 148, 136, 0.15);
            padding: 24px;
            width: 100%;
            max-width: 580px;
            text-align: center;
            border: 1px solid #ccfbf1;
        }
        h1 {
            font-size: 22px;
            color: #0d9488;
            margin-top: 0;
            margin-bottom: 24px;
        }
        .row-dashboard {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 24px;
            align-items: center;
        }
        .controls {
            display: flex;
            flex-direction: column;
            gap: 20px;
            background: #f0fdfa;
            padding: 16px;
            border-radius: 12px;
        }
        .control-group {
            display: flex;
            flex-direction: column;
            gap: 6px;
            text-align: left;
        }
        label {
            font-size: 13px;
            font-weight: 700;
            color: #0f766e;
        }
        input[type="range"] {
            width: 100%;
            cursor: pointer;
            accent-color: #0d9488;
        }
        .display-big {
            font-size: 40px;
            font-weight: 800;
            color: #0d9488;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            line-height: 1;
        }
        .fraction-line {
            width: 50px;
            height: 4px;
            background-color: #0d9488;
            margin: 4px 0;
            border-radius: 2px;
        }
        .chart-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
        }
        .pizza-svg {
            transform: rotate(-90deg);
        }
        .meta-text {
            font-size: 12px;
            color: #5b21b6;
            margin-top: 16px;
            background-color: #f3e8ff;
            padding: 4px;
            border-radius: 4px;
            display: inline-block;
        }
    </style>
</head>
<body>
    <div class="fraction-card">
        <h1>Simulasi Visual Pecahan (Fraction Pie)</h1>
        
        <div class="row-dashboard">
            <div class="chart-container">
                <svg width="150" height="150" viewBox="0 0 100 100" class="pizza-svg" id="pie-chart">
                    <!-- Dinamis digenerate oleh JS -->
                </svg>
                <div class="display-big">
                    <span id="label-num">1</span>
                    <div class="fraction-line"></div>
                    <span id="label-den">4</span>
                </div>
            </div>

            <div class="controls">
                <div class="control-group">
                    <label for="num-range">Pembilang (Numerator): <span id="num-val">1</span></label>
                    <input type="range" id="num-range" min="1" max="12" value="1" oninput="updateFraction()">
                </div>
                <div class="control-group">
                    <label for="den-range">Penyebut (Denominator): <span id="den-val">4</span></label>
                    <input type="range" id="den-range" min="1" max="12" value="4" oninput="updateFraction()">
                </div>
                
                <div style="font-size:13px; text-align: left; color:#0f766e; line-height:1.4;">
                    Nilai Desimal: <strong id="decimal-val">0.25</strong><br>
                    Persentase: <strong id="percent-val">25%</strong>
                </div>
            </div>
        </div>

        <p class="meta-text">💡 Gerakkan slider untuk menambah porsi potongan lingkaran secara real-time pembelajaran.</p>
    </div>

    <script>
        function updateFraction() {
            let num = parseInt(document.getElementById('num-range').value);
            let den = parseInt(document.getElementById('den-range').value);

            // Pembilang tidak boleh lebih besar dari penyebut dalam kaitan pecahan murni, 
            // tapi kita beri kelonggaran atau otomatis membatasi jika mau.
            if (num > den) {
                // Untuk visual murni kita sesuaikan saja pembilang tidak membosankan
            }

            document.getElementById('num-val').textContent = num;
            document.getElementById('den-val').textContent = den;
            document.getElementById('label-num').textContent = num;
            document.getElementById('label-den').textContent = den;

            const ratio = num / den;
            document.getElementById('decimal-val').textContent = ratio.toFixed(2);
            document.getElementById('percent-val').textContent = Math.round(ratio * 100) + '%';

            drawPie(num, den);
        }

        function drawPie(num, den) {
            const svg = document.getElementById('pie-chart');
            svg.innerHTML = ''; // bersihkan isi lama
            
            // Lingkaran dasar background abu-abu
            const bgCircle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            bgCircle.setAttribute("cx", "50");
            bgCircle.setAttribute("cy", "50");
            bgCircle.setAttribute("r", "40");
            bgCircle.setAttribute("fill", "#e2e8f0");
            svg.appendChild(bgCircle);

            // Ambil proporsi potongan
            let angleStart = 0;
            const step = 360 / den;

            // Gambar slice demi slice secara interaktif
            for (let i = 0; i < den; i++) {
                const fillSlice = (i < num);
                const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
                
                const startAngleRad = (angleStart * Math.PI) / 180;
                const endAngleRad = ((angleStart + step) * Math.PI) / 180;

                const x1 = 50 + 40 * Math.cos(startAngleRad);
                const y1 = 50 + 40 * Math.sin(startAngleRad);
                const x2 = 50 + 40 * Math.cos(endAngleRad);
                const y2 = 50 + 40 * Math.sin(endAngleRad);

                // Peritungan d path
                const pathData = \`M 50 50 L \${x1} \${y1} A 40 40 0 0 1 \${x2} \${y2} Z\`;
                path.setAttribute("d", pathData);
                path.setAttribute("fill", fillSlice ? "#0d9488" : "transparent");
                path.setAttribute("stroke", "#ffffff");
                path.setAttribute("stroke-width", "1");
                svg.appendChild(path);

                angleStart += step;
            }
        }

        // Draw initially
        updateFraction();
    </script>
</body>
</html>`
  }
];
