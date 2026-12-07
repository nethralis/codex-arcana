import {
  Anvil,
  BookMarked,
  BookOpen,
  Castle,
  Compass,
  Dices,
  LayoutDashboard,
  Printer,
  ScrollText,
  Settings,
  Skull,
  Sparkles,
  Swords,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavGroupId = "play" | "world" | "tools";

export interface BiText {
  id: string;
  en: string;
}

export interface NavRoleGuide {
  whatFor: BiText;
  whenToUse: BiText;
}

export interface NavItem {
  key: string;
  group: NavGroupId;
  label: string;
  labelBi: BiText;
  href: string;
  icon: LucideIcon;
  summary: string;
  help: {
    dm: NavRoleGuide;
    player: NavRoleGuide;
  };
}

export interface NavGroupSpec {
  id: NavGroupId;
  title: BiText;
  collapsible?: boolean;
  items: NavItem[];
}

export const MAIN_NAVIGATION: NavItem[] = [
  // =========================================================================
  // 1. BERMAIN (UTAMA)
  // =========================================================================
  {
    key: "dashboard",
    group: "play",
    label: "Dashboard",
    labelBi: { id: "Dashboard", en: "Dashboard" },
    href: "/dashboard",
    icon: LayoutDashboard,
    summary: "Ringkasan meja main, campaign aktif, kondisi party, dan lempar dadu cepat.",
    help: {
      dm: {
        whatFor: {
          id: "Markas ringkas untuk memantau campaign aktif, kondisi HP party, dan aktivitas terbaru.",
          en: "Central hub to monitor your active campaign, party HP status, and recent rolls.",
        },
        whenToUse: {
          id: "Saat baru membuka aplikasi atau ingin melihat ringkasan sebelum mulai sesi.",
          en: "Right when opening the app or doing a quick check before starting a session.",
        },
      },
      player: {
        whatFor: {
          id: "Beranda cepat untuk melihat karakter utamamu, campaign aktif, dan lempar dadu.",
          en: "Home screen to check your hero, active campaign, and quick dice tray.",
        },
        whenToUse: {
          id: "Saat masuk aplikasi untuk mengecek status karakter atau bergabung ke meja main.",
          en: "When logging in to review your character or jump into tonight's session.",
        },
      },
    },
  },
  {
    key: "campaigns",
    group: "play",
    label: "Campaign Aktif",
    labelBi: { id: "Campaign Aktif", en: "Active Campaign" },
    href: "/campaigns",
    icon: Castle,
    summary: "Masuk langsung ke ruang campaign aktif, Panduan Cerita DM, Story Builder, & Toko Desa.",
    help: {
      dm: {
        whatFor: {
          id: "Pusat kendali cerita: Panduan Novel 6 Babak, Mode Edit Story Builder, Pin Peta, Rest Party, & Kode Undangan.",
          en: "Story command center: 6-Act Novel Reader, Edit Mode Story Builder, Map Pins, Party Rest, & Invite Codes.",
        },
        whenToUse: {
          id: "Dipakai sepanjang sesi sebagai layar utama DM untuk membaca narasi & mengirim cek skill.",
          en: "Your primary DM screen throughout play for narrating scenes and pushing skill checks.",
        },
      },
      player: {
        whatFor: {
          id: "Ruang campaign tempat melihat party, menautkan karakter, membaca catatan publik, & belanja di Toko Desa.",
          en: "Campaign hub to view party info, link your hero, read shared notes, & visit the Village Shop.",
        },
        whenToUse: {
          id: "Saat bergabung ke campaign baru, mengecek info sesi, atau membeli perbekalan di kedai/desa.",
          en: "When joining a campaign, checking session info, or buying gear at the village shop.",
        },
      },
    },
  },
  {
    key: "combat",
    group: "play",
    label: "Pertarungan",
    labelBi: { id: "Pertarungan (Combat)", en: "Combat Tracker" },
    href: "/combat",
    icon: Swords,
    summary: "Pelacak pertarungan real-time: urutan giliran, tombol Serang otomatis, HP, dan kondisi.",
    help: {
      dm: {
        whatFor: {
          id: "Mengatur inisiatif, HP monster/boss, kondisi status, serta menyembunyikan musuh penyergap dari pemain.",
          en: "Tracks initiative order, monster/boss HP, conditions, and hidden ambush combatants.",
        },
        whenToUse: {
          id: "Setiap kali pertempuran dimulai (roll Initiative) sampai seluruh musuh tumbang.",
          en: "Whenever battle begins (roll Initiative) until the encounter ends.",
        },
      },
      player: {
        whatFor: {
          id: "Melihat urutan giliran secara live, posisi monster yang terlihat, serta tombol serangan cepat.",
          en: "Live turn order tracker showing visible enemies and fast attack/damage actions.",
        },
        whenToUse: {
          id: "Saat DM memulai pertempuran agar kamu tahu kapan giliran karaktermu bertindak.",
          en: "During battle so you always know when your turn is up and how combat flows.",
        },
      },
    },
  },
  {
    key: "characters",
    group: "play",
    label: "Karakter",
    labelBi: { id: "Karakter", en: "Characters" },
    href: "/characters",
    icon: ScrollText,
    summary: "Daftar pahlawanmu, pembuat karakter bertahap, lembar karakter interaktif, dan ekspor kartu.",
    help: {
      dm: {
        whatFor: {
          id: "Membuat atau meninjau lembar karakter lengkap (stat, skill, spell slot, inventory, & cetak PDF).",
          en: "Create or review full character sheets (stats, skills, spell slots, inventory, & print view).",
        },
        whenToUse: {
          id: "Saat membuat karakter cadangan, membantu pemain baru, atau mencetak lembar karakter.",
          en: "When building backup heroes, onboarding new players, or printing sheets.",
        },
      },
      player: {
        whatFor: {
          id: "Lembar karakter interaktif milikmu: HP, AC, Skill, Inventory, Gold, Spellbook, dan Kartu Print.",
          en: "Your interactive hero sheet: HP, AC, Skills, Inventory, Gold, Spellbook, and Printable Card.",
        },
        whenToUse: {
          id: "Sepanjang sesi bermain untuk mengecek bonus skill, memakai item/ramuan, atau melacak spell slot.",
          en: "Throughout every session to check modifiers, equip items, or track spell slots.",
        },
      },
    },
  },
  {
    key: "party",
    group: "play",
    label: "Party",
    labelBi: { id: "Party", en: "Party" },
    href: "/party",
    icon: Users,
    summary: "Pantau HP/AC rekan satu tim dan kirim izin lempar cek skill dari DM.",
    help: {
      dm: {
        whatFor: {
          id: "Melihat seluruh kartu anggota party sekaligus dan mengirim permintaan Skill Check / Saving Throw real-time.",
          en: "View all party member cards side-by-side and push real-time Skill Checks or Saving Throws.",
        },
        whenToUse: {
          id: "Saat eksplorasi atau roleplay untuk memantau HP/AC party dan meminta lemparan dadu spesifik.",
          en: "During exploration or roleplay to check party vitals and call for targeted rolls.",
        },
      },
      player: {
        whatFor: {
          id: "Melihat kondisi HP, AC, ras, dan class rekan satu timmu dalam satu tampilan rapi.",
          en: "See your teammates' live HP, AC, species, and class in one clear overview.",
        },
        whenToUse: {
          id: "Saat ingin mengecek siapa di party yang terluka (butuh heal) atau unggul di skill tertentu.",
          en: "Whenever checking who needs healing or which ally excels at a task.",
        },
      },
    },
  },

  // =========================================================================
  // 2. DUNIA & CERITA
  // =========================================================================
  {
    key: "world",
    group: "world",
    label: "World Atlas",
    labelBi: { id: "World Atlas", en: "World Atlas" },
    href: "/world",
    icon: Compass,
    summary: "Peta dunia interaktif (bisa zoom & pasang pin), NPC, quest, faksi, dan panduan DM.",
    help: {
      dm: {
        whatFor: {
          id: "Mengelola peta dunia (zoom/pan & pin lokasi), daftar NPC beserta rahasia DM, faksi, dan quest aktif.",
          en: "Manage the interactive world map, NPCs with hidden DM secrets, factions, and campaign quests.",
        },
        whenToUse: {
          id: "Saat persiapan sesi, membangun dunia, atau saat pemain bertanya tentang lokasi, NPC, dan quest.",
          en: "During prep, worldbuilding, or whenever players ask about places, NPCs, or active quests.",
        },
      },
      player: {
        whatFor: {
          id: "Menjelajahi peta wilayah yang sudah terbuka, daftar NPC yang dikenal, faksi, dan daftar Quest aktif.",
          en: "Explore revealed world map pins, known NPCs, factions, and active party quests.",
        },
        whenToUse: {
          id: "Saat merencanakan rute perjalanan atau mengingat kembali misi & tokoh yang pernah ditemui.",
          en: "When plotting travel routes or recalling quest goals and NPCs you've met.",
        },
      },
    },
  },
  {
    key: "journal",
    group: "world",
    label: "Journal",
    labelBi: { id: "Journal & Sesi", en: "Journal & Sessions" },
    href: "/journal",
    icon: BookMarked,
    summary: "Jadwal sesi bermain, catatan petualangan, ringkasan cerita, dan linimasa campaign.",
    help: {
      dm: {
        whatFor: {
          id: "Mencatat rekap tiap sesi, rencana sesi berikutnya, catatan rahasia sesi DM, dan linimasa dunia.",
          en: "Log session recaps, prep upcoming sessions, keep private DM session notes, and track timelines.",
        },
        whenToUse: {
          id: "Sebelum sesi (membaca rekap sebelumnya) dan sesudah sesi (mencatat keputusan penting party).",
          en: "Before a session for recaps and afterward to record major party choices.",
        },
      },
      player: {
        whatFor: {
          id: "Membaca rekap cerita sesi sebelumnya, catatan bersama party, dan urutan sejarah petualangan.",
          en: "Read past session recaps, shared party notes, and your campaign's adventure timeline.",
        },
        whenToUse: {
          id: "Sebelum sesi dimulai untuk mengingat kejadian minggu lalu atau menulis catatan petualangan.",
          en: "Before game night to refresh your memory or jot down shared party clues.",
        },
      },
    },
  },

  // =========================================================================
  // 3. REFERENSI & ALAT (COLLAPSIBLE)
  // =========================================================================
  {
    key: "compendium",
    group: "tools",
    label: "Compendium",
    labelBi: { id: "Compendium", en: "Compendium" },
    href: "/compendium",
    icon: BookOpen,
    summary: "Ensiklopedia aturan D&D 5e: kelas, ras, senjata, zirah, dan perlengkapan standar.",
    help: {
      dm: {
        whatFor: {
          id: "Buku referensi cepat D&D 5e berisi daftar kelas, ras, item, senjata, dan aturan perlengkapan.",
          en: "Quick D&D 5e reference library for classes, species, weapons, armor, and gear.",
        },
        whenToUse: {
          id: "Saat perlu mengecek detail aturan senjata, zirah, atau fitur kelas di tengah permainan.",
          en: "Whenever checking weapon stats, armor rules, or class features mid-session.",
        },
      },
      player: {
        whatFor: {
          id: "Ensiklopedia lengkap kelas, ras, senjata, zirah, dan perlengkapan petualang D&D 5e.",
          en: "Browse D&D 5e classes, species, weapons, armor, and adventuring equipment.",
        },
        whenToUse: {
          id: "Saat merencanakan build karakter, naik level, atau membandingkan senjata & zirah.",
          en: "When planning a build, leveling up, or comparing equipment options.",
        },
      },
    },
  },
  {
    key: "spells",
    group: "tools",
    label: "Spells",
    labelBi: { id: "Daftar Spell (Spells)", en: "Spellbook" },
    href: "/spells",
    icon: Sparkles,
    summary: "Cari spell berdasarkan level, sekolah sihir, dan class, lalu tambahkan ke karakter.",
    help: {
      dm: {
        whatFor: {
          id: "Katalog lengkap spell D&D 5e (jarak, durasi, komponen, konsentrasi, dan efek damage).",
          en: "Searchable D&D 5e spell database (range, duration, components, concentration, & effects).",
        },
        whenToUse: {
          id: "Saat pemain atau boss perapal spell mengeluarkan sihir dan kamu ingin cek detail aturannya.",
          en: "Whenever a player or enemy caster casts a spell and you need exact rules.",
        },
      },
      player: {
        whatFor: {
          id: "Katalog spell dengan filter class & level serta tombol tambah langsung ke buku spell karakter.",
          en: "Filterable spell browser by class and level with 1-click add to your character's spellbook.",
        },
        whenToUse: {
          id: "Saat memilih spell baru ketika naik level atau membaca efek spell sebelum giliramu.",
          en: "When picking new spells on level-up or checking spell effects before your turn.",
        },
      },
    },
  },
  {
    key: "monsters",
    group: "tools",
    label: "Bestiary",
    labelBi: { id: "Bestiary / Monster", en: "Bestiary / Monsters" },
    href: "/monsters",
    icon: Skull,
    summary: "Daftar statblock monster D&D 5e (AC, HP, CR, aksi serangan) siap dimasukkan ke Combat.",
    help: {
      dm: {
        whatFor: {
          id: "Ensiklopedia statblock monster lengkap (CR, HP, AC, serangan, dan kemampuan khusus).",
          en: "Complete monster statblock library (CR, HP, AC, attacks, and special traits).",
        },
        whenToUse: {
          id: "Saat menyusun encounter baru atau butuh cepat memanggil monster dadakan di sesi.",
          en: "When building custom encounters or pulling up a monster statblock on the fly.",
        },
      },
      player: {
        whatFor: {
          id: "Referensi umum makhluk dunia fantasi D&D (untuk transformasi Druid Wild Shape atau familiar).",
          en: "Reference library of fantasy creatures (great for Druid Wild Shape or Find Familiar).",
        },
        whenToUse: {
          id: "Saat Druid berubah wujud (Wild Shape), memanggil familiar, atau mempelajari tipe makhluk.",
          en: "When using Wild Shape, summoning a familiar, or browsing creature types.",
        },
      },
    },
  },
  {
    key: "dice",
    group: "tools",
    label: "Dice Hall",
    labelBi: { id: "Dice Hall", en: "Dice Hall" },
    href: "/dice",
    icon: Dices,
    summary: "Arena lempar dadu D&D (d4–d20) dengan Advantage/Disadvantage dan riwayat otomatis.",
    help: {
      dm: {
        whatFor: {
          id: "Meja lempar dadu penuh dengan rumus custom (mis. 4d6+3), Advantage/Disadvantage, dan log live.",
          en: "Full dice arena supporting custom formulas, Advantage/Disadvantage, and live campaign roll history.",
        },
        whenToUse: {
          id: "Saat butuh melempar dadu damage besar, tabel acak, atau memantau seluruh hasil lemparan meja.",
          en: "When rolling big damage pools, random tables, or reviewing everyone's roll log.",
        },
      },
      player: {
        whatFor: {
          id: "Arena lempar dadu D&D (d4 sampai d100) yang otomatis tercatat dan terlihat oleh DM.",
          en: "Dedicated D&D dice roller (d4–d100) logged live to your campaign.",
        },
        whenToUse: {
          id: "Saat tidak memakai tombol roll di lembar karakter dan ingin melempar kombinasi dadu bebas.",
          en: "Whenever rolling custom dice combinations outside your character sheet.",
        },
      },
    },
  },
  {
    key: "homebrew",
    group: "tools",
    label: "Homebrew",
    labelBi: { id: "Homebrew", en: "Homebrew" },
    href: "/homebrew",
    icon: Anvil,
    summary: "Buat konten kustom sendiri: kelas, spell, monster, item, dan aturan meja khusus.",
    help: {
      dm: {
        whatFor: {
          id: "Bengkel kreasi untuk membuat monster, item magis, spell, dan aturan rumah (house rules) kustom.",
          en: "Workshop to craft custom monsters, magic items, spells, and house rules for your table.",
        },
        whenToUse: {
          id: "Saat kamu ingin menambahkan artefak atau musuh orisinal di luar buku aturan standar.",
          en: "When inventing original magic loot, bosses, or custom campaign mechanics.",
        },
      },
      player: {
        whatFor: {
          id: "Melihat atau merancang item, spell, dan latar belakang kustom yang disetujui DM.",
          en: "Browse or draft DM-approved custom items, spells, and character options.",
        },
        whenToUse: {
          id: "Saat DM memberikan item homebrew unik atau mengizinkan fitur karakter kustom.",
          en: "When your DM awards unique homebrew gear or approves custom options.",
        },
      },
    },
  },
  {
    key: "printables",
    group: "tools",
    label: "Print & Assets",
    labelBi: { id: "Print & Assets", en: "Print & Assets" },
    href: "/printables",
    icon: Printer,
    summary: "Unduh & cetak peta dunia resolusi tinggi dan lembar/kartu karakter siap print A4.",
    help: {
      dm: {
        whatFor: {
          id: "Pusat unduh peta dunia resolusi tinggi (JPG/SVG) siap cetak untuk sesi offline di meja.",
          en: "Download center for high-resolution printable world maps and tabletop handouts.",
        },
        whenToUse: {
          id: "Sebelum main offline bila ingin mencetak peta dunia di kertas A4/A3.",
          en: "Before an in-person game when you want physical printed maps.",
        },
      },
      player: {
        whatFor: {
          id: "Unduh dan cetak lembar karakter rapi atau kartu pahlawan A4 untuk dibawa ke meja main.",
          en: "Download and print clean A4 character sheets or hero cards for tabletop sessions.",
        },
        whenToUse: {
          id: "Saat ingin menyimpan cadangan fisik atau membawa lembar karakter cetak saat bermain tatap muka.",
          en: "When preparing a physical character sheet for an in-person session.",
        },
      },
    },
  },
  {
    key: "settings",
    group: "tools",
    label: "Settings",
    labelBi: { id: "Pengaturan", en: "Settings" },
    href: "/settings",
    icon: Settings,
    summary: "Atur profil akun, bahasa ID/EN, preferensi aturan D&D (5e 2014/2024), dan info lisensi.",
    help: {
      dm: {
        whatFor: {
          id: "Mengatur nama tampilan, bahasa aplikasi (ID/EN), dan standar ruleset D&D 5e (2014/2024).",
          en: "Configure display name, app language (ID/EN), and preferred D&D 5e ruleset (2014/2024).",
        },
        whenToUse: {
          id: "Saat ingin mengganti bahasa antarmuka atau memperbarui preferensi akunmu.",
          en: "Whenever switching interface language or updating your account profile.",
        },
      },
      player: {
        whatFor: {
          id: "Mengatur profil akun, bahasa tampilan ID/EN, dan preferensi sistem aturan D&D.",
          en: "Manage account profile, ID/EN language preference, and default D&D ruleset.",
        },
        whenToUse: {
          id: "Saat ingin mengganti bahasa aplikasi atau mengedit nama tampilan di party.",
          en: "Whenever changing display language or updating your player name.",
        },
      },
    },
  },
];

export const NAVIGATION_GROUPS: NavGroupSpec[] = [
  {
    id: "play",
    title: { id: "Bermain (Utama)", en: "Play (Core)" },
    collapsible: false,
    items: MAIN_NAVIGATION.filter((i) => i.group === "play"),
  },
  {
    id: "world",
    title: { id: "Dunia & Cerita", en: "World & Story" },
    collapsible: false,
    items: MAIN_NAVIGATION.filter((i) => i.group === "world"),
  },
  {
    id: "tools",
    title: { id: "Referensi & Alat", en: "Reference & Tools" },
    collapsible: true,
    items: MAIN_NAVIGATION.filter((i) => i.group === "tools"),
  },
];

const NAV_BY_KEY = new Map(MAIN_NAVIGATION.map((item) => [item.key, item]));

/**
 * Clean DM Focus Mode Sidebar:
 * Shown when user is DM in the active campaign.
 * Replaces "Karakter" in core play with "Party & Pemain" (/party), and moves
 * "Karakter Saya", "Kitab Sihir", and "Bestiarium Monster" into collapsible "Referensi & Alat".
 */
export const DM_FOCUS_NAV_GROUPS: NavGroupSpec[] = [
  {
    id: "play",
    title: { id: "Bermain (Utama)", en: "Play (Core)" },
    collapsible: false,
    items: ["dashboard", "campaigns", "combat", "party"]
      .map((k) => NAV_BY_KEY.get(k))
      .filter((i): i is NavItem => Boolean(i)),
  },
  {
    id: "world",
    title: { id: "Dunia & Cerita", en: "World & Story" },
    collapsible: false,
    items: ["world", "journal"]
      .map((k) => NAV_BY_KEY.get(k))
      .filter((i): i is NavItem => Boolean(i)),
  },
  {
    id: "tools",
    title: { id: "Referensi & Alat", en: "Reference & Tools" },
    collapsible: true,
    items: [
      "compendium",
      "characters",
      "spells",
      "monsters",
      "dice",
      "homebrew",
      "printables",
      "settings",
    ]
      .map((k) => NAV_BY_KEY.get(k))
      .filter((i): i is NavItem => Boolean(i)),
  },
];

/**
 * Clean Player Focus Mode Sidebar:
 * Shown when user is actively playing inside a campaign with role = "player".
 * Hides DM-only tools (Monsters Bestiary). Includes Compendium (with Monster tab locked server-side).
 */
export const PLAYER_FOCUS_NAV_GROUPS: NavGroupSpec[] = [
  {
    id: "play",
    title: { id: "Mode Pemain", en: "Player Mode" },
    collapsible: false,
    items: ["campaigns", "combat", "characters"]
      .map((k) => NAV_BY_KEY.get(k))
      .filter((i): i is NavItem => Boolean(i)),
  },
  {
    id: "tools",
    title: { id: "Referensi & Dadu", en: "Reference & Dice" },
    collapsible: false,
    items: ["spells", "compendium", "dice"]
      .map((k) => NAV_BY_KEY.get(k))
      .filter((i): i is NavItem => Boolean(i)),
  },
];
