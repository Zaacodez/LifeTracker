<p align="right">
  <a href="README.md">English</a> · <strong>Bahasa Indonesia</strong>
</p>

<p align="center">
  <img src="docs/design/showcase/application-overview.png" alt="LifeTracker — Ringkasan Platform Manajemen Hidup Pribadi Berbasis AI" width="100%" />
</p>

<h1 align="center">LifeTracker</h1>

<p align="center">
  <strong>Satu platform untuk memahami, menata, dan meningkatkan kualitas hidup Anda.</strong><br />
  Aplikasi SaaS manajemen hidup pribadi berbasis AI yang dirancang siap produksi—menyatukan manajemen tugas, keuangan presisi tetap, kebiasaan penuh empati, target jangka panjang, kalender terpadu, dan asisten Google Gemini yang tervalidasi.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15%20App%20Router-0F172A?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-2563EB?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-1D4ED8?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-0284C7?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Supabase-28--Table%20Forced%20RLS-059669?style=flat-square&logo=supabase&logoColor=white" alt="Supabase RLS" />
  <img src="https://img.shields.io/badge/Local%20DB-Zero--Docker%20SQLite-475569?style=flat-square&logo=sqlite&logoColor=white" alt="Local SQLite" />
  <img src="https://img.shields.io/badge/AI-Grounded%20Gemini%20API-2563EB?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini AI" />
  <img src="https://img.shields.io/badge/Tests-Vitest%20%2B%20Playwright-059669?style=flat-square&logo=vitest&logoColor=white" alt="Tests Passing" />
</p>

<p align="center">
  <a href="#tampilan-produk">Tampilan Produk</a> ·
  <a href="#arsitektur--keamanan">Arsitektur &amp; Keamanan</a> ·
  <a href="#modul-inti--ekosistem-terhubung">Modul Inti</a> ·
  <a href="#mulai-cepat">Mulai Cepat</a> ·
  <a href="#verifikasi--pengujian">Pengujian</a> ·
  <a href="#dokumentasi-rekayasa">Dokumentasi</a>
</p>

---

## Mengapa LifeTracker?

Sebagian besar alat produktivitas memisahkan aktivitas sehari-hari ke dalam modul CRUD yang tidak saling terhubung: tugas di satu aplikasi, anggaran di spreadsheet, kebiasaan di widget ponsel, dan target di catatan terpisah. **LifeTracker** menyatukan sembilan modul dalam satu basis data relasional terpadu—menyelesaikan tugas secara otomatis mendorong progres milestone, mencatat transaksi memperbarui saldo dompet serta memicu peringatan anggaran, dan asisten AI menganalisis data akun asli yang terverifikasi, bukan angka rekaan.

---

## Tampilan Produk

### 1. Dasbor Harian & Ringkasan Hidup
Sapaan sesuai zona waktu, progres tugas harian, arus kas bersih bulanan berpresisi tetap (`$3,420.50` dari total dompet `$23,030.00`), konsistensi kebiasaan 30 hari bergulir, widget yang dapat dikustomisasi (`dashboard_layouts`), dan **AI Daily Brief** ter-cache yang memisahkan **Ringkasan Fakta** dari **Saran**.

![Dasbor Utama LifeTracker](docs/design/dashboard/main-dashboard.png)

### 2. Ruang Kerja Produktivitas — Kanban, Proyek & Timer Fokus
Papan Kanban drag-and-drop (`@dnd-kit`) dengan pengurutan fraksional, tampilan Daftar dan Jadwal, subtugas, keterkaitan dengan target, deteksi siklus dependensi, serta satu timer fokus aktif yang tersinkronisasi di bilah atas (`time_entries`).

![Produktivitas & Kanban LifeTracker](docs/design/modules/productivity-tasks.png)

### 3. Keuangan Pribadi — Buku Besar Presisi Tetap, Anggaran & Transfer
Pencatatan multi-dompet berbasis PostgreSQL `NUMERIC(15,2)` dan aritmetika sen bilangan bulat (tanpa floating-point untuk mata uang), mutasi saldo atomik via RPC (`record_transaction`, `create_account_transfer`), grafik arus kas mingguan Recharts, komposisi pengeluaran per kategori, transaksi berulang, target tabungan, dan pelacakan utang.

![Keuangan Pribadi LifeTracker](docs/design/modules/personal-finance.png)

### 4. Ekosistem Kebiasaan & Target — Streak Penuh Empati & Rollup Multi-Mode
Keterhubungan langsung antara rutinitas harian dan tujuan besar: heatmap kontribusi 30 hari dengan hari toleransi (grace day) mingguan agar momentum tetap berkelanjutan, dipadukan dengan target jangka pendek dan panjang yang mendukung progres otomatis mode `manual`, `milestones`, `tasks`, dan `savings`.

![Kebiasaan & Target LifeTracker](docs/design/modules/habits-goals.png)

