/**
 * Beginner-Friendly 4-Row Structured Glossary Guides (v1.34.0):
 * Every Spell, Class Feature, Status/Buff/Debuff, and Combat Action/Skill renders
 * 4 scannable lines understood in 3 seconds:
 * 1. Apa Ini   — 1 casual everyday sentence
 * 2. Pakai Apa — Clear cost badge & rest reset schedule
 * 3. Efek Utama — Concrete numbers / tactical impact
 * 4. Tips      — Practical reminder beginners often forget
 */

import { classifyCombatSpell } from "@/game/combat/spell-mechanics";

export interface BeginnerGlossaryCard {
  whatIsIt: string;
  costAndReset: string;
  mainEffect: string;
  tip: string;
}

function normalizeLookupKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export const BEGINNER_GLOSSARY_CARDS: Record<string, BeginnerGlossaryCard> = {
  // ── 1. FITUR KHAS KELAS ────────────────────────────────────────────────────
  arcane_recovery: {
    whatIsIt: "Wizard menarik kembali energi sihir yang sempat habis tanpa perlu tidur panjang.",
    costAndReset: "Gratis · 1× per Long Rest",
    mainEffect: "Langsung memulihkan +1 Spell Slot terpakai (level terendah yang sudah terpakai).",
    tip: "Pakai saat Spell Slot Lv 1-mu habis di tengah pertarungan atau setelah beberapa ronde.",
  },
  action_surge: {
    whatIsIt: "Ledakan adrenalin khas Fighter untuk langsung bergerak dua kali lebih cepat dalam 1 giliran.",
    costAndReset: "Gratis · 1× per Short/Long Rest",
    mainEffect: "Langsung mereset Action utamamu (+1 Action penuh tambahan di giliran ini).",
    tip: "Serang atau pakai aksi dulu, lalu klik Action Surge untuk menyerang sekali lagi di giliran yang sama!",
  },
  second_wind: {
    whatIsIt: "Tarik napas cepat ala Fighter untuk memulihkan luka sendiri di tengah pertempuran.",
    costAndReset: "Bonus Action · Pulih saat Short/Long Rest",
    mainEffect: "Memulihkan 1d10 + Level HP secara instan tanpa butuh ramuan atau healer.",
    tip: "Karena cuma pakai Bonus Action, kamu tetap bisa menyerang musuh di giliran yang sama.",
  },
  favored_enemy: {
    whatIsIt: "Naluri pemburu Ranger yang membuatmu selalu siap menandai mangsa.",
    costAndReset: "Gratis (tanpa Spell Slot) · Pulih saat Long Rest",
    mainEffect: "Otomatis menyiapkan Hunter's Mark + kuota gratis (2× di Lv 1–4, naik sesuai level).",
    tip: "Ranger otomatis menyiapkan Hunter's Mark + dapat kuota gratis tanpa Spell Slot per Long Rest.",
  },
  focus_points: {
    whatIsIt: "Tenaga dalam (Ki/Focus) milik Monk untuk jurus beladiri beruntun dan pertahanan lincah.",
    costAndReset: "1 Focus Point · Pulih penuh tiap Short/Long Rest",
    mainEffect: "Dipakai untuk Flurry of Blows (2 pukulan ekstra) atau Patient Defense (Dodge + Disengage).",
    tip: "Jangan ragu dipakai — seluruh Focus Points langsung penuh lagi setiap Short Rest!",
  },
  ki: {
    whatIsIt: "Tenaga dalam (Focus/Ki Points) milik Monk untuk melancarkan teknik beladiri cepat.",
    costAndReset: "1 Focus Point · Pulih penuh tiap Short/Long Rest",
    mainEffect: "Mengaktifkan Flurry of Blows, Patient Defense, atau Step of the Wind.",
    tip: "Semua Focus Points langsung penuh kembali setiap Short Rest.",
  },
  flurry_of_blows: {
    whatIsIt: "Kombo pukulan/tendangan beruntun cepat khas Monk.",
    costAndReset: "Bonus Action + 1 Focus Point · Short/Long Rest",
    mainEffect: "Melepaskan 2× Unarmed Strike tambahan di akhir giliranmu.",
    tip: "Cocok dipakai setelah serangan utama untuk menghabisi musuh yang HP-nya tinggal sedikit.",
  },
  patient_defense: {
    whatIsIt: "Kuda-kuda bertahan Monk agar sulit disentuh sambil bisa mundur aman.",
    costAndReset: "Bonus Action + 1 Focus Point · Short/Long Rest",
    mainEffect: "Mengaktifkan Dodge (musuh Disadvantage) & Disengage sekaligus.",
    tip: "Sangat berguna saat terkepung 2–3 musuh agar serangan mereka meleset semua.",
  },
  channel_divinity: {
    whatIsIt: "Saluran kuasa ilahi Cleric untuk menyembuhkan atau mengusir Undead tanpa Spell Slot.",
    costAndReset: "1 Aksi · Pulih saat Short/Long Rest",
    mainEffect: "Divine Spark memulihkan 1d8 + Level HP, atau Turn Undead membuat Undead kabur.",
    tip: "Tidak menghabiskan Spell Slot dan pulih setiap Short Rest — simpan untuk momen genting!",
  },
  wild_shape: {
    whatIsIt: "Kemampuan Druid berubah wujud menjadi hewan liar untuk bertempur atau mengintai.",
    costAndReset: "Bonus Action · Pulih saat Short/Long Rest",
    mainEffect: "Memberikan Temporary HP pelindung (+3 × Level) dan kemampuan gerak satwa.",
    tip: "Temporary HP dari Wild Shape menyerap damage dulu sebelum HP aslimu berkurang.",
  },
  rage: {
    whatIsIt: "Amarah tempur Barbarian yang membuat tubuh kebal rasa sakit dan pukulan makin brutal.",
    costAndReset: "Bonus Action · Pulih saat Long Rest",
    mainEffect: "Bonus +2 damage tiap serangan melee (+3 di Lv 9, +4 di Lv 16) + ½ damage fisik.",
    tip: "Saat Rage aktif kamu tidak bisa merapal spell, jadi fokus menghajar musuh di garis depan!",
  },
  reckless_attack: {
    whatIsIt: "Gaya serang nekat Barbarian — all-in menyerang demi akurasi tinggi.",
    costAndReset: "Gratis (tanpa kuota Rest)",
    mainEffect: "Seluruh serangan melee-mu giliran ini dapat Advantage (2d20 ambil tertinggi).",
    tip: "Hati-hati: musuh juga mendapat Advantage saat menyerangmu sampai giliran berikutnya.",
  },
  lay_on_hands: {
    whatIsIt: "Sentuhan penyembuh suci Paladin dari cadangan energi ilahi.",
    costAndReset: "Bonus Action · Pulih penuh tiap Long Rest",
    mainEffect: "Memulihkan HP instan dari kolam 5 × Level HP (bisa membangunkan teman yang K.O.).",
    tip: "Cukup 1 HP dari Lay on Hands sudah bisa langsung membangunkan rekan yang jatuh di 0 HP!",
  },
  divine_smite: {
    whatIsIt: "Ledakan cahaya suci Paladin yang disalurkan langsung lewat ayunan senjata.",
    costAndReset: "Bonus Action + 1 Spell Slot · Long Rest",
    mainEffect: "Menambahkan +2d8 Radiant damage (+1d8 ekstra vs Undead/Fiend).",
    tip: "Paling dahsyat dipakai tepat saat Critical Hit (Nat 20) karena dadu Smite ikut digandakan!",
  },
  bardic_inspiration: {
    whatIsIt: "Semangat musikal Bard untuk mendongkrak lemparan dadu rekan satu party.",
    costAndReset: "Bonus Action · Long Rest (Lv 5+ Short/Long Rest)",
    mainEffect: "Memberi dadu bonus +1d6 (naik d8/d10/d12 di level tinggi) untuk Attack/Skill/Save.",
    tip: "Berikan ke teman yang akan menyerang Boss atau melakukan Skill Check penting!",
  },
  sorcery_points: {
    whatIsIt: "Sumber energi sihir mentah Sorcerer untuk memodifikasi Spell lewat Metamagic.",
    costAndReset: "Sorcery Points · Pulih penuh tiap Long Rest",
    mainEffect: "Mengubah cara kerja Spell (mempercepat, menggandakan target, atau menambah jarak).",
    tip: "Bisa juga ditukar menjadi Spell Slot tambahan saat slot utamamu habis.",
  },
  innate_sorcery: {
    whatIsIt: "Mode puncak sihir alami Sorcerer selama 1 menit penuh.",
    costAndReset: "Bonus Action · 2× per Long Rest",
    mainEffect: "+1 Spell Save DC dan Advantage pada seluruh Spell Attack milikmu.",
    tip: "Aktifkan di awal pertarungan Boss supaya semua Spell seranganmu hampir pasti kena!",
  },
  cunning_action: {
    whatIsIt: "Kelincahan khas Rogue untuk lari, mundur aman, atau bersembunyi tiap giliran.",
    costAndReset: "Bonus Action · Tanpa batas kuota Rest",
    mainEffect: "Bisa Dash (gerak 2×), Disengage (aman dari OA), atau Hide memakai Bonus Action.",
    tip: "Serang pakai Action → langsung Cunning Disengage mundur ke belakang Tank!",
  },
  sneak_attack: {
    whatIsIt: "Serangan titik lemah mematikan milik Rogue saat musuh lengah.",
    costAndReset: "Gratis (1× per giliran) · Tanpa kuota Rest",
    mainEffect: "Otomatis menambahkan +1d6 damage (naik tiap 2 level: +2d6 di Lv 3, +3d6 di Lv 5).",
    tip: "Cukup pakai senjata Finesse/Ranged saat kamu punya Advantage atau ada teman 1 sq di dekat musuh!",
  },
  pact_magic: {
    whatIsIt: "Sistem Spell Slot unik milik Warlock yang selalu otomatis dirapal di level tertinggi.",
    costAndReset: "Spell Slot Warlock · Pulih penuh tiap Short/Long Rest",
    mainEffect: "Jumlah slot lebih sedikit, tapi selalu aktif di level tertinggi & cepat pulih.",
    tip: "Jangan pelit memakai Spell sebagai Warlock — cukup Short Rest semua slot langsung penuh lagi!",
  },
  magical_cunning: {
    whatIsIt: "Ritual kilat Warlock untuk memulihkan slot Pact Magic tanpa istirahat penuh.",
    costAndReset: "Gratis · 1× per Long Rest",
    mainEffect: "Memulihkan +1 Pact Magic Spell Slot yang sudah terpakai.",
    tip: "Simpan sebagai cadangan darurat saat tidak sempat Short Rest di dalam dungeon.",
  },

  // ── 2. STATUS / BUFF / DEBUFF ──────────────────────────────────────────────
  hunters_mark: {
    whatIsIt: "Tanda buruan ajaib yang menempel di 1 musuh untuk melacak & melukainya lebih parah.",
    costAndReset: "1 Spell Slot Lv 1 (atau Gratis Favored Enemy) · Bonus Action · Concentration (1 Jam)",
    mainEffect: "Otomatis menambahkan +1d6 damage ekstra setiap kali serangan senjatamu kena target.",
    tip: "Kalau musuh yang ditandai mati, kamu bisa pindahkan tandanya ke musuh lain pakai Bonus Action tanpa buang slot lagi!",
  },
  bless: {
    whatIsIt: "Berkah suci yang membuat serangan dan daya tahan party jauh lebih akurat.",
    costAndReset: "1 Spell Slot Lv 1 · 1 Aksi · Concentration (10 Ronde)",
    mainEffect: "Otomatis menambahkan +1d4 pada seluruh Attack Roll & Saving Throw selama aktif.",
    tip: "Salah satu buff terkuat di D&D — jaga jarak aman agar Concentration tidak putus!",
  },
  guidance: {
    whatIsIt: "Doa singkat pemberi petunjuk untuk membantu 1 Skill Check di luar/dalam pertarungan.",
    costAndReset: "Cantrip (Gratis) · 1 Aksi · Concentration (1 Menit)",
    mainEffect: "Otomatis menambahkan +1d4 pada lemparan Skill Check karakter yang diberkati.",
    tip: "Sangat bagus dipakai sebelum temanmu membuka kunci, membujuk NPC, atau mengintai!",
  },
  dodging: {
    whatIsIt: "Kuda-kuda menghindar penuh untuk meminimalkan risiko terkena pukulan musuh.",
    costAndReset: "1 Aksi · Bertahan sampai awal giliranmu berikutnya",
    mainEffect: "Semua serangan musuh padamu kena Disadvantage + kamu dapat Advantage di DEX Save.",
    tip: "Cocok untuk Tank yang sedang menahan banyak musuh di pintu sempit sambil menunggu bantuan.",
  },
  frightened: {
    whatIsIt: "Rasa takut ekstrem yang mengacaukan fokus tempur dan membuatmu tak berani mendekat.",
    costAndReset: "Debuff · Berakhir saat lolos Saving Throw atau efek selesai",
    mainEffect: "Disadvantage pada semua Attack Roll & Skill Check selama sumber ketakutan terlihat.",
    tip: "Kamu juga tidak bisa melangkah mendekati sumber ketakutan — cari perlindungan atau minta bantuan party.",
  },
  prone: {
    whatIsIt: "Posisi terjatuh/tiarap di lantai.",
    costAndReset: "Kondisi · Bangun memakai ½ sisa gerak giliranmu",
    mainEffect: "Seranganmu kena Disadvantage; musuh 1 sq dapat Advantage padamu (serangan jauh kena Disadvantage).",
    tip: "Segera bangun di awal giliran agar musuh jarak dekat tidak terus mendapat Advantage!",
  },
  poisoned: {
    whatIsIt: "Tubuh keracunan sehingga gerakan melemah dan bidikan goyah.",
    costAndReset: "Debuff · Berakhir sesuai durasi racun atau Antitoxin/Heal",
    mainEffect: "Disadvantage pada seluruh Attack Roll dan Ability/Skill Check.",
    tip: "Gunakan Spell Saving Throw atau buff rekan jika serangan senjatamu sulit kena karena Disadvantage.",
  },
  blinded: {
    whatIsIt: "Penglihatan tertutup total sehingga tidak bisa melihat musuh maupun bahaya.",
    costAndReset: "Debuff · Berakhir saat efek kebutaan selesai",
    mainEffect: "Seranganmu kena Disadvantage, dan semua serangan musuh padamu mendapat Advantage.",
    tip: "Segera pakai Dodge atau minta bantuan rekan untuk memutus sumber efek kebutaan!",
  },
  restrained: {
    whatIsIt: "Tubuh terikat jaring, akar, atau jerat sehingga tidak bisa berjalan ke mana pun.",
    costAndReset: "Debuff · Lepas lewat STR/DEX Check atau saat efek berakhir",
    mainEffect: "Kecepatan jadi 0 sq, seranganmu & DEX Save kena Disadvantage, musuh dapat Advantage padamu.",
    tip: "Jika terikat spell Concentration musuh, temanmu bisa menyerang caster-nya agar ikatan lepas!",
  },
  concentration: {
    whatIsIt: "Fokus batin yang harus dijaga agar Spell berkelanjutan tetap menyala.",
    costAndReset: "Maksimal 1 Spell Concentration aktif bersamaan",
    mainEffect: "Saat terkena damage, wajib CON Saving Throw (DC 10 atau ½ damage) agar spell tidak padam.",
    tip: "Merapal spell Concentration baru otomatis memadamkan spell Concentration lama!",
  },
  hex: {
    whatIsIt: "Kutukan gelap Warlock yang memperlemah target dan menambah rasa sakit tiap pukulan.",
    costAndReset: "1 Spell Slot Lv 1 · Bonus Action · Concentration (1 Jam)",
    mainEffect: "Otomatis menambah +1d6 Necrotic damage tiap seranganmu kena target terkutuk.",
    tip: "Seperti Hunter's Mark, jika target mati kamu bisa memindahkan Hex gratis pakai Bonus Action!",
  },
  bane: {
    whatIsIt: "Kutukan pelemah yang membuat serangan dan pertahanan musuh kacau.",
    costAndReset: "1 Spell Slot Lv 1 · 1 Aksi · Concentration (10 Ronde)",
    mainEffect: "Target yang gagal CHA Save terkena penalti -1d4 pada Attack Roll & Saving Throw.",
    tip: "Bagus dipakai melawan Boss agar serangan kerasnya lebih sering meleset!",
  },
  shield: {
    whatIsIt: "Perisai energi instan yang langsung menahan pukulan musuh di detik terakhir.",
    costAndReset: "1 Spell Slot Lv 1 · Reaction · Sampai awal giliran berikutnya",
    mainEffect: "Langsung menambahkan +5 AC dan kebal total terhadap Magic Missile.",
    tip: "Tombol Reaction Shield otomatis muncul saat musuh menyerangmu — bisa mengubah HIT jadi MISS!",
  },
  helped: {
    whatIsIt: "Dukungan taktis dari rekan yang mengalihkan perhatian musuh untukmu.",
    costAndReset: "Buff · Habis setelah serangan pertamamu berikutnya",
    mainEffect: "Serangan pertamamu berikutnya mendapat Advantage (2d20 ambil tertinggi).",
    tip: "Sangat efektif diberikan pada Rogue agar Sneak Attack langsung aktif!",
  },
  unconscious: {
    whatIsIt: "Pingsan tak sadarkan diri (biasanya karena HP mencapai 0).",
    costAndReset: "Kondisi Kritis · Sembuh begitu HP naik di atas 0",
    mainEffect: "Tidak bisa beraksi, jatuh Prone, dan serangan musuh dari 1 sq otomatis Critical Hit.",
    tip: "Rekan bisa langsung membangunkanmu pakai Healing Word, Cure Wounds, atau Potion (jarak 1 sq)!",
  },
  stunned: {
    whatIsIt: "Terpaku kaget berat sehingga tidak bisa bergerak atau bereaksi.",
    costAndReset: "Debuff Berat · Berakhir di akhir giliran atau saat lolos Save",
    mainEffect: "Tidak bisa memakai Action/Reaction, gagal otomatis STR/DEX Save, musuh dapat Advantage.",
    tip: "Prioritaskan melindungi rekan yang Stunned karena musuh sangat mudah menyerangnya.",
  },
  paralyzed: {
    whatIsIt: "Tubuh lumpuh total seperti membeku dan tidak bisa bergerak sama sekali.",
    costAndReset: "Debuff Sangat Berat · Berakhir saat lolos Save atau Concentration putus",
    mainEffect: "Tidak bisa beraksi, musuh dapat Advantage, dan pukulan dari jarak 1 sq otomatis Critical Hit!",
    tip: "Jika musuh terkena Paralyzed (mis. Hold Person), maju ke jarak 1 sq untuk auto-Crit!",
  },

  // ── 3. AKSI COMBAT & SKILL ─────────────────────────────────────────────────
  dash: {
    whatIsIt: "Berlari secepat mungkin untuk menggandakan jarak tempuh giliran ini.",
    costAndReset: "1 Aksi (Rogue Lv 2+: Bonus Action) · Berakhir di akhir giliran",
    mainEffect: "Menambahkan jatah gerak 2× lipat (mis. 3 sq menjadi 6 sq).",
    tip: "Gunakan untuk mengejar musuh yang jauh atau buru-buru mencapai rekan yang butuh pertolongan.",
  },
  disengage: {
    whatIsIt: "Mundur secara waspada sambil menjaga pertahanan agar musuh tak bisa menyambar.",
    costAndReset: "1 Aksi (Rogue Lv 2+: Bonus Action) · Berakhir di akhir giliran",
    mainEffect: "Gerakanmu giliran ini 100% aman dari Opportunity Attack musuh.",
    tip: "Selalu pakai Disengage sebelum kabur dari musuh berjarak 1 sq jika HP-mu sedang tipis!",
  },
  dodge: {
    whatIsIt: "Fokus penuh menghindari serangan musuh selama satu ronde.",
    costAndReset: "1 Aksi · Bertahan sampai awal giliranmu berikutnya",
    mainEffect: "Serangan musuh padamu kena Disadvantage + Advantage di DEX Saving Throw.",
    tip: "Sangat berguna saat berdiri di garis depan menahan gerombolan musuh.",
  },
  help: {
    whatIsIt: "Membantu rekan di sebelahmu agar serangannya jauh lebih mudah mengenai sasaran.",
    costAndReset: "1 Aksi · Jarak wajib 1 sq dari rekan",
    mainEffect: "Rekan yang dibantu mendapat Advantage (2d20 ambil tertinggi) pada serangan berikutnya.",
    tip: "Sangat ampuh kalau seranganmu sendiri lemah tapi rekanmu punya damage besar (seperti Rogue/Paladin).",
  },
  hide: {
    whatIsIt: "Menyelinap di balik perlindungan agar musuh kehilangan posisimu.",
    costAndReset: "1 Aksi (Rogue Lv 2+: Bonus Action) · Cek Stealth",
    mainEffect: "Jika berhasil bersembunyi, serangan pertamamu berikutnya mendapat Advantage.",
    tip: "Kombo klasik Rogue: serang dari bayangan → Cunning Hide lagi di balik pilar!",
  },
  opportunity_attack: {
    whatIsIt: "Serangan refleks gratis saat musuh di sebelahmu kabur tanpa Disengage.",
    costAndReset: "1 Reaction (🟣) per ronde · Jarak 1 sq (melee)",
    mainEffect: "Langsung melancarkan 1 serangan senjata melee meski sedang giliran musuh.",
    tip: "Tidak memakan Action giliranmu sendiri — selalu manfaatkan saat musuh mencoba lari!",
  },
  action: {
    whatIsIt: "Aksi utama karaktermu di setiap giliran tempur.",
    costAndReset: "1× per Giliran (🟢) · Reset tiap awal giliranmu",
    mainEffect: "Dipakai untuk Menyerang, Merapal Spell utama, Dash, Dodge, Disengage, atau Help.",
    tip: "Kamu masih boleh berjalan (Movement) sebelum DAN sesudah memakai Action!",
  },
  bonus_action: {
    whatIsIt: "Aksi cepat tambahan untuk kemampuan khusus yang bertanda Bonus Action.",
    costAndReset: "1× per Giliran (🟠) · Reset tiap awal giliranmu",
    mainEffect: "Dipakai untuk minum Potion (5e 2024), Hunter's Mark, Healing Word, Rage, atau Cunning Action.",
    tip: "Tidak bisa ditukar untuk serangan biasa — hanya untuk fitur/spell yang memang berlabel Bonus Action.",
  },
  reaction: {
    whatIsIt: "Respons kilat yang bisa dipakai di luar giliranmu saat pemicu terjadi.",
    costAndReset: "1× per Ronde (🟣) · Reset di awal giliranmu berikutnya",
    mainEffect: "Dipakai untuk Opportunity Attack saat musuh kabur, atau merapal Shield (+5 AC).",
    tip: "Simpan Reaction-mu jika kamu punya mantra Shield dan HP sedang kritis!",
  },
  cantrip: {
    whatIsIt: "Spell dasar yang sudah dikuasai di luar kepala sehingga bisa dirapal tanpa henti.",
    costAndReset: "Cantrip (Gratis · 0 Spell Slot) · Tanpa batas pemakaian",
    mainEffect: "Damage Cantrip otomatis naik makin kuat di Level 5, 11, dan 17.",
    tip: "Jadikan Cantrip (seperti Fire Bolt / Eldritch Blast) sebagai serangan andalan agar Spell Slot hemat!",
  },
  spell_slot: {
    whatIsIt: "Baterai energi sihir untuk merapal Spell Level 1 ke atas.",
    costAndReset: "Habis 1 slot tiap rapal · Pulih saat Long Rest (Warlock: Short Rest)",
    mainEffect: "Slot level lebih tinggi juga bisa dipakai merapal spell level lebih rendah agar efeknya makin kuat.",
    tip: "Kalau semua Spell Slot habis, kamu tetap bebas merapal Cantrip dan menyerang dengan senjata!",
  },
  stealth: {
    whatIsIt: "Kemampuan mengendap-endap tanpa suara dan menyatu dengan bayangan.",
    costAndReset: "Skill DEX · 1d20 + DEX (+ Profisiensi jika mahir)",
    mainEffect: "Menentukan apakah musuh menyadari kehadiranmu saat mengintai atau Hide.",
    tip: "Hati-hati: zirah berat (seperti Chain Mail / Plate) memberi Disadvantage pada Stealth.",
  },
  athletics: {
    whatIsIt: "Kekuatan fisik murni untuk memanjat, berenang, melompat, dan bergulat.",
    costAndReset: "Skill STR · 1d20 + STR (+ Profisiensi jika mahir)",
    mainEffect: "Dipakai untuk mendorong musuh (Shove), menangkap (Grapple), atau mendobrak rintangan.",
    tip: "Skill wajib untuk garis depan seperti Fighter, Barbarian, dan Paladin.",
  },
  perception: {
    whatIsIt: "Kepekaan panca indra untuk melihat jebakan, pintu rahasia, dan musuh bersembunyi.",
    costAndReset: "Skill WIS · 1d20 + WIS (+ Profisiensi jika mahir)",
    mainEffect: "Juga menentukan Passive Perception (10 + bonus) agar tidak gampang kena sergapan.",
    tip: "Skill paling sering diminta DM di seluruh permainan D&D!",
  },
  investigation: {
    whatIsIt: "Ketelitian logika untuk mencari petunjuk tersembunyi, mekanisme jebakan, atau ilusi.",
    costAndReset: "Skill INT · 1d20 + INT (+ Profisiensi jika mahir)",
    mainEffect: "Membantu membongkar teka-teki, dokumen rahasia, atau menemukan cara membuka peti terkunci.",
    tip: "Perception melihat bahwa ada goresan aneh; Investigation menyimpulkan tombol rahasia di baliknya!",
  },
  insight: {
    whatIsIt: "Intuisi membaca bahasa tubuh, kebohongan, dan niat tersembunyi NPC.",
    costAndReset: "Skill WIS · 1d20 + WIS (+ Profisiensi jika mahir)",
    mainEffect: "Mengetahui apakah lawan bicara sedang berbohong, gugup, atau menyembunyikan sesuatu.",
    tip: "Ajukan cek Insight ke DM saat kamu curiga NPC tidak jujur!",
  },
  persuasion: {
    whatIsIt: "Kemampuan berdiplomasi, menawar harga, dan meyakinkan orang lain dengan sopan.",
    costAndReset: "Skill CHA · 1d20 + CHA (+ Profisiensi jika mahir)",
    mainEffect: "Membuka jalur damai, sekutu baru, atau informasi penting tanpa perlu bertarung.",
    tip: "Ceritakan argumen karaktermu ke DM sebelum lempar dadu — kadang DM memberi Advantage!",
  },
  deception: {
    whatIsIt: "Keahlian berbohong, menyamar, dan mengecoh musuh atau penjaga.",
    costAndReset: "Skill CHA · 1d20 + CHA (+ Profisiensi jika mahir)",
    mainEffect: "Mengelabui lawan bicara agar percaya pada cerita palsumu.",
    tip: "Cocok untuk menyusup ke markas musuh tanpa menimbulkan keributan.",
  },
  intimidation: {
    whatIsIt: "Tekanan mental atau ancaman fisik agar lawan gentar dan menuruti maumu.",
    costAndReset: "Skill CHA · 1d20 + CHA (+ Profisiensi jika mahir)",
    mainEffect: "Membuat musuh menyerah, membocorkan rahasia, atau mundur dari konfrontasi.",
    tip: "Efektif pada bandit atau musuh yang sudah terdesak — hati-hati jangan memancing amarah Boss!",
  },
  acrobatics: {
    whatIsIt: "Keseimbangan tubuh untuk melompat lincah, berguling, atau lepas dari cengkeraman.",
    costAndReset: "Skill DEX · 1d20 + DEX (+ Profisiensi jika mahir)",
    mainEffect: "Menjaga keseimbangan di jalan licin/jembatan sempit serta lolos dari Grapple.",
    tip: "Alternatif lincah pengganti Athletics untuk karakter ber-DEX tinggi.",
  },
  arcana: {
    whatIsIt: "Pengetahuan tentang mantra, artefak magis, rune kuno, dan makhluk dimensi lain.",
    costAndReset: "Skill INT · 1d20 + INT (+ Profisiensi jika mahir)",
    mainEffect: "Mengidentifikasi fungsi benda sihir, segel magis, atau kelemahan monster ajaib.",
    tip: "Gunakan saat menemukan lingkaran rune atau benda bercahaya misterius!",
  },
  survival: {
    whatIsIt: "Kemampuan bertahan hidup di alam liar, melacak jejak, dan membaca arah.",
    costAndReset: "Skill WIS · 1d20 + WIS (+ Profisiensi jika mahir)",
    mainEffect: "Melacak jejak monster, mencari jalan di hutan berkabut, dan memprediksi cuaca.",
    tip: "Sangat berguna saat berburu atau mengejar musuh yang kabur ke hutan.",
  },
  medicine: {
    whatIsIt: "Pengetahuan medis untuk memeriksa luka, racun, dan menstabilkan rekan sekarat.",
    costAndReset: "Skill WIS · 1d20 + WIS (+ Profisiensi jika mahir)",
    mainEffect: "Cek Medicine DC 10 dapat menstabilkan teman yang jatuh di 0 HP tanpa Potion/Spell.",
    tip: "Kalau tidak punya Healer's Kit atau spell heal, Medicine bisa menyelamatkan nyawa temanmu!",
  },
  sleight_of_hand: {
    whatIsIt: "Kecekatan jari untuk mencopet, menyembunyikan benda kecil, atau trik tangan.",
    costAndReset: "Skill DEX · 1d20 + DEX (+ Profisiensi jika mahir)",
    mainEffect: "Mengambil kunci/benda dari target atau menukar objek tanpa ketahuan.",
    tip: "Pastikan ada teman yang mengalihkan perhatian target agar peluang berhasil lebih besar.",
  },
};

