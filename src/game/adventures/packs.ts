import type { CampaignDifficulty, CombatantKindEnum } from "@/types/database";
import type {
  DmImprovCheatSheet,
  LocalizedText,
  StoryScene,
} from "./story-parser";
import {
  BENTENG_BARA_IMPROV,
  BENTENG_BARA_SCENES,
  MAKAM_KSATRIA_IMPROV,
  MAKAM_KSATRIA_SCENES,
  MERCUSUAR_KABUT_IMPROV,
  MERCUSUAR_KABUT_SCENES,
} from "./story-scripts";

export interface AdventurePackLocation {
  slug: string;
  name: string;
  locationType:
    | "continent"
    | "kingdom"
    | "region"
    | "city"
    | "town"
    | "village"
    | "dungeon"
    | "tavern"
    | "landmark"
    | "wilderness"
    | "plane";
  parentSlug?: string;
  summary: string;
  lore: string;
  mapX: number;
  mapY: number;
  isDmOnly?: boolean;
}

export interface AdventurePackFaction {
  slug: string;
  name: string;
  hqLocationSlug?: string;
  alignment: string;
  standing: "allied" | "friendly" | "neutral" | "wary" | "hostile";
  goals: string;
  description: string;
  isDmOnly?: boolean;
}

export interface AdventurePackNpc {
  slug: string;
  name: string;
  titleRole: string;
  species: string;
  alignment: string;
  disposition: "ally" | "friendly" | "neutral" | "suspicious" | "hostile" | "deceased";
  locationSlug?: string;
  factionSlug?: string;
  appearance: string;
  personality: string;
  /** Kalimat khas / dialog ikonik NPC saat pertama kali bertemu party */
  catchphrase: LocalizedText;
  motivation: string;
  isDmOnly?: boolean;
  dmSecrets: string;
  dmPlotHooks: string;
  dmStatblockNotes: string;
}

export interface AdventurePackQuest {
  title: string;
  summary: string;
  status: "available" | "active";
  priority: "main" | "side" | "urgent";
  rewardSummary: string;
  questGiverSlug?: string;
  locationSlug?: string;
  isDmOnly?: boolean;
  objectives: string[];
}

export interface AdventurePackCombatant {
  name: string;
  kind: CombatantKindEnum;
  initiative: number;
  dexTiebreaker: number;
  armorClass: number;
  hpMax: number;
  movementMax: number;
  isHidden?: boolean;
  isBoss?: boolean;
  notes: string;
}

export interface AdventurePackEncounter {
  name: string;
  description: string;
  isMiniBossEncounter?: boolean;
  isBossEncounter?: boolean;
  combatants: AdventurePackCombatant[];
}

export interface AdventurePackTimelineEvent {
  inWorldDate: string;
  title: string;
  description: string;
  isDmOnly?: boolean;
}

export interface AdventurePack {
  id: string;
  title: string;
  titleLocalized: LocalizedText;
  subtitle: string;
  subtitleLocalized: LocalizedText;
  setting: string;
  settingLocalized: LocalizedText;
  levelRange: string;
  difficulty: CampaignDifficulty;
  durationEstimate: string;
  durationLocalized: LocalizedText;
  themeTags: string[];
  worldMapPath: string;
  bossName: string;
  bossSummary: string;
  bossSummaryLocalized: LocalizedText;
  hookSummary: string;
  hookLocalized: LocalizedText;
  dmGuideTitle: string;
  dmGuideContent: string;
  openingSession: {
    title: string;
    locationSummary: string;
    recap: string;
    events: string[];
    dmPrivateNotes: string;
  };
  locations: AdventurePackLocation[];
  factions: AdventurePackFaction[];
  npcs: AdventurePackNpc[];
  quests: AdventurePackQuest[];
  encounters: AdventurePackEncounter[];
  timeline: AdventurePackTimelineEvent[];
  storyScenes: StoryScene[];
  improvCheatSheet: DmImprovCheatSheet;
}