### 5. Asisten AI Tervalidasi — Fakta Akun & Konfirmasi Dua Langkah
Asisten streaming Google Gemini (`@google/genai`) khusus sisi server yang dilengkapi 8 alat baca terbatas pada sesi pengguna. Data basis data tampil terpisah di kartu **Verified Account Data**, dan setiap usulan perubahan data disimpan di `ai_action_proposals` (masa berlaku 15 menit) serta mewajibkan persetujuan eksplisit **Confirm & Apply**.

![Asisten AI LifeTracker](docs/design/modules/ai-assistant.png)

---

## Arsitektur & Keamanan

<p align="center">
  <img src="docs/design/showcase/architecture-ad-banner.png" alt="Arsitektur LifeTracker — Forced RLS, Buku Besar Atomik Presisi Tetap, dan AI Tervalidasi dengan Konfirmasi Pengguna" width="100%" />
</p>

- **Monolit Modular (`src/modules/*`):** Setiap domain memisahkan validasi Zod (`schema.ts`), logika bisnis murni (`service.ts`), query khusus server (`queries.ts`), Server Actions terautentikasi (`actions.ts`), dan antarmuka modular (`components/`).
- **Isolasi Multi-Tenant Berlapis:** Seluruh 28 tabel PostgreSQL menerapkan `ENABLE ROW LEVEL SECURITY` sekaligus `FORCE ROW LEVEL SECURITY` dengan cakupan `(select auth.uid()) = user_id` beserta pemeriksaan kepemilikan kunci asing lintas tabel. `SUPABASE_SERVICE_ROLE_KEY` tidak pernah dipakai pada jalur permintaan pengguna.
- **Backend Basis Data Ganda (`DB_PROVIDER=auto|local|supabase`):** Jalankan langsung memakai `node:sqlite` bawaan Node 24 (`.data/lifetracker.db`) dengan sesi `HttpOnly` bertanda tangan HMAC dan transaksi uang atomik `BEGIN IMMEDIATE`—atau beralih mulus ke Supabase PostgreSQL + RLS cukup melalui konfigurasi variabel lingkungan.
- **Eksekusi AI yang Aman:** `GEMINI_API_KEY` tersimpan ketat di sisi server (`server-only`). Fungsi alat AI mengikat identitas langsung dari sesi terverifikasi (tidak pernah menerima `userId` dari klien atau SQL mentah), menerapkan validasi Zod ketat, dan mewajibkan konfirmasi pengguna sebelum mutasi data.

---

## Modul Inti & Ekosistem Terhubung

| Modul | Rute | Kemampuan Utama |
|---|---|---|
| **Dasbor Pribadi** | `/dashboard` | Sapaan berbasis zona waktu, 4 kartu KPI langsung, centang cepat tugas & kebiasaan, grafik arus kas Recharts, pantauan anggaran, AI Daily Brief ter-cache, tata letak widget yang dapat diatur (`dashboard_layouts`). |
| **Tugas & Produktivitas** | `/tasks` | Papan Kanban drag-and-drop (`@dnd-kit`), tampilan Daftar & Jadwal, subtugas, tag, proyek, deteksi siklus dependensi, tugas berulang otomatis, timer fokus aktif tunggal (`time_entries`). |
| **Kalender Terpadu** | `/calendar` | Tampilan Harian, Mingguan, dan Bulanan yang memproyeksikan 5 lapisan (`calendar_events` + perulangan/pengecualian, `tasks` terjadwal, `habits`, tagihan berulang `bills`, dan tenggat `goals`/milestone) lengkap dengan peringatan bentrok jadwal. |
| **Keuangan Pribadi** | `/finance` | Buku besar multi-dompet, kalkulasi tepat `NUMERIC(15,2)` + integer sen, transaksi & transfer atomik RPC, anggaran bulanan dengan notifikasi ambang batas otomatis, template berulang (idempoten), target tabungan, dan utang. |
| **Kebiasaan & Rutinitas** | `/habits` | Frekuensi harian/kustom/mingguan fleksibel, grup rutinitas (`Morning`, `Evening`), persentase konsistensi bergulir 30 hari, heatmap kontribusi, dan streak penuh empati dengan grace day. |
| **Target & Perencanaan Hidup** | `/goals` | Target jangka pendek & jangka panjang, milestone terurut, perhitungan progres otomatis lintas mode `manual`, `milestones`, `tasks`, dan `savings`. |
| **Asisten Pribadi AI** | `/assistant` & Panel Samping | Copilot SSE streaming Gemini (`@google/genai`) di sisi server memakai 8 alat baca terverifikasi sesi, memisahkan **Verified Account Data** dari **AI Suggestions**, serta alur konfirmasi dua langkah **Confirm & Apply** (`ai_action_proposals`, TTL 15 menit). |
| **Laporan & Analitik** | `/reports` | Tren arus kas 6 bulan, komposisi pengeluaran, jam fokus, konsistensi kebiasaan, laju target, serta ekspor CSV (bebas formula injection) & arsip JSON penuh (`/api/reports/export`). |
| **Pengaturan & Personalisasi** | `/settings` | Profil, zona waktu IANA, bahasa antarmuka (English / Bahasa Indonesia), lokalisasi angka & tanggal, mata uang dasar, tema Terang (default) / Gelap / Sistem, kontrol notifikasi, ekspor data, dan keamanan akun. |