export function findBeginnerGlossaryCard(
  termOrName: string | null | undefined,
): BeginnerGlossaryCard | null {
  if (!termOrName) return null;
  const k = normalizeLookupKey(termOrName);
  if (!k) return null;
  if (BEGINNER_GLOSSARY_CARDS[k]) return BEGINNER_GLOSSARY_CARDS[k]!;
  // Friendly aliases
  if (k.includes("hunters_mark") || k === "hunter_mark") {
    return BEGINNER_GLOSSARY_CARDS.hunters_mark!;
  }
  if (k.includes("arcane_recovery")) return BEGINNER_GLOSSARY_CARDS.arcane_recovery!;
  if (k.includes("action_surge")) return BEGINNER_GLOSSARY_CARDS.action_surge!;
  if (k.includes("second_wind")) return BEGINNER_GLOSSARY_CARDS.second_wind!;
  if (k.includes("favored_enemy")) return BEGINNER_GLOSSARY_CARDS.favored_enemy!;
  if (k.includes("channel_divinity")) return BEGINNER_GLOSSARY_CARDS.channel_divinity!;
  if (k.includes("wild_shape")) return BEGINNER_GLOSSARY_CARDS.wild_shape!;
  if (k.includes("lay_on_hands")) return BEGINNER_GLOSSARY_CARDS.lay_on_hands!;
  if (k.includes("bardic_inspiration")) return BEGINNER_GLOSSARY_CARDS.bardic_inspiration!;
  if (k.includes("sorcery_point")) return BEGINNER_GLOSSARY_CARDS.sorcery_points!;
  if (k.includes("cunning_action") || k.includes("cunning_dash") || k.includes("cunning_disengage")) {
    return BEGINNER_GLOSSARY_CARDS.cunning_action!;
  }
  if (k.includes("sneak_attack")) return BEGINNER_GLOSSARY_CARDS.sneak_attack!;
  if (k.includes("divine_smite")) return BEGINNER_GLOSSARY_CARDS.divine_smite!;
  if (k.includes("focus_point") || k === "ki_points") return BEGINNER_GLOSSARY_CARDS.focus_points!;
  if (k.includes("rage")) return BEGINNER_GLOSSARY_CARDS.rage!;
  if (k.includes("dodge")) return BEGINNER_GLOSSARY_CARDS.dodging!;
  if (k.includes("dash")) return BEGINNER_GLOSSARY_CARDS.dash!;
  if (k.includes("disengage")) return BEGINNER_GLOSSARY_CARDS.disengage!;
  return null;
}