export const ADVENTURE_PACKS: readonly AdventurePack[] = [
  // =========================================================================
  // PAKET 1: MAKAM KSATRIA TERLUPAKAN (Level 1–2 · Pemula / One-Shot)
  // =========================================================================
  {
    id: "makam-ksatria-terlupakan",
    title: "Makam Ksatria Terlupakan",
    titleLocalized: {
      id: "Makam Ksatria Terlupakan",
      en: "Tomb of the Forgotten Knight",
    },
    subtitle: "Petualangan Pemula / One-Shot — Dungeon Ringkas, Teka-Teki & Pilihan Damai",
    subtitleLocalized: {
      id: "Petualangan Pemula / One-Shot — Dungeon Ringkas, Teka-Teki & Pilihan Damai",
      en: "Beginner One-Shot — Compact Crypt, Puzzles & Peaceful or Combat Climax",
    },
    setting: "Lembah Batu Kelabu",
    settingLocalized: { id: "Lembah Batu Kelabu", en: "Greyrock Valley" },
    levelRange: "Level 1–2",
    difficulty: "casual",
    durationEstimate: "1–2 Sesi (3–5 Jam)",
    durationLocalized: { id: "1–2 Sesi (3–5 Jam)", en: "1–2 Sessions (3–5 Hours)" },
    themeTags: ["Pemula", "One-Shot", "Makam Kuno", "Undead"],
    worldMapPath: "/maps/menara-obsidian.jpg",
    bossName: "Sir Aldren, Ksatria Hampa",
    bossSummary: "Arwah ksatria penjaga lembah yang bangkit marah setelah relik Cawan Sumpahnya dijarah pencuri makam.",
    bossSummaryLocalized: {
      id: "Arwah ksatria penjaga lembah yang bangkit marah setelah relik Cawan Sumpahnya dijarah pencuri makam.",
      en: "A noble knight's spirit awakened in wrath after grave robbers stole his sacred Oath Chalice.",
    },
    hookSummary:
      "Tadi malam lonceng kapel Lembah Kelabu berbunyi sendiri dan gerbang Makam Sir Aldren terbuka. Penjaga gerbang ketakutan sementara adiknya yang bekerja sebagai penggali kubur tak kunjung keluar dari ruang bawah tanah.",
    hookLocalized: {
      id: "Tadi malam lonceng kapel Lembah Kelabu berbunyi sendiri dan gerbang Makam Sir Aldren terbuka. Penjaga gerbang ketakutan sementara adiknya yang bekerja sebagai penggali kubur tak kunjung keluar dari ruang bawah tanah.",
      en: "Last night the Greyrock chapel bell tolled on its own and Sir Aldren's barrow gate stood unsealed. The watchman is terrified while his gravedigger brother has vanished inside the crypt.",
    },
    dmGuideTitle: "Panduan DM: Makam Ksatria Terlupakan (3 Babak)",
    dmGuideContent: `RINGKASAN ALUR 3 BABAK — MAKAM KSATRIA TERLUPAKAN (Level 1–2)
---
BABAK 1 — GERBANG MAKAM LEMBAH KELABU
• Mulai saat party tiba di gapura makam dan bertemu Garan si Penjaga Gerbang.
• Garan cemas karena adiknya (Toby) belum kembali sejak senja. Periksa Prasasti Perisai Retak untuk menemukan semboyan Ordo: "Baja Patah, Sumpah Abadi".

BABAK 2 — LORONG BAWAH TANAH & RUANG RELIK
• Party menghadapi Pintu Besi Terkunci (jebakan jarum DC 12 Investigation, buka kunci DC 13 Sleight of Hand, dobrak DC 14 Athletics) dan Peti Berdebu berisi Ramuan Penyembuh + Belati Perak.
• Jalankan Encounter 1 (Penjaga Lorong Makam) lalu Mini-Boss (Vexen si Pencuri Makam & Kerangka Kapten) untuk membebaskan Toby.

BABAK 3 — KLIMAKS RUANG SARKOFAGUS SIR ALDREN
• Sir Aldren (AC 15, HP 38) mengira party adalah pencuri makam.
• Pemain bisa menenangkannya secara damai (mengembalikan Cawan Sumpah + Persuasion DC 14, Advantage jika tahu semboyan Ordo) ATAU bertarung terhormat melawan BOSS!

HADIAH PENUTUP
• 200 GP dari Kepala Desa, Pedang Panjang +1 "Cahaya Lembah", dan kenaikan level ke Level 2.`,
    openingSession: {
      title: "Gema Zirah di Lembah Batu Kelabu",
      locationSummary: "Desa Batu Kelabu & Gerbang Makam Sir Aldren",
      recap:
        "Hujan rintik turun saat Kepala Desa meminta bantuan para petualang menyelidiki suara zirah dari Makam Sir Aldren dan menemukan Toby yang hilang di dalamnya.",
      events: [
        "Suara baja bergemerincing terdengar dari bawah Makam Sir Aldren",
        "Garan memohon bantuan party di depan gapura berlumut",
      ],
      dmPrivateNotes:
        "Buka tab Panduan Cerita (DM-Only) di halaman Campaign untuk membaca naskah Read-Aloud dan klik teks bergaris bawah saat pemain berinteraksi!",
    },
    locations: [
      {
        slug: "desa-batu-kelabu",
        name: "Desa Batu Kelabu",
        locationType: "village",
        summary: "Desa pegunungan mungil yang tenang, terkenal dengan kapel tua dan penginapan hangat.",
        lore: "Warga menghormati legenda Sir Aldren yang gugur membela lembah dua abad silam.",
        mapX: 24,
        mapY: 72,
      },
      {
        slug: "gerbang-makam-kelabu",
        name: "Gerbang Makam Lembah Kelabu",
        locationType: "landmark",
        summary: "Gapura batu berlumut dengan pahatan pedang patah yang dijaga Garan.",
        lore: "Di pilar kirinya terukir Prasasti Perisai Retak berisi semboyan Ordo Perisai Perak.",
        mapX: 35,
        mapY: 48,
      },
      {
        slug: "lorong-koridor-relik",
        name: "Lorong Koridor & Ruang Relik",
        locationType: "dungeon",
        summary: "Koridor bawah tanah lembap dengan pintu besi berjebakan dan peti perbekalan ordo.",
        lore: "Pintu besinya dipasangi kawat jebakan jarum; peti berdebu menyimpan Belati Perak di dasar palsunya.",
        mapX: 60,
        mapY: 66,
      },
      {
        slug: "ruang-kapel-bawah",
        name: "Ruang Kapel Peristirahatan",
        locationType: "dungeon",
        summary: "Aula berplafon rendah tempat Toby bersembunyi dari Vexen si pencuri makam.",
        lore: "Diterangi lilin ungu milik pencuri makam yang memicu kebangkitan kerangka penjaga.",
        mapX: 82,
        mapY: 54,
      },
      {
        slug: "ruang-sarkofagus-aldren",
        name: "Ruang Sarkofagus Sir Aldren",
        locationType: "dungeon",
        summary: "Kubah marmer megah dengan sarkofagus terbuka dan altar Cawan Sumpah Perak.",
        lore: "Tempat persemayaman terakhir Sir Aldren. Mengembalikan Cawan Sumpah ke altar meredam kutukan makam.",
        mapX: 67,
        mapY: 26,
      },
    ],
    factions: [
      {
        slug: "warga-lembah-kelabu",
        name: "Dewan Desa Batu Kelabu",
        hqLocationSlug: "desa-batu-kelabu",
        alignment: "Lawful Good",
        standing: "friendly",
        goals: "Menjaga kedamaian desa dan menghormati peristirahatan terakhir pahlawan lembah.",
        description: "Komunitas petani dan penambang batu yang dipimpin Kepala Desa Mira.",
      },
      {
        slug: "pencuri-lilin-ungu",
        name: "Komplotan Pencuri Lilin Ungu",
        hqLocationSlug: "ruang-kapel-bawah",
        alignment: "Chaotic Evil",
        standing: "hostile",
        goals: "Menjarah relik suci dari makam bangsawan untuk dijual ke pasar gelap.",
        description: "Kelompok perampok makam oportunis pimpinan Vexen si Serakah.",
        isDmOnly: true,
      },
    ],
    npcs: [
      {
        slug: "garan-penjaga",
        name: "Garan si Penjaga Gerbang",
        titleRole: "Penjaga Makam Desa",
        species: "Human",
        alignment: "Lawful Good",
        disposition: "friendly",
        locationSlug: "gerbang-makam-kelabu",
        factionSlug: "warga-lembah-kelabu",
        appearance: "Pria paruh baya berjubah wol basah, memegang tombak berkarat dan lentera minyak.",
        personality: "Gugup tapi berhati tulus; sangat menyayangi adiknya. Dialog khas: “Kalau tulang mulai berbunyi di bawah sana, orang waras memilih pulang minum teh hangat!”",
        catchphrase: {
          id: "“Kalau tulang mulai berbunyi di bawah sana, orang waras memilih pulang minum teh hangat!”",
          en: "“When bones start rattling down there, sensible folk go home for hot tea!”",
        },
        motivation: "Menyelamatkan adiknya Toby yang hilang di dalam makam.",
        dmSecrets: "Ia lupa mengunci rantai samping makam tadi sore sehingga pencuri makam bisa masuk.",
        dmPlotHooks: "Bisa memberi Kunci Gudang Samping + petunjuk jebakan panah jika dibujuk dengan baik (Persuasion DC 11).",
        dmStatblockNotes: "Guard ringan: AC 13, HP 11, Tombak +3 (1d6+1).",
      },
      {
        slug: "toby-penggali",
        name: "Toby si Penggali Kubur",
        titleRole: "Adik Garan (Sandera)",
        species: "Human",
        alignment: "Neutral Good",
        disposition: "ally",
        locationSlug: "ruang-kapel-bawah",
        factionSlug: "warga-lembah-kelabu",
        appearance: "Pemuda berkemeja lumpur, membawa sekop kecil dan tas kulit robek.",
        personality: "Cerdik namun penakut. Dialog khas: “Sst! Jangan berisik, orang berjubah hitam itu masih mencari sesuatu di ruang dalam!”",
        catchphrase: {
          id: "“Sst! Jangan berisik, orang berjubah hitam itu masih mencari sesuatu di ruang dalam!”",
          en: "“Shh! Keep quiet, that hooded looter is still rummaging in the inner vault!”",
        },
        motivation: "Keluar hidup-hidup dari makam dan kembali ke kakaknya.",
        dmSecrets: "Ia melihat Vexen menjatuhkan Cawan Sumpah di Ruang Sarkofagus saat arwah Sir Aldren bangkit.",
        dmPlotHooks: "Memberikan 1 Ramuan Penyembuh dan bocoran cara menenangkan Sir Aldren.",
        dmStatblockNotes: "Commoner: AC 10, HP 6.",
      },
      {
        slug: "vexen-pencuri",
        name: "Vexen si Pencuri Makam",
        titleRole: "Pencuri Relik (MINI-BOSS)",
        species: "Tiefling",
        alignment: "Chaotic Evil",
        disposition: "hostile",
        locationSlug: "ruang-kapel-bawah",
        factionSlug: "pencuri-lilin-ungu",
        appearance: "Jubah hitam berlumpur, kantong pinggang penuh koin curian, dua belati bergerigi.",
        personality: "Licik, serakah, cepat panik bila terdesak. Dialog khas: “Siapa cepat dia dapat — orang mati tidak butuh cawan perak!”",
        catchphrase: {
          id: "“Siapa cepat dia dapat — orang mati tidak butuh cawan perak!”",
          en: "“Finders keepers — dead men have no use for silver chalices!”",
        },
        motivation: "Melarikan diri membawa emas makam sebelum arwah ksatria menangkapnya.",
        isDmOnly: true,
        dmSecrets: "Dialah yang mencongkel sarkofagus Sir Aldren dan membangunkan seluruh kerangka.",
        dmPlotHooks: "Jika HP turun di bawah 8, ia menyerah dan membocorkan lokasi Cawan Sumpah.",
        dmStatblockNotes: "MINI-BOSS CR 1: AC 14, HP 24, 2× Belati (+5, 1d4+3), Sneak Attack +1d6.",
      },
      {
        slug: "sir-aldren",
        name: "Sir Aldren, Ksatria Hampa",
        titleRole: "Arwah Penjaga Makam (BOSS)",
        species: "Undead (Armored Spirit)",
        alignment: "Lawful Neutral",
        disposition: "suspicious",
        locationSlug: "ruang-sarkofagus-aldren",
        appearance: "Zirah pelat perak retak berpendar biru dingin dengan pedang panjang berkabut.",
        personality: "Berwibawa, terhormat, murka pada penjarah. Dialog khas: “Baja boleh berkarat, namun sumpah penjaga tidak pernah mati!”",
        catchphrase: {
          id: "“Baja boleh berkarat, namun sumpah penjaga tidak pernah mati!”",
          en: "“Steel may rust, yet a warden's oath never dies!”",
        },
        motivation: "Mengembalikan Cawan Sumpah ke altar dan mengusir penjarah makam.",
        isDmOnly: true,
        dmSecrets: "Ia tidak benar-benar jahat — bila Cawan Sumpah dikembalikan dan semboyan 'Baja Patah, Sumpah Abadi' diucapkan, ia langsung damai!",
        dmPlotHooks: "Menghadiahkan Pedang Panjang +1 'Cahaya Lembah' kepada party yang terhormat.",
        dmStatblockNotes: "BOSS CR 2: AC 15, HP 38, Pedang Panjang (+5, 1d8+3 + 1d4 cold). Tidak menyerang target yang sudah tumbang.",
      },
    ],
    quests: [
      {
        title: "Tenangkan Makam Sir Aldren",
        summary:
          "Selidiki kebangkitan mayat hidup di Makam Lembah Kelabu, temukan biang keladinya, dan kembalikan Cawan Sumpah Perak ke altar.",
        status: "active",
        priority: "main",
        rewardSummary: "200 GP + Pedang Panjang +1 'Cahaya Lembah'",
        questGiverSlug: "garan-penjaga",
        locationSlug: "ruang-sarkofagus-aldren",
        objectives: [
          "Masuk ke Makam Lembah Kelabu dan lewati Pintu Besi Terkunci",
          "Hentikan Vexen si Pencuri Makam di Ruang Kapel",
          "Kembalikan Cawan Sumpah atau hadapi Ksatria Hampa Sir Aldren",
        ],
      },
      {
        title: "Selamatkan Toby di Ruang Bawah Tanah",
        summary:
          "Adik Garan terjebak di dalam makam saat mayat hidup bangkit. Temukan dan antar ia keluar dengan selamat.",
        status: "available",
        priority: "urgent",
        rewardSummary: "80 GP + 1 Ramuan Penyembuh + Reputasi Desa",
        questGiverSlug: "garan-penjaga",
        locationSlug: "ruang-kapel-bawah",
        objectives: [
          "Temukan tempat persembunyian Toby di balik pilar Kapel",
          "Kawal Toby keluar dengan aman atau pastikan jalurnya bersih",
        ],
      },
      {
        title: "Misteri Semboyan Perisai Perak",
        summary:
          "Pelajari sejarah Ordo Perisai Perak di gerbang dan ruang relik untuk mengungkap cara damai menenangkan arwah ksatria.",
        status: "available",
        priority: "side",
        rewardSummary: "Belati Perak + Advantage Diplomasi Boss",
        locationSlug: "lorong-koridor-relik",
        objectives: [
          "Periksa Prasasti Perisai Retak di gerbang",
          "Bongkar dasar palsu Peti Berdebu di Ruang Relik",
        ],
      },
    ],
    encounters: [
      {
        name: "Penjaga Lorong Makam",
        description:
          "Kerangka prajurit tua bangkit saat Pintu Besi dibuka di ujung lorong lembap.",
        combatants: [
          {
            name: "Kerangka Penjaga #1",
            kind: "monster",
            initiative: 13,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 13,
            movementMax: 30,
            notes: "Rentan terhadap damage Bludgeoning. Pedang pendek +4 (1d6+2).",
          },
          {
            name: "Kerangka Penjaga #2",
            kind: "monster",
            initiative: 11,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 13,
            movementMax: 30,
            notes: "Menggunakan busur pendek +4 (1d6+2) dari balik pilar.",
          },
          {
            name: "Tikus Makam Raksasa",
            kind: "monster",
            initiative: 14,
            dexTiebreaker: 2,
            armorClass: 12,
            hpMax: 9,
            movementMax: 30,
            notes: "Pack Tactics: Advantage jika ada sekutu dalam 5 kaki dari target.",
          },
        ],
      },
      {
        name: "MINI-BOSS: Vexen si Pencuri Makam",
        description:
          "Vexen terjebak di Ruang Kapel dan menyuruh dua preman bayarannya menghadang party agar ia bisa kabur membawa jarahan!",
        isMiniBossEncounter: true,
        combatants: [
          {
            name: "Vexen si Pencuri Makam (MINI-BOSS)",
            kind: "monster",
            initiative: 16,
            dexTiebreaker: 3,
            armorClass: 14,
            hpMax: 24,
            movementMax: 30,
            notes: "2× Belati (+5, 1d4+3). Menyerah bila HP ≤ 8 dan membocorkan lokasi Cawan Sumpah.",
          },
          {
            name: "Preman Lilin Ungu #1",
            kind: "monster",
            initiative: 12,
            dexTiebreaker: 1,
            armorClass: 12,
            hpMax: 14,
            movementMax: 30,
            notes: "Gada kayu +3 (1d6+1).",
          },
          {
            name: "Preman Lilin Ungu #2",
            kind: "monster",
            initiative: 9,
            dexTiebreaker: 1,
            armorClass: 12,
            hpMax: 14,
            movementMax: 30,
            notes: "Panah ringan +3 (1d8+1).",
          },
        ],
      },
      {
        name: "BOSS: Ksatria Hampa Sir Aldren",
        description:
          "Pertarungan puncak di Ruang Sarkofagus! Mengembalikan Cawan Sumpah Perak ke altar langsung merontokkan kedua Kerangka Pengawal.",
        isBossEncounter: true,
        combatants: [
          {
            name: "Sir Aldren, Ksatria Hampa (BOSS)",
            kind: "monster",
            initiative: 15,
            dexTiebreaker: 1,
            armorClass: 15,
            hpMax: 38,
            movementMax: 30,
            isBoss: true,
            notes: "Pedang Panjang (+5, 1d8+3 + 1d4 cold). Dapat ditenangkan secara damai dengan Cawan Sumpah + Persuasion DC 14!",
          },
          {
            name: "Kerangka Pengawal Perisai #1",
            kind: "monster",
            initiative: 11,
            dexTiebreaker: 2,
            armorClass: 14,
            hpMax: 13,
            movementMax: 30,
            notes: "Langsung hancur menjadi debu jika Cawan Sumpah diletakkan di altar.",
          },
          {
            name: "Kerangka Pengawal Perisai #2",
            kind: "monster",
            initiative: 8,
            dexTiebreaker: 2,
            armorClass: 14,
            hpMax: 13,
            movementMax: 30,
            notes: "Langsung hancur menjadi debu jika Cawan Sumpah diletakkan di altar.",
          },
        ],
      },
    ],
    timeline: [
      {
        inWorldDate: "Kemarin Malam · Tengah Malam",
        title: "Penjarahan Makam Sir Aldren",
        description: "Komplotan Vexen membongkar sarkofagus dan mencuri Cawan Sumpah Perak.",
      },
      {
        inWorldDate: "Hari Ini · Fajar Berkabut",
        title: "Party Tiba di Gerbang Makam",
        description: "Penyelidikan makam dan upaya penyelamatan Toby dimulai.",
      },
    ],
    storyScenes: MAKAM_KSATRIA_SCENES,
    improvCheatSheet: MAKAM_KSATRIA_IMPROV,
  },

  // =========================================================================
  // PAKET 2: MERCUSUAR KABUT KELAM (Level 3–4 · Misteri & Investigasi)
  // =========================================================================
  {
    id: "mercusuar-kabut-kelam",
    title: "Mercusuar Kabut Kelam",
    titleLocalized: {
      id: "Mercusuar Kabut Kelam",
      en: "Lighthouse of the Dark Mist",
    },
    subtitle: "Misteri Pesisir, Investigasi Kapal Hilang & Ritual Lentera Arwah",
    subtitleLocalized: {
      id: "Misteri Pesisir, Investigasi Kapal Hilang & Ritual Lentera Arwah",
      en: "Coastal Mystery, Missing Ship Investigation & Soul Lantern Ritual",
    },
    setting: "Pesisir Tanjung Kelabu",
    settingLocalized: { id: "Pesisir Tanjung Kelabu", en: "Greycape Coast" },
    levelRange: "Level 3–4",
    difficulty: "standard",
    durationEstimate: "2–3 Sesi (6–9 Jam)",
    durationLocalized: { id: "2–3 Sesi (6–9 Jam)", en: "2–3 Sessions (6–9 Hours)" },
    themeTags: ["Misteri", "Investigasi", "Undead Laut", "Pesisir"],
    worldMapPath: "/maps/benteng-kabut-abu.jpg",
    bossName: "Pendeta Kabut Malrik",
    bossSummary: "Mantan penjaga mercusuar berjubah garam laut yang menyalakan Lentera Arwah hijau untuk memanggil armada tenggelam.",
    bossSummaryLocalized: {
      id: "Mantan penjaga mercusuar berjubah garam laut yang menyalakan Lentera Arwah hijau untuk memanggil armada tenggelam.",
      en: "A former lighthouse keeper turned sea-necromancer fueling a green Soul Lantern to raise drowned crews.",
    },
    hookSummary:
      "Tujuh malam berturut-turut kabut ungu-kelabu melumpuhkan Pelabuhan Tanjung Kelabu. Kapal dagang 'Bintang Utara' terdampar kosong tanpa awak sementara api Mercusuar Tanjung menyala ungu mengerikan.",
    hookLocalized: {
      id: "Tujuh malam berturut-turut kabut ungu-kelabu melumpuhkan Pelabuhan Tanjung Kelabu. Kapal dagang 'Bintang Utara' terdampar kosong tanpa awak sementara api Mercusuar Tanjung menyala ungu mengerikan.",
      en: "For seven nights a violet-grey mist has paralyzed Greycape Harbor. The merchant ship 'Northstar' drifted in empty while the Reef Lighthouse beacon burns an eerie violet.",
    },
    dmGuideTitle: "Panduan DM: Mercusuar Kabut Kelam (3 Babak)",
    dmGuideContent: `RINGKASAN ALUR 3 BABAK — MERCUSUAR KABUT KELAM (Level 3–4)
---
BABAK 1 — DERMAGA TANJUNG KELABU
• Party menemui Kapten Bram dan menyelidiki kapal kosong "Bintang Utara".
• Clue kunci: Kunci Sel Perunggu di kabin + residu sihir Necromancy laut + tragedi keluarga mantan penjaga mercusuar Malrik.

BABAK 2 — GUA AIR SURUT & JALUR PENYELUNDUP
• Party bernegosiasi dengan Raka si Penyelundup untuk mengakses terowongan bawah mercusuar.
• Hadapi Encounter 1 (Sergapan Pengintai Kabut) dan Mini-Boss (Kapten Tenggelam & Penjaga Sel) demi membebaskan awak kapal.

BABAK 3 — KLIMAKS PUNCAK MERCUSUAR
• Pendeta Kabut Malrik (AC 14, HP 58) menjaga Lentera Arwah Hijau (AC 12, HP 18) yang memulihkan 6 HP semua Undead di Init 20!
• Hancurkan Lentera Arwah untuk memecah kabut dan melemahkan Malrik.

HADIAH PENUTUP
• 500 GP (+150 GP jika adik Bram selamat), Lentera Penyingkap (Lantern of Revealing), dan naik ke Level 4.`,
    openingSession: {
      title: "Malam Ketika Api Mercusuar Berubah Ungu",
      locationSummary: "Pelabuhan Tanjung Kelabu & Kapal Bintang Utara",
      recap:
        "Kapten Bram menyewa party untuk menyelidiki kapal dagang Bintang Utara yang kembali kosong serta memadamkan api ungu di Mercusuar Tanjung.",
      events: [
        "Kabut beraroma garam dan ozon melumpuhkan pelabuhan",
        "Kapten Bram menawarkan 500 GP untuk membongkar misteri Mercusuar",
      ],
      dmPrivateNotes:
        "Buka tab Panduan Cerita (DM-Only) untuk menjalankan investigasi dermaga dengan teks interaktif bergaris bawah!",
    },
    locations: [
      {
        slug: "pelabuhan-tanjung-kelabu",
        name: "Pelabuhan Tanjung Kelabu",
        locationType: "city",
        summary: "Kota pelabuhan kayu yang lumpuh diselimuti kabut dingin beraroma garam busuk.",
        lore: "Dipimpin Kapten Bram. Kapal kosong Bintang Utara bersandar di dermaga utara.",
        mapX: 31,
        mapY: 64,
      },
      {
        slug: "mercusuar-tanjung-kelam",
        name: "Mercusuar Tanjung Kelam",
        locationType: "dungeon",
        summary: "Menara batu tinggi di karang utara yang api puncaknya menyala ungu-hijau mengerikan.",
        lore: "Ruang puncaknya menyimpan Lentera Arwah yang mengendalikan kabut seluruh teluk.",
        mapX: 83,
        mapY: 20,
      },
      {
        slug: "hutan-pinus-berkabut",
        name: "Hutan Pinus Berkabut",
        locationType: "wilderness",
        summary: "Jalur darat menuju tebing mercusuar dengan jarak pandang terbatas 30 kaki.",
        lore: "Dipenuhi patroli kultis garam dan pelaut tenggelam yang berkeliaran.",
        mapX: 52,
        mapY: 43,
      },
      {
        slug: "gua-air-surut",
        name: "Gua Pantai Air Surut",
        locationType: "dungeon",
        summary: "Gua kapur penuh bangkai perahu dan markas rahasia Raka si Penyelundup.",
        lore: "Menyimpan lorong rahasia langsung ke ruang sel penjara di dasar mercusuar.",
        mapX: 73,
        mapY: 63,
      },
      {
        slug: "pulau-karang-lentera",
        name: "Karang Sinyal Selatan",
        locationType: "landmark",
        summary: "Batu karang bekas pos jaga tua tempat kapal Bintang Utara terakhir kali terlihat.",
        lore: "Terdapat sisa pelampung pecah dan simbol sabit milik Kultus Lentera Garam.",
        mapX: 19,
        mapY: 22,
      },
    ],
    factions: [
      {
        slug: "penjaga-pelabuhan",
        name: "Penjaga Pelabuhan Tanjung Kelabu",
        hqLocationSlug: "pelabuhan-tanjung-kelabu",
        alignment: "Lawful Good",
        standing: "friendly",
        goals: "Memulihkan jalur pelayaran dan menyelamatkan awak kapal Bintang Utara.",
        description: "Milisi laut kecil pimpinan Kapten Bram yang kekurangan tenaga.",
      },
      {
        slug: "kultus-lentera-garam",
        name: "Kultus Lentera Garam",
        hqLocationSlug: "mercusuar-tanjung-kelam",
        alignment: "Neutral Evil",
        standing: "hostile",
        goals: "Menenggelamkan kapal dagang serakah dan menyelimuti teluk dalam kabut abadi.",
        description: "Pengikut fanatik Pendeta Kabut Malrik di puncak mercusuar.",
        isDmOnly: true,
      },
    ],
    npcs: [
      {
        slug: "kapten-bram",
        name: "Kapten Dermaga Bram",
        titleRole: "Kepala Pelabuhan",
        species: "Dwarf",
        alignment: "Lawful Good",
        disposition: "ally",
        locationSlug: "pelabuhan-tanjung-kelabu",
        factionSlug: "penjaga-pelabuhan",
        appearance: "Jenggot kelabu kepang dua, jas hujan kulit tebal dengan lencana jangkar emas.",
        personality: "Tegas, peduli pada anak buah. Dialog khas: “Angin boleh berubah, tapi pelaut tidak pernah meninggalkan rekannya di kabut!”",
        catchphrase: {
          id: "“Angin boleh berubah, tapi pelaut tidak pernah meninggalkan rekannya di kabut!”",
          en: "“Winds may shift, but a sailor never leaves kin lost in the fog!”",
        },
        motivation: "Menyelamatkan adiknya (nakhoda Bintang Utara) sebelum badai datang.",
        dmSecrets: "Adiknya disekap hidup-hidup di ruang bawah tanah mercusuar; ia siap menambah bonus 150 GP.",
        dmPlotHooks: "Meminjamkan perahu dayung dan 2 Ramuan Penyembuh jika dibujuk.",
        dmStatblockNotes: "Veteran: AC 15, HP 38, Kapak +5 (1d8+3).",
      },
      {
        slug: "tabib-elowen",
        name: "Tabib Elowen",
        titleRole: "Peramu Herbal Pelabuhan",
        species: "Elf",
        alignment: "Neutral Good",
        disposition: "friendly",
        locationSlug: "pelabuhan-tanjung-kelabu",
        appearance: "Jubah hijau lumut dengan tas penuh botol ramuan dan catatan medis.",
        personality: "Tenang dan teliti. Dialog khas: “Kabut ini bukan cuaca biasa — ia berbau nadi orang mati.”",
        catchphrase: {
          id: "“Kabut ini bukan cuaca biasa — ia berbau nadi orang mati.”",
          en: "“This fog is no natural weather — it smells of dead men's breath.”",
        },
        motivation: "Menghentikan wabah demam kabut di dermaga.",
        dmSecrets: "Ia merawat Malrik 5 tahun lalu dan tahu bahwa dendam Malrik dipicu keserakahan Dewan Dagang.",
        dmPlotHooks: "Menjual Potion of Healing diskon 40 GP dan menjelaskan kelemahan Undead terhadap damage Radiant.",
        dmStatblockNotes: "Druid Lv 3 (pendukung non-tempur).",
      },
      {
        slug: "raka-penyelundup",
        name: "Raka si Penyelundup",
        titleRole: "Pemandu Gelap Gua Air Surut",
        species: "Halfling",
        alignment: "Chaotic Neutral",
        disposition: "suspicious",
        locationSlug: "gua-air-surut",
        appearance: "Mantel kulit asin, selalu memutar koin perak di sela jari.",
        personality: "Cerdik dan licin tapi takut hantu. Dialog khas: “Semua informasi ada harganya, bos — kecuali yang bikin aku ikut dimakan hantu!”",
        catchphrase: {
          id: "“Semua informasi ada harganya, bos — kecuali yang bikin aku ikut dimakan hantu!”",
          en: "“Every secret has a price, boss — except the ones that get me eaten by ghosts!”",
        },
        motivation: "Menyelamatkan stok barangnya dan lepas dari ancaman kultis.",
        dmSecrets: "Ia tidak sengaja menyelundupkan peti Lentera Arwah milik Malrik 2 minggu lalu.",
        dmPlotHooks: "Memberi kata sandi pintu bawah mercusuar ('Garam Menagih Janji') dan Belati Perak.",
        dmStatblockNotes: "Spy: AC 13, HP 27, Sneak Attack +2d6.",
      },
      {
        slug: "pendeta-malrik",
        name: "Pendeta Kabut Malrik",
        titleRole: "Pemimpin Kultus Lentera Garam (BOSS)",
        species: "Human",
        alignment: "Neutral Evil",
        disposition: "hostile",
        locationSlug: "mercusuar-tanjung-kelam",
        factionSlug: "kultus-lentera-garam",
        appearance: "Jubah berkerak garam laut, topeng perunggu retak, tongkat lentera hijau.",
        personality: "Fanatik namun menyimpan luka dalam. Dialog khas: “Ketika badai menelan darah dagingku, tak satu pun lonceng pelabuhan berbunyi untuk mereka!”",
        catchphrase: {
          id: "“Ketika badai menelan darah dagingku, tak satu pun lonceng pelabuhan berbunyi untuk mereka!”",
          en: "“When the storm swallowed my blood and kin, not a single harbor bell rang for them!”",
        },
        motivation: "Menyelesaikan ritual Lentera Arwah untuk menghukum pelabuhan.",
        isDmOnly: true,
        dmSecrets: "Jika party menunjukkan empati tulus pada tragedi keluarganya (Persuasion DC 15), ia tertegun 1 ronde penuh.",
        dmPlotHooks: "Menjaga Lentera Arwah di puncak menara.",
        dmStatblockNotes: "BOSS CR 4: AC 14, HP 58, Spell DC 14 (Ray of Sickness, Hold Person, Call Lightning ringan). Lentera Arwah: AC 12, HP 18.",
      },
    ],
    quests: [
      {
        title: "Padamkan Api Ungu Mercusuar",
        summary:
          "Ungkap misteri kabut supranatural di Tanjung Kelabu, susupi Mercusuar Tanjung Kelam, dan hancurkan Lentera Arwah milik Malrik.",
        status: "active",
        priority: "main",
        rewardSummary: "500 GP + Lentera Penyingkap (Lantern of Revealing)",
        questGiverSlug: "kapten-bram",
        locationSlug: "mercusuar-tanjung-kelam",
        objectives: [
          "Periksa Kapal Bintang Utara untuk menemukan petunjuk awal",
          "Temukan jalur rahasia melalui Gua Air Surut atau Hutan Pinus",
          "Hancurkan Lentera Arwah & kalahkan Pendeta Kabut Malrik",
        ],
      },
      {
        title: "Selamatkan Awak Bintang Utara",
        summary:
          "Adik Kapten Bram dan awak kapal masih hidup dan disekap di ruang sel dasar mercusuar sebelum dijadikan tumbal ritual.",
        status: "available",
        priority: "urgent",
        rewardSummary: "150 GP Bonus + 2 Ramuan Penyembuh Besar",
        questGiverSlug: "kapten-bram",
        locationSlug: "mercusuar-tanjung-kelam",
        objectives: [
          "Kalahkan Penjaga Sel di ruang bawah mercusuar",
          "Buka sel penjara dan evakuasi awak Bintang Utara ke perahu",
        ],
      },
      {
        title: "Kesepakatan dengan Raka",
        summary:
          "Dapatkan peta jalur rahasia dan kata sandi ruang bawah mercusuar dari Raka si Penyelundup di Gua Air Surut.",
        status: "available",
        priority: "side",
        rewardSummary: "Belati Perak + Kata Sandi Pintu Rahasia",
        questGiverSlug: "raka-penyelundup",
        locationSlug: "gua-air-surut",
        objectives: [
          "Temui Raka di Gua Pantai Air Surut",
          "Bujuk atau bongkar rahasia peti Lentera Arwah yang ia antar",
        ],
      },
    ],
    encounters: [
      {
        name: "Sergapan Pengintai Kabut & Pelaut Tenggelam",
        description:
          "Patroli Kultus Lentera Garam menyergap party di balik kabut tebal (visibilitas 30 kaki).",
        combatants: [
          {
            name: "Pengintai Kultus Kabut #1",
            kind: "monster",
            initiative: 15,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 22,
            movementMax: 30,
            notes: "Busur pendek +5 (1d6+3) dari balik kabut.",
          },
          {
            name: "Kerangka Pelaut Berpedang #1",
            kind: "monster",
            initiative: 13,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 18,
            movementMax: 30,
            notes: "Rentan terhadap damage Bludgeoning.",
          },
          {
            name: "Kerangka Pelaut Berpedang #2",
            kind: "monster",
            initiative: 11,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 18,
            movementMax: 30,
            notes: "Scimitar +4 (1d6+2).",
          },
          {
            name: "Zombie Kelautan Bengkak",
            kind: "monster",
            initiative: 7,
            dexTiebreaker: -2,
            armorClass: 9,
            hpMax: 30,
            movementMax: 20,
            notes: "Undead Fortitude (CON Save DC 5 + damage kecuali Radiant/Crit).",
          },
        ],
      },
      {
        name: "MINI-BOSS: Kapten Tenggelam Penjaga Sel",
        description:
          "Di dasar mercusuar, sosok mayat hidup berjangkar besi menjaga pintu ruang sel awak Bintang Utara!",
        isMiniBossEncounter: true,
        combatants: [
          {
            name: "Kapten Tenggelam Vane (MINI-BOSS)",
            kind: "monster",
            initiative: 14,
            dexTiebreaker: 1,
            armorClass: 15,
            hpMax: 45,
            movementMax: 25,
            notes: "Multiattack: 2× Rantai Jangkar (+5, 1d8+3, menarik target 10 kaki jika gagal STR Save DC 13).",
          },
          {
            name: "Kultis Fanatik Garam",
            kind: "monster",
            initiative: 12,
            dexTiebreaker: 1,
            armorClass: 13,
            hpMax: 28,
            movementMax: 30,
            notes: "Spell DC 12 (Inflict Wounds, Shield of Faith).",
          },
          {
            name: "Ghoul Dermaga",
            kind: "monster",
            initiative: 13,
            dexTiebreaker: 2,
            armorClass: 12,
            hpMax: 22,
            movementMax: 30,
            notes: "Cakar +4 (2d4+2); CON Save DC 10 atau Paralyzed.",
          },
        ],
      },
      {
        name: "BOSS: Ritual Pendeta Kabut Malrik",
        description:
          "Pertarungan puncak di Ruang Lentera! Lentera Arwah (Init 20, AC 12, HP 18) memulihkan 6 HP semua Undead setiap awal ronde hingga dihancurkan.",
        isBossEncounter: true,
        combatants: [
          {
            name: "Pendeta Kabut Malrik (BOSS)",
            kind: "monster",
            initiative: 16,
            dexTiebreaker: 2,
            armorClass: 14,
            hpMax: 58,
            movementMax: 30,
            isBoss: true,
            notes: "Spell DC 14 · Ray of Sickness (+6, 2d8 poison), Hold Person, Fog Cloud, Chill Touch (2d8 necrotic).",
          },
          {
            name: "Lentera Arwah Hijau (Objek Ritual)",
            kind: "npc",
            initiative: 20,
            dexTiebreaker: 0,
            armorClass: 12,
            hpMax: 18,
            movementMax: 0,
            notes: "Lair Action di Init 20: Memulihkan 6 HP semua Undead dalam 30 kaki! Hancurkan untuk menghentikan ritual.",
          },
          {
            name: "Penjaga Kubur Berzirah",
            kind: "monster",
            initiative: 11,
            dexTiebreaker: 1,
            armorClass: 16,
            hpMax: 36,
            movementMax: 25,
            notes: "Melindungi Malrik di garis depan. Pedang besar +5 (1d10+3).",
          },
          {
            name: "Arwah Pelaut (Specter)",
            kind: "monster",
            initiative: 13,
            dexTiebreaker: 2,
            armorClass: 12,
            hpMax: 22,
            movementMax: 40,
            isHidden: true,
            notes: "Muncul di Ronde 2 jika Lentera Arwah belum padam! Life Drain +5 (3d6 necrotic).",
          },
        ],
      },
    ],
    timeline: [
      {
        inWorldDate: "Hari 1 · Malam Kabut Pertama",
        title: "Api Mercusuar Berubah Ungu",
        description: "Kabut supranatural menelan teluk dan memutus jalur kapal dagang.",
      },
      {
        inWorldDate: "Hari 7 · Kapal Kosong Kembali",
        title: "Bintang Utara Terdampar Tanpa Awak",
        description: "Kapten Bram merekrut para petualang untuk menyelidiki Mercusuar Tanjung.",
      },
    ],
    storyScenes: MERCUSUAR_KABUT_SCENES,
    improvCheatSheet: MERCUSUAR_KABUT_IMPROV,
  },

  // =========================================================================
  // PAKET 3: BENTENG BARA SANG NAGA (Level 5–6 · Dungeon Crawl Epik + Boss Naga)
  // =========================================================================
  {
    id: "benteng-bara-sang-naga",
    title: "Benteng Bara Sang Naga",
    titleLocalized: {
      id: "Benteng Bara Sang Naga",
      en: "Ember Bastion of the Dragon",
    },
    subtitle: "Dungeon Crawl Vulkanik Epik, Benteng Kurcaci & Pertarungan Boss Naga Merah",
    subtitleLocalized: {
      id: "Dungeon Crawl Vulkanik Epik, Benteng Kurcaci & Pertarungan Boss Naga Merah",
      en: "Epic Volcanic Dungeon Crawl, Dwarven Hold & Young Red Dragon Boss Battle",
    },
    setting: "Pegunungan Puncak Bara",
    settingLocalized: { id: "Pegunungan Puncak Bara", en: "Ember Peak Mountains" },
    levelRange: "Level 5–6",
    difficulty: "hard",
    durationEstimate: "3–4 Sesi (9–12 Jam)",
    durationLocalized: { id: "3–4 Sesi (9–12 Jam)", en: "3–4 Sessions (9–12 Hours)" },
    themeTags: ["Dungeon Crawl", "Boss Naga", "Vulkanik", "Epik"],
    worldMapPath: "/maps/puncak-bara.jpg",
    bossName: "Ignisrax, Naga Merah Muda",
    bossSummary: "Naga Merah sombong bersisik merah darah dengan semburan Napas Api mematikan dan 3 Pilar Basalt arena.",
    bossSummaryLocalized: {
      id: "Naga Merah sombong bersisik merah darah dengan semburan Napas Api mematikan dan 3 Pilar Basalt arena.",
      en: "A proud crimson Young Red Dragon with devastating Fire Breath and a tactical 3-pillar caldera arena.",
    },
    hookSummary:
      "Naga Merah Muda bernama Ignisrax merampas kawah tambang Mithral di atas Benteng Kurcaci Khaz-Raka. Raja Thorgar menjanjikan 2.500 GP dan senjata pusaka Mithral bagi pahlawan yang sanggup menembus Jembatan Rantai Lava dan merebut kembali puncak gunung!",
    hookLocalized: {
      id: "Naga Merah Muda bernama Ignisrax merampas kawah tambang Mithral di atas Benteng Kurcaci Khaz-Raka. Raja Thorgar menjanjikan 2.500 GP dan senjata pusaka Mithral bagi pahlawan yang sanggup menembus Jembatan Rantai Lava dan merebut kembali puncak gunung!",
      en: "A Young Red Dragon named Ignisrax has seized the Mithral caldera above Dwarven Hold Khaz-Raka. King Thorgar promises 2,500 GP and Mithral relics to heroes who cross the Lava Chain Bridge and reclaim the summit!",
    },
    dmGuideTitle: "Panduan DM: Benteng Bara Sang Naga (3 Babak)",
    dmGuideContent: `RINGKASAN ALUR 3 BABAK — BENTENG BARA SANG NAGA (Level 5–6)
---
BABAK 1 — DEWAN PERANG BENTENG KHAZ-RAKA
• Raja Kurcaci Thorgar meminta rencana taktis sebelum membekali party dengan 2 Potion of Fire Resistance & lapisan Rune Es (+1d4 Cold damage).
• Periksa Peta Tambang Lama untuk menemukan terowongan ventilasi High Ground dan urutan rune Gerbang Besi (Api → Palu → Gunung).

BABAK 2 — JEMBATAN RANTAI LAVA & GERBANG RUNE
• Lewati patroli Kobold dan hadapi Mini-Boss (Salamander Api & Pengawal Kobold Dragonshield) di Jembatan Rantai Lava.
• Buka Gerbang Rune Besi untuk kesempatan Short Rest sebelum masuk kawah naga!

BABAK 3 — KLIMAKS KAWAH SARANG IGNISRAX
• BOSS Ignisrax (AC 17, HP 135, Fire Breath 7d6 fire DEX Save DC 15).
• Mekanik Arena: 3 Pilar Basalt Penyangga dapat dirobohkan (Athletics DC 15 / 20 damage) untuk menjatuhkan naga Prone 1 ronde! Putri Valka dan Palu Rune Es tersembunyi di balik tumpukan harta.

HADIAH PENUTUP
• 2.500 GP, Palu Rune Es (+1 Warhammer, +1d6 Cold vs naga), Zirah Skala Mithral, dan kenaikan level ke Level 6/7.`,
    openingSession: {
      title: "Sumpah Besi di Lereng Puncak Bara",
      locationSummary: "Benteng Kurcaci Khaz-Raka & Hutan Hangus Abu",
      recap:
        "Langit Puncak Bara memerah oleh hujan abu. Raja Thorgar memanggil para petualang ke Aula Basalt untuk merebut kembali tambang Mithral dari cengkeraman Naga Merah Ignisrax.",
      events: [
        "Guncangan vulkanik menggoyang tungku Benteng Khaz-Raka",
        "Raja Thorgar membuka gudang senjata bagi party yang membawa rencana matang",
      ],
      dmPrivateNotes:
        "Buka tab Panduan Cerita (DM-Only) di halaman Campaign untuk narasi Read-Aloud, tombol Cek Skill kontekstual, dan Contekan Cepat Improvisasi DM!",
    },
    locations: [
      {
        slug: "benteng-khaz-raka",
        name: "Benteng Kurcaci Khaz-Raka",
        locationType: "city",
        summary: "Kota benteng megah yang dipahat langsung di lereng barat gunung berapi.",
        lore: "Dipimpin Raja Thorgar. Tungku besinya terkenal di seluruh benua, namun pasokan bijih terputus sejak naga mengambil alih puncak.",
        mapX: 18,
        mapY: 55,
      },
      {
        slug: "hutan-hangus-abu",
        name: "Hutan Hangus Abu",
        locationType: "wilderness",
        summary: "Hutan pinus terbakar dengan tanah berasap dan patroli Kobold pemuja naga.",
        lore: "Jejak gerobak harta jarahan mengarah menanjak menuju ngarai lava.",
        mapX: 35,
        mapY: 75,
      },
      {
        slug: "jembatan-rantai-lava",
        name: "Jembatan Rantai Lava",
        locationType: "landmark",
        summary: "Jembatan besi raksasa di atas jurang magma 60 kaki, dijaga Salamander Api & Kobold.",
        lore: "Terdapat jalur ventilasi pendingin di tebing atas bagi party yang memeriksa Peta Tambang Lama.",
        mapX: 52,
        mapY: 52,
      },
      {
        slug: "kuil-api-kuno",
        name: "Gerbang Rune & Kuil Api Kuno",
        locationType: "dungeon",
        summary: "Ruang perantara berukir rune kurcaci (Api, Palu, Gunung) dengan katup uap panas.",
        lore: "Tempat yang aman untuk Short Rest sebelum memasuki Kawah Sarang Naga.",
        mapX: 77,
        mapY: 66,
      },
      {
        slug: "kawah-puncak-bara",
        name: "Kawah Sarang Naga Puncak Bara",
        locationType: "dungeon",
        summary: "Kawah gunung berapi terbuka penuh tumpukan emas, bijih Mithral, dan 3 pilar basalt.",
        lore: "Sarang Ignisrax sang Naga Merah Muda. Putri Valka terperangkap di balik tumpukan perisai belakang.",
        mapX: 67,
        mapY: 28,
      },
    ],
    factions: [
      {
        slug: "klan-khaz-raka",
        name: "Klan Kurcaci Khaz-Raka",
        hqLocationSlug: "benteng-khaz-raka",
        alignment: "Lawful Good",
        standing: "allied",
        goals: "Merebut kembali tambang Mithral dan menyelamatkan Putri Valka.",
        description: "Empu besi dan prajurit perisai tangguh pimpinan Raja Thorgar.",
      },
      {
        slug: "kultus-sisik-bara",
        name: "Kultus Sisik Bara (Kobold & Salamander)",
        hqLocationSlug: "kawah-puncak-bara",
        alignment: "Chaotic Evil",
        standing: "hostile",
        goals: "Mempersembahkan upeti emas dan menjaga pintu sarang Ignisrax.",
        description: "Suku Kobold Dragonshield fanatik yang menyembah Ignisrax sebagai dewa api.",
        isDmOnly: true,
      },
    ],
    npcs: [
      {
        slug: "raja-thorgar",
        name: "Raja Kurcaci Thorgar",
        titleRole: "Penguasa Benteng Khaz-Raka",
        species: "Dwarf",
        alignment: "Lawful Good",
        disposition: "ally",
        locationSlug: "benteng-khaz-raka",
        factionSlug: "klan-khaz-raka",
        appearance: "Jenggot tembaga berkepang emas, zirah pelat rune, palu perang retak.",
        personality: "Tegas, bangga, sangat mencintai rakyatnya. Dialog khas: “Gunung ini ditempa dengan keringat leluhur kami — bukan untuk jadi bantal tidur seekor kadal bersayap!”",
        catchphrase: {
          id: "“Gunung ini ditempa dengan keringat leluhur kami — bukan untuk jadi bantal tidur seekor kadal bersayap!”",
          en: "“This mountain was forged by our ancestors' sweat — not to be a winged lizard's bed!”",
        },
        motivation: "Mengusir Ignisrax dan menyelamatkan putrinya Valka hidup-hidup.",
        dmSecrets: "Ia menyembunyikan bahwa putrinya Valka memimpin regu pengintai yang hilang di puncak.",
        dmPlotHooks: "Membekali 2 Potion of Fire Resistance & lapisan Rune Es bila party meyakinkannya.",
        dmStatblockNotes: "Veteran Kurcaci: AC 18, HP 65, Palu Perang +7 (1d10+4).",
      },
      {
        slug: "empu-borin",
        name: "Empu Rune Borin",
        titleRole: "Kepala Pandai Besi Khaz-Raka",
        species: "Dwarf",
        alignment: "Neutral Good",
        disposition: "friendly",
        locationSlug: "benteng-khaz-raka",
        factionSlug: "klan-khaz-raka",
        appearance: "Celemek kulit penuh bekas percikan api, kacamata kuningan tebal.",
        personality: "Ceria, terobsesi baja berkualitas. Dialog khas: “Kalau mau melawan naga merah, bawa baja dingin — jangan bawa baju mudah terbakar!”",
        catchphrase: {
          id: "“Kalau mau melawan naga merah, bawa baja dingin — jangan bawa baju mudah terbakar!”",
          en: "“If you're fighting a red dragon, bring cold steel — not flammable cloth!”",
        },
        motivation: "Menemukan kembali Palu Rune Es leluhur yang tertinggal di kawah.",
        dmSecrets: "Tahu kode pembuka Gerbang Rune Besi: Api → Palu → Gunung.",
        dmPlotHooks: "Menawarkan pelapisan Rune Es sementara (+1d4 Cold damage) pada senjata party.",
        dmStatblockNotes: "Master Smith: AC 15, HP 32.",
      },
      {
        slug: "putri-valka",
        name: "Putri Valka Khaz-Raka",
        titleRole: "Pewaris Takhta & Pengintai (Sandera)",
        species: "Dwarf",
        alignment: "Lawful Good",
        disposition: "ally",
        locationSlug: "kawah-puncak-bara",
        factionSlug: "klan-khaz-raka",
        appearance: "Zirah rantai hangus jelaga, kapak perang pendek, luka memar di bahu.",
        personality: "Berani, taktis, pantang menyerah. Dialog khas: “Jangan berdiri berdekatan! Bidik sisik retak di bawah sayap kirinya!”",
        catchphrase: {
          id: "“Jangan berdiri berdekatan! Bidik sisik retak di bawah sayap kirinya!”",
          en: "“Don't bunch up! Aim for the cracked scale beneath its left wing!”",
        },
        motivation: "Menjatuhkan Ignisrax dan mengembalikan kejayaan klannya.",
        isDmOnly: true,
        dmSecrets: "Masih hidup di balik tumpukan perisai kawah; jika dibangunkan saat pertarungan, ia membantu memberi Advantage lewat Help Action!",
        dmPlotHooks: "Menunjukkan posisi Palu Rune Es di tumpukan harta.",
        dmStatblockNotes: "Scout Veteran: AC 15, HP 28 (mulai dengan 6 HP saat ditemukan).",
      },
      {
        slug: "ignisrax-naga",
        name: "Ignisrax, Naga Merah Muda",
        titleRole: "Penguasa Kawah Puncak Bara (BOSS)",
        species: "Dragon (Young Red Dragon)",
        alignment: "Chaotic Evil",
        disposition: "hostile",
        locationSlug: "kawah-puncak-bara",
        factionSlug: "kultus-sisik-bara",
        appearance: "Sisik merah bara berkilau, tanduk obsidian melengkung, sayap selebar 40 kaki.",
        personality: "Arogan, rakus, menyukai pujian sebelum memangsa. Dialog khas: “Emas, batu, dan tulang kalian — semuanya akan meleleh menjadi mahkotaku!”",
        catchphrase: {
          id: "“Emas, batu, dan tulang kalian — semuanya akan meleleh menjadi mahkotaku!”",
          en: "“Gold, stone, and your bones — all shall melt into my crown!”",
        },
        motivation: "Menumpuk harta Mithral dan memperluas wilayah kekuasaannya di pegunungan.",
        isDmOnly: true,
        dmSecrets: "Ada sisik retak di bawah sayap kirinya (bekas pertempuran Valka) — merobohkan Pilar Basalt ke arahnya membuatnya jatuh Prone 1 ronde!",
        dmPlotHooks: "Menjaga tumpukan harta dan Palu Rune Es Khaz-Raka.",
        dmStatblockNotes: "BOSS CR 7 (disesuaikan untuk Lv 5–6): AC 17, HP 135, Terbang 80 ft, Imun Fire. Fire Breath (Recharge 5–6, kerucut 30 ft, 7d6 fire, DEX Save DC 15). Multiattack: 1× Gigitan (+8, 2d8+5 + 1d6 fire) + 2× Cakar (+8, 2d6+5).",
      },
    ],
    quests: [
      {
        title: "Rebut Kembali Kawah Puncak Bara",
        summary:
          "Tembus Jembatan Rantai Lava, buka Gerbang Rune Besi, dan kalahkan Ignisrax sang Naga Merah Muda untuk membebaskan Benteng Khaz-Raka.",
        status: "active",
        priority: "main",
        rewardSummary: "2.500 GP + Zirah Skala Mithral",
        questGiverSlug: "raja-thorgar",
        locationSlug: "kawah-puncak-bara",
        objectives: [
          "Dapatkan perbekalan anti-api dan peta tambang dari Benteng Khaz-Raka",
          "Seberangi Jembatan Rantai Lava & kalahkan penjaga Kultus Sisik Bara",
          "Kalahkan Ignisrax sang Naga Merah Muda di Kawah Puncak Bara",
        ],
      },
      {
        title: "Selamatkan Putri Valka yang Hilang",
        summary:
          "Putri mahkota Khaz-Raka menghilang bersama regu pengintai terakhir di puncak gunung. Temukan dan selamatkan ia sebelum terlambat.",
        status: "available",
        priority: "urgent",
        rewardSummary: "500 GP Bonus + Gelar Sahabat Klan Khaz-Raka",
        questGiverSlug: "raja-thorgar",
        locationSlug: "kawah-puncak-bara",
        objectives: [
          "Temukan jejak regu pengintai Valka di dekat Jembatan Lava",
          "Selamatkan Putri Valka di Kawah Sarang Naga",
        ],
      },
      {
        title: "Palu Rune Es Leluhur",
        summary:
          "Empu Borin meminta party mengambil kembali Palu Rune Es Khaz-Raka yang tertinggal di tumpukan harta naga.",
        status: "available",
        priority: "side",
        rewardSummary: "Palu Rune Es (+1 Warhammer, +1d6 Cold vs Naga)",
        questGiverSlug: "empu-borin",
        locationSlug: "kawah-puncak-bara",
        objectives: [
          "Pelajari urutan rune Gerbang Besi dari Empu Borin atau Peta Tambang",
          "Ambil kembali Palu Rune Es dari Kawah Puncak Bara",
        ],
      },
    ],
    encounters: [
      {
        name: "Patroli Kobold & Magmin di Hutan Hangus",
        description:
          "Pramuka Kobold dan roh api Magmin menyergap party di jalur menanjak penuh asap belerang.",
        combatants: [
          {
            name: "Kobold Dragonshield #1",
            kind: "monster",
            initiative: 15,
            dexTiebreaker: 2,
            armorClass: 15,
            hpMax: 36,
            movementMax: 30,
            notes: "Tahan Fire. Pack Tactics; 2× Tombak (+4, 1d6+2).",
          },
          {
            name: "Kobold Pemanah Api #1",
            kind: "monster",
            initiative: 14,
            dexTiebreaker: 3,
            armorClass: 13,
            hpMax: 20,
            movementMax: 30,
            notes: "Panah bara +5 (1d6+2 + 1d4 fire).",
          },
          {
            name: "Magmin Penjaga Bara #1",
            kind: "monster",
            initiative: 12,
            dexTiebreaker: 2,
            armorClass: 14,
            hpMax: 18,
            movementMax: 30,
            notes: "Death Burst: meledak saat mati (2d6 fire dalam 10 kaki, DEX Save DC 11 setengah).",
          },
          {
            name: "Magmin Penjaga Bara #2",
            kind: "monster",
            initiative: 10,
            dexTiebreaker: 2,
            armorClass: 14,
            hpMax: 18,
            movementMax: 30,
            notes: "Death Burst: meledak saat mati (2d6 fire dalam 10 kaki).",
          },
        ],
      },
      {
        name: "MINI-BOSS: Penjaga Jembatan Rantai Lava",
        description:
          "Seekor Salamander Api raksasa menjaga tuas rantai jembatan bersama pengawal Kobold bersisik merah!",
        isMiniBossEncounter: true,
        combatants: [
          {
            name: "Salamander Api Penjaga (MINI-BOSS)",
            kind: "monster",
            initiative: 14,
            dexTiebreaker: 2,
            armorClass: 15,
            hpMax: 78,
            movementMax: 30,
            notes: "Heated Body (penyerang jarak dekat terkena 1d6 fire). Multiattack: Tombak (+6, 2d6+4 + 1d6 fire) + Ekor (Grapple DC 14).",
          },
          {
            name: "Kobold Dragonshield #2",
            kind: "monster",
            initiative: 15,
            dexTiebreaker: 2,
            armorClass: 15,
            hpMax: 36,
            movementMax: 30,
            notes: "Melindungi sisi jembatan dan menembak panah jika musuh jauh.",
          },
          {
            name: "Kobold Penyihir Api",
            kind: "monster",
            initiative: 13,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 27,
            movementMax: 30,
            notes: "Spell DC 13 (Scorching Ray, Burning Hands, Fire Bolt).",
          },
        ],
      },
      {
        name: "BOSS: Ignisrax, Naga Merah Muda Puncak Bara",
        description:
          "Pertarungan epik di Kawah Puncak Bara! 3 Pilar Basalt (AC 13, HP 20) bisa dirobohkan untuk menjatuhkan naga Prone + 3d6 damage.",
        isBossEncounter: true,
        combatants: [
          {
            name: "Ignisrax, Naga Merah Muda (BOSS)",
            kind: "monster",
            initiative: 17,
            dexTiebreaker: 1,
            armorClass: 17,
            hpMax: 135,
            movementMax: 80,
            isBoss: true,
            notes: "Imun Fire. Fire Breath (Recharge 5–6, kerucut 30 ft, 7d6 fire, DEX Save DC 15). Multiattack: Gigitan (+8, 2d8+5 + 1d6 fire) + 2× Cakar (+8, 2d6+5).",
          },
          {
            name: "Pilar Basalt Kawah (Mekanik Arena)",
            kind: "npc",
            initiative: 1,
            dexTiebreaker: 0,
            armorClass: 13,
            hpMax: 20,
            movementMax: 0,
            notes: "Jika dihancurkan atau didorong (Athletics DC 15) saat Ignisrax dalam 15 kaki, naga terkena 3d6 bludgeoning dan jatuh Prone 1 ronde!",
          },
          {
            name: "Kobold Pemuja Bara #1",
            kind: "monster",
            initiative: 13,
            dexTiebreaker: 2,
            armorClass: 13,
            hpMax: 18,
            movementMax: 30,
            isHidden: true,
            notes: "Muncul di Ronde 2 mencoba mengalihkan penyihir party.",
          },
        ],
      },
    ],
    timeline: [
      {
        inWorldDate: "2 Pekan Lalu · Malam Hujan Abu",
        title: "Ignisrax Menduduki Puncak Bara",
        description: "Naga Merah Muda mengusir para penambang kurcaci dari kawah Mithral.",
      },
      {
        inWorldDate: "Hari Ini · Dewan Perang Khaz-Raka",
        title: "Ekspedisi Menuju Sarang Naga Dimulai",
        description: "Raja Thorgar menugaskan party menembus Jembatan Rantai Lava.",
      },
    ],
    storyScenes: BENTENG_BARA_SCENES,
    improvCheatSheet: BENTENG_BARA_IMPROV,
  },
];

const LEGACY_PACK_ID_ALIASES: Record<string, string> = {
  "menara-obsidian": "makam-ksatria-terlupakan",
  "benteng-kabut-abu": "mercusuar-kabut-kelam",
  "puncak-bara": "benteng-bara-sang-naga",
};

export function getAdventurePack(id: string): AdventurePack | undefined {
  const canonicalId = LEGACY_PACK_ID_ALIASES[id] ?? id;
  return ADVENTURE_PACKS.find((p) => p.id === canonicalId);
}
