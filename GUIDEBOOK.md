# Codex Arcana — Panduan Lengkap Pengguna & Dungeon Master (Guidebook)

Selamat datang di **Codex Arcana**, platform pendamping *tabletop RPG* **Dungeons & Dragons 5e** (mendukung aturan resmi **SRD 5.2 / 2024** dan **SRD 5.1 / 2014**).

---

## 1. Menyalakan Aplikasi Secara Lokal

Setiap kali menyalakan komputer baru / habis *restart*, jalankan langkah berikut:

1. **Buka Docker Desktop** (tunggu ikon Docker di *tray* sampai berstatus *Running*).
2. **Nyalakan Database Lokal (Supabase):**
   ```bash
   cd "C:\Users\HYPE R Series\dnd-companion"
   npx supabase start
   ```
3. **Nyalakan Web Server Next.js:**
   ```bash
   npm run dev
   ```
4. **Buka di Browser:** `http://localhost:3000`

### Akun Demo Siap Pakai (jika sudah menjalankan `npm run seed:dev`)
- **Dungeon Master (DM):** `demo.dm@codex-arcana.local` · Password: `DemoPass123!`
- **Pemain (Player):** `demo.player@codex-arcana.local` · Password: `DemoPass123!`
- **Supabase Studio (Lihat Database):** `http://127.0.0.1:54323`
- **Mailpit (Kotak Masuk Reset Password Lokal):** `http://127.0.0.1:54324`

---

## 2. Navigasi & Ganti Bahasa (Indonesia / Inggris)

- **Ganti Bahasa (`EN` / `ID`):** Klik tombol **🌐 EN / ID** di bar atas kanan (atau atur lewat menu **Settings / Pengaturan**). Perubahan langsung tersimpan di browser.
- **Pencarian Cepat (`Ctrl + K`):** Tekan `Ctrl + K` kapan saja untuk lompat cepat ke *Campaign*, *Character Sheet*, *Dice Roller*, atau menu apa pun.
- **Selector Campaign Aktif:** Dropdown mahkota di kiri atas menentukan *campaign* aktif yang tampil di *Dashboard*, *Party*, *Journal*, dan *Dice Hall*.

---

## 3. Arena Dadu (`/dice`) & Quick Dice Tray