/**
 * Generates a crisp 4-row beginner guide for ANY Spell (SRD or Homebrew),
 * pairing hand-crafted tips for iconic spells with automatic rule extraction.
 */
export function buildBeginnerSpellGuide(input: {
  name: string;
  slug?: string | null;
  level: number;
  castingTime: string;
  rangeText: string;
  duration?: string | null;
  concentration?: boolean;
  ritual?: boolean;
  description: string;
}): BeginnerGlossaryCard {
  const existing = findBeginnerGlossaryCard(input.slug || input.name);
  if (existing) return existing;

  const profile = classifyCombatSpell({
    name: input.name,
    slug: input.slug,
    level: input.level,
    rangeText: input.rangeText,
    description: input.description,
  });

  const slotLabel =
    input.level === 0
      ? "Cantrip (Gratis)"
      : `1 Spell Slot Lv ${input.level}`;
  const castShort = /bonus/i.test(input.castingTime)
    ? "Bonus Action"
    : /reaction/i.test(input.castingTime)
      ? "Reaction"
      : "1 Aksi";
  const costAndReset = `${slotLabel} · ${castShort}${input.concentration ? " · Concentration" : ""}${input.ritual ? " · Ritual" : ""}`;

  // Concise first sentence for "Apa Ini"
  const cleanFirstSentence =
    input.description
      .replace(/\s+/g, " ")
      .split(/(?<=[.!?])\s+/)[0]
      ?.slice(0, 145)
      .trim() || `Spell ${input.name} untuk mendukung aksi karaktermu.`;

  let mainEffect = profile.effectNoteId || "";
  if (profile.autoHitDarts && profile.diceFormula) {
    mainEffect = `Auto-Hit (tanpa d20 vs AC): ${profile.autoHitDarts}× (${profile.diceFormula}) ${profile.damageType ?? "force"} damage.`;
  } else if (profile.category === "attack" && profile.diceFormula) {
    mainEffect = `Spell Attack vs AC → ${profile.diceFormula} ${profile.damageType ?? ""} damage${profile.appliesCondition ? ` + ${profile.appliesCondition}` : ""}.`.trim();
  } else if (profile.category === "save") {
    const saveTag = profile.saveAbility ? `${profile.saveAbility.toUpperCase()} Save` : "Saving Throw";
    mainEffect = `${saveTag}${profile.diceFormula ? ` → ${profile.diceFormula} ${profile.damageType ?? ""} damage` : ""}${profile.halfOnSave ? " (½ jika lolos)" : ""}${profile.appliesCondition ? ` + ${profile.appliesCondition}` : ""}.`.trim();
  } else if (profile.category === "heal") {
    mainEffect = `Memulihkan ${profile.diceFormula ?? "1d8"}${profile.addsSpellMod ? " + Mod Sihir" : ""} HP target (langsung membangunkan teman yang K.O.).`;
  } else if (!mainEffect) {
    mainEffect = "Memberikan efek buff, perlindungan, atau utilitas taktis.";
  }

  let tip =
    input.level === 0
      ? "Cantrip tidak pernah menghabiskan Spell Slot — aman dipakai berkali-kali setiap giliran!"
      : input.concentration
        ? "Jaga posisi aman! Jika terkena damage, kamu harus lolos CON Save agar efeknya tidak padam."
        : profile.category === "heal"
          ? "Bisa dipakai membangunkan rekan yang HP-nya 0 agar langsung bisa beraksi lagi!"
          : "Perhatikan jarak (sq) target di Battle Map sebelum merapal agar Spell Slot tidak terbuang.";

  if (/magic[\s_-]?missile/i.test(input.name)) {
    tip = "Pasti kena 100% tanpa d20 vs AC — sangat ampuh menghabisi musuh yang AC-nya tinggi atau memutus Concentration caster musuh!";
  } else if (/healing[\s_-]?word/i.test(input.name)) {
    tip = "Cuma pakai Bonus Action & bisa dari jarak jauh — tetap bisa serang atau pakai Cantrip di giliran yang sama!";
  } else if (/cure[\s_-]?wounds/i.test(input.name)) {
    tip = "Jarak sentuh (1 sq) — dekati rekan yang terluka atau K.O. terlebih dahulu sebelum merapal.";
  } else if (/fire[\s_-]?bolt|eldritch[\s_-]?blast/i.test(input.name)) {
    tip = "Cantrip serangan jarak jauh gratis! Hindari berdiri 1 sq di sebelah musuh agar tidak terkena Disadvantage.";
  }

  return {
    whatIsIt: cleanFirstSentence,
    costAndReset,
    mainEffect,
    tip,
  };
}