---

## Tumpukan Teknologi

| Lapisan | Teknologi |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript (`strict`, `noUncheckedIndexedAccess`), Tailwind CSS v4, Radix / shadcn UI primitives, Lucide icons, Recharts, `@dnd-kit`, TanStack Query, Zustand |
| **Backend & Validasi** | Next.js Server Actions & Route Handlers, Zod, batas `server-only` |
| **Basis Data & Autentikasi** | Supabase (PostgreSQL 15+, `@supabase/ssr`, Private Storage, Forced RLS) **+** Local SQLite bawaan (`node:sqlite`, scrypt + sesi `HttpOnly` HMAC-SHA256) |
| **AI Copilot** | Google Gemini API (`@google/genai`, streaming SSE, pemanggilan alat terbatas sesi) |
| **Pengujian & DevOps** | Vitest (unit, keamanan & audit migrasi RLS), Playwright (E2E & isolasi 2 pengguna), Docker multi-tahap + Docker Compose, GitHub Actions CI |

---

## Mulai Cepat

LifeTracker mendukung dua backend basis data yang diatur melalui `DB_PROVIDER`:
- **Local SQLite (`DB_PROVIDER=local` atau fallback `auto`):** Memanfaatkan `node:sqlite` bawaan Node 24 (`.data/lifetracker.db`) tanpa Docker dan tanpa pendaftaran cloud—ideal untuk mencoba lokal secara instan atau demo portofolio.
- **Supabase PostgreSQL (`DB_PROVIDER=supabase` atau `auto` saat kunci tersedia):** PostgreSQL 15+ penuh, Supabase Auth, Storage, serta `FORCE ROW LEVEL SECURITY` wajib.

### Opsi 1: Coba Lokal Instan (Tanpa Docker, Local SQLite Bawaan)

**Peluncur sekali klik Windows:** Klik dua kali [`start-local.bat`](start-local.bat) (otomatis memasang dependensi pada jalankan pertama, menginisialisasi `.data/lifetracker.db`, menyalakan server pengembangan, dan membuka browser).

**Atau melalui terminal (macOS / Linux / Windows):**
```bash
npm ci
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) lalu klik **Try Live Demo** / **Coba Akun Demo Langsung** (`demo@lifetracker.app` / `LifeTrackerDemo!2026`, sudah terisi data realistis tugas, dompet, anggaran, kebiasaan 30 hari, dan target) atau buat akun lokal baru.

### Opsi 2: Supabase PostgreSQL (Supabase CLI Lokal atau Hosted)

```bash
cp .env.example .env.local
```

Atur `DB_PROVIDER=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan opsional `GEMINI_API_KEY`.

Dengan Supabase CLI lokal (memerlukan Docker):
```bash
npx supabase start
npx supabase db reset
npm run dev
```

Atau jalankan berkas `supabase/migrations/0001_initial_schema.sql` hingga `0004_storage.sql` (ditambah opsional `supabase/seed.sql`) pada SQL Editor Supabase hosted Anda.

### Opsi 3: Docker Compose

```bash
docker compose up --build
```

Endpoint pemeriksaan kesehatan server: `GET http://localhost:3000/api/health`.

---

## Verifikasi & Pengujian

```bash
npm run typecheck   # Validasi TypeScript ketat
npm run lint        # Aturan ESLint Next.js & TypeScript
npm run test        # Suite Vitest unit, presisi mata uang, Local SQLite & audit migrasi RLS
npm run build       # Build produksi Next.js standalone
npm run test:e2e    # Pengujian E2E Playwright & isolasi lintas pengguna
```

---

## Dokumentasi Rekayasa

- [Dokumen Kebutuhan Produk (`docs/PRD.md`)](docs/PRD.md)
- [Arsitektur Sistem (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Skema Basis Data & RLS (`docs/DATABASE_SCHEMA.md`)](docs/DATABASE_SCHEMA.md)
- [Alur Pengguna & Arsitektur Informasi (`docs/USER_FLOWS.md`)](docs/USER_FLOWS.md)
- [Desain API & Server Actions (`docs/API_DESIGN.md`)](docs/API_DESIGN.md)
- [Arsitektur Keamanan (`docs/SECURITY.md`)](docs/SECURITY.md)
- [Peta Jalan Pengembangan (`docs/DEVELOPMENT_ROADMAP.md`)](docs/DEVELOPMENT_ROADMAP.md)
- [Panduan Desain UI/UX (`docs/UI_UX_GUIDELINES.md`)](docs/UI_UX_GUIDELINES.md)
- [Aset Visual Portofolio & Spesifikasi (`docs/design/IMAGE_PROMPTS.md`)](docs/design/IMAGE_PROMPTS.md)