Aplikasi ini punya dua tempat lempar dadu:
1. **Quick Dice Tray:** Klik tombol **Roll / Lempar** di kanan atas dari halaman mana saja, atau pakai widget di *Dashboard*.
2. **Arena Dadu (`/dice`):** Ruang khusus bertema meja *felt* gelap dengan **dadu SVG polihedral besar (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`)** yang **menggelinding sesuai jumlah dadu** secara beranimasi sebelum mendarat pada hasil resmi dari server (*CSPRNG*).

### Rumus Dadu (*Dice Notation*) yang Didukung
| Rumus | Artinya |
| --- | --- |
| `1d20` | Lempar 1 dadu 20 sisi |
| `1d20+5` | Lempar `1d20` lalu tambah `+5` |
| `2d6+3` | Lempar 2 dadu 6 sisi lalu tambah `+3` |
| `2d20kh1` | **Advantage** — lempar 2× `d20`, ambil nilai tertinggi (dadu yang dibuang dicoret) |
| `2d20kl1` | **Disadvantage** — lempar 2× `d20`, ambil nilai terendah |
| `4d6dl1` | **Stat Roll** — lempar 4× `d6`, buang 1 dadu terendah |
| `1d8+1d6+3` | Gabungan beberapa jenis dadu (misal serangan pedang + *Sneak Attack* / *Hex*) |
| `d%` / `1d100` | Dadu persentase `1`–`100` |

- **Critical Hit (Nat 20)** otomatis menyala emas; **Natural 1** otomatis bergetar merah.
- **Visibilitas Lemparan:** Pilih **Party Roll** (terlihat semua anggota *campaign*), **To DM Only** (hanya kamu & DM yang melihat), atau **Private**.

---

## 4. Pembuat Karakter 8 Langkah & RPG Appearance Studio (`/characters/new`)

Masuk ke **Characters / Karakter → Character Builder**:

1. **Step 1 — Identitas & RPG Appearance Studio:**
   - Isi nama, level awal (`1–20`), *alignment*, latar belakang, dan optionally *upload* foto *portrait* sendiri.
   - Atur visual karakter secara **real-time** di **RPG Appearance Studio**:
     - Pilih **Ras** (semua 9 ras punya anatomi & warna kulit/sisik khusus: *Human*, *Elf* bertelinga runcing, *Dwarf* dengan janggut kepang, *Halfling*, *Dragonborn* bersisik & bertanduk naga, *Gnome*, *Orc* bertaring, *Tiefling* bertanduk iblis & mata menyala, serta *Goliath* bertato batu).
     - Pilih **Gender / Silhouette** (*Masculine*, *Feminine*, *Androgynous*), postur tubuh, gaya rambut, warna rambut, warna mata, detail wajah (janggut, bekas luka, *warpaint*, rune sihir), dan gaya kostum/zirah (*Plate*, *Robes*, *Cloak*, *Leather*, *Vestments*, *Fur*).
     - Klik **Randomize Look / Acak Tampilan** untuk inspirasi instan.
2. **Step 2 — Ras / Spesies:** Lihat kecepatan gerak, ukuran, bahasa, dan *traits* ras.
3. **Step 3 — Class & Subclass:** Pilih dari 12 *class* inti SRD (*Barbarian* sampai *Wizard*) dan *subclass*.
4. **Step 4 — Background:** Menambah 2 keahlian (*skills*), alat, emas awal, dan fitur latar belakang.
5. **Step 5 — Ability Scores:** Pilih metode **Standard Array** (`15, 14, 13, 12, 10, 8`), **Point Buy (27 poin)**, atau **Manual**; *modifier* dihitung otomatis.
6. **Step 6 — Skills & Proficiencies:** Pilih *skill* kelas, *Expertise (2×)* bila berlaku, dan lihat *Passive Perception* otomatis.
7. **Step 7 — Starting Equipment & Spells:** Pakai paket rekomendasi *class* atau cari perlengkapan SRD lain, plus pilih mantra awal untuk *spellcaster*.
8. **Step 8 — Review:** Cek ringkasan HP, AC, *Initiative*, dan klik **Create Character** untuk masuk langsung ke *Character Sheet*.

---

## 5. Character Sheet Interaktif (`/characters/[id]`)

- **HP, Temp HP & Long Rest:** Masukkan angka lalu klik **Damage** (otomatis memotong *Temp HP* dulu) atau **Heal**. Klik **Long Rest** untuk memulihkan penuh HP, setengah *Hit Dice*, dan semua *Spell Slots*.
- **Klik untuk Lempar:** Klik kotak **Initiative**, **Ability Score**, **Saving Throw**, **Skill**, atau tombol **Hit / Dmg** senjata untuk langsung memicu lemparan dadu.
- **Tab Inventory:** Filter berdasarkan kategori, tambah barang dari katalog SRD atau buat *Custom Item*, atur jumlah, pasang/lepas **Equip** (memakai *Armor* atau *Shield* otomatis menghitung ulang **AC** dan memperbarui daftar **Attacks**), pantau beban bawaan (*Carrying Capacity*), dan simpan koin (`CP`, `SP`, `EP`, `GP`, `PP`).
- **Tab Spells:** Lihat *Spell Save DC* & *Spell Attack Bonus*, klik lingkaran **Spell Slots** untuk memakai/memulihkan slot mantra, atur *Prepared / Unprepared*, dan pelajari mantra baru dari database SRD.
- **Tab Features & Notes:** Catatan pribadi karakter (**Private Character Notes**) dilindungi PostgreSQL RLS — **hanya pemilik karakter yang bisa membacanya** (bahkan DM dan anggota party lain tidak bisa melihatnya).

---

## 6. Compendium & Spellbook (`/compendium` & `/spells`)

- Cari dari 42 mantra resmi SRD 5.2 (Cantrip–Level 5) dengan filter **Class**, **Level**, **School**, **Casting Time**, **Concentration**, dan **Favorites**.
- Pilih karakter target di kanan atas lalu klik **Add** untuk langsung memasukkan mantra ke buku mantra karakter tersebut.
- Tab **Equipment** menampilkan seluruh senjata, zirah, perisai, dan *magic item* SRD.

---

## 7. Manajemen Campaign, Party & Jurnal Sesi (`/campaigns`, `/campaigns/[id]`, `/party`, `/journal`)

### Untuk Dungeon Master (DM)
- **Buat Campaign:** Klik **Create Campaign** — kamu otomatis menjadi DM dan mendapat **kode undangan 8 karakter** (bisa di-*copy* atau di-**Regenerate** kapan saja di `/campaigns/[id]`).
- **Kelola Peran Party:** Di tab **Party & Roles**, promosikan anggota menjadi Co-DM atau kembalikan menjadi Player (sistem melindungi agar minimal selalu ada 1 DM).
- **Catatan Rahasia DM (*DM-Only Notes*):** Baik di tab **Campaign Notes**, **Campaign Timeline**, maupun di dalam **Session Chronicle**, aktifkan saklar **DM-Only** untuk menyimpan plot rahasia, DC jebakan, atau rahasia NPC. Database PostgreSQL memblokir akses *Player* di tingkat *Row Level Security*.
- **Jurnal Sesi Lengkap:** Catat nomor sesi, judul, lokasi, rekap untuk pemain, daftar peristiwa penting, keputusan *party*, NPC yang ditemui, *loot*, progres *quest*, dan catatan rahasia DM.

### Untuk Pemain (Player)
- **Gabung Campaign:** Klik **Join Campaign** dan masukkan kode 8 karakter dari DM.
- **Hubungkan Karakter:** Di halaman *Campaign* → tab **Party & Roles**, pilih karakter aktif kamu supaya HP dan AC kamu tampil di daftar *Party*.
- **Status Kehadiran:** Ubah status (*Available / Tentative / Unavailable*) di halaman **Party**.

---

## 8. Monster Compendium & Combat Tracker (`/monsters`, `/compendium`, `/combat`)

### Monster Compendium (`/monsters` atau tab Monsters di `/compendium`)
- Cari 24 monster resmi SRD 5.2 (dari *Kobold* & *Goblin* CR 1/8 hingga *Young Red Dragon*, *Vampire*, & *Lich* CR 21) dengan filter **CR**, **Creature Type**, **Size**, dan **Environment**.
- Klik monster untuk melihat **D&D Statblock lengkap** (AC, HP, STR–CHA, *Traits*, *Actions*, *Reactions*, & *Legendary Actions*), klik **Custom Monster** untuk membuat monster buatan sendiri, atau klik **Add to Encounter** untuk langsung memasukkannya ke pertarungan.

### Combat Tracker (`/combat`)
- **Encounter Builder:** DM membuat pertemuan baru dengan memilih hero *party* + monster beserta jumlahnya; tingkat kesulitan (*Trivial / Easy / Medium / Hard / Deadly*) & *Initiative* monster dihitung otomatis.
- **Live Combat Arena:** Klik **Start Combat**, tekan **Next Turn / Prev / Next Round** (ekonomi *Action*, *Bonus*, *Reaction*, & *Movement* otomatis di-reset tiap giliran), pakai tombol **Dmg / Heal** (bila target sedang *Concentration*, muncul peringatan DC save otomatis!), tandai *Conditions*, *Death Saves*, atau sembunyikan musuh penyergap dari pemain lewat ikon mata (*Hide*).

---

## 9. World Gazetteer, DM Tools & Homebrew Workshop (`/world`, `/homebrew`)

### World Gazetteer & DM Workspace (`/world`)
- **Atlas & Lokasi Hierarkis:** Buat struktur wilayah (`Continent → Kingdom → Region → City → Dungeon/Tavern`), klik **Place Pin** lalu klik titik mana saja pada peta **Cartographer Grid** untuk menaruh pin koordinat.
- **NPC & Rahasia DM (*DM-Only Vault*):** Kelola NPC dengan *disposition*, lokasi, dan faksi. Rahasia DM, *plot hook*, dan catatan *statblock* disimpan terpisah di tabel `npc_dm_secrets` sehingga **Player tidak akan pernah bisa membacanya**.
- **Quest Board & Objectives:** Lacak quest (*Main / Urgent / Side / Personal*), pemberi quest, hadiah, dan centang *checklist* objektif secara langsung.
- **Factions & DM Generators:** Kelola hubungan faksi dengan *party* (*Allied* hingga *Hostile*), plus generator instan **NPC Spark** dan **Quest Hook** yang bisa langsung disimpan ke campaign dalam 1 klik.

### Homebrew Workshop (`/homebrew`)
- Buat, edit, duplikasi, dan beri tag untuk konten buatan sendiri (*Spell, Magic Item, Monster, Subclass, Class, Species, Background, Feat, House Rule*).
- Seluruh konten otomatis diberi label sumber **`HOMEBREW`** (terpisah dari SRD 5.1/5.2 resmi) dengan 3 tingkat privasi: **Private** (hanya kamu), **Campaign** (anggota campaign tertentu), atau **Shared** (semua pengguna).

---

## 10. Fitur Lanjutan Phase 6 (Realtime Sync, Peta Custom Pan/Zoom, Analitik & Asisten DM)

- **Sinkronisasi Realtime (*Live Sync*):**
  - **Combat Tracker (`/combat`)** dan **Arena Dadu (`/dice`)** kini tersambung langsung ke *Supabase Realtime* (`postgres_changes`). Saat DM memajukan giliran, mengubah HP/kondisi, atau pemain melempar dadu *Party*, tampilan semua anggota campaign otomatis ter-update dengan indikator hijau **Live Sync**.
- **Unggah Peta Dunia Custom + Pan & Zoom (`/world`):**
  - DM dapat mengklik **Upload Map** pada tab **Atlas & Lokasi** untuk mengunggah gambar peta PNG/JPEG/WebP (maks 10 MB), lalu menggunakan tombol **Zoom In / Zoom Out (`100%`–`250%`)** dan geser (*drag*) sambil menaruh pin lokasi pada koordinat yang tepat.
- **Analitik Campaign (`/campaigns/[id]` → tab `Analytics`):**
  - Grafik interaktif **Recharts** menampilkan distribusi lemparan dadu (jumlah *Natural 20* vs *Natural 1* & rata-rata lemparan), kesiapan HP *party* (*Current vs Max HP*), persentase penyelesaian quest, dan ringkasan dunia.
- **Asisten DM Berbasis Tool Tervalidasi (`/world` → tab `DM Generators`):**
  - DM dapat meminta perhitungan *encounter* seimbang, lemparan dadu CSPRNG, aturan cepat 5e, atau draf NPC & Quest baru. Seluruh mekanika dihitung secara deterministik (*tool-gated*) dan tidak pernah mengubah database tanpa konfirmasi klik DM.

---

> **Status Proyek:** Seluruh **Phase 0 – Phase 6** Codex Arcana telah selesai dibangun dan terverifikasi!
