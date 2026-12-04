"use client";

import * as React from "react";
import { Crown, HelpCircle, User } from "lucide-react";
import { useI18n } from "@/lib/i18n/use-i18n";
import type { Locale } from "@/lib/i18n/translations";
import {
  useActiveRole,
  type AppViewerRole,
} from "@/components/shell/active-role-context";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type PageHelpKey =
  | "dashboard"
  | "campaigns"
  | "campaignDetail"
  | "characters"
  | "characterNew"
  | "characterSheet"
  | "party"
  | "dice"
  | "world"
  | "combat"
  | "compendium"
  | "spells"
  | "monsters"
  | "journal"
  | "homebrew"
  | "printables"
  | "settings";

interface HelpCopy {
  title: { id: string; en: string };
  bullets: { id: string[]; en: string[] };
}

const PAGE_HELP_CONTENT: Record<PageHelpKey, Record<AppViewerRole, HelpCopy>> = {
  dashboard: {
    dm: {
      title: { id: "Ringkasan Meja DM", en: "DM Table Overview" },
      bullets: {
        id: [
          "Pantau campaign aktif, kondisi HP/AC party, dan jadwal sesi berikutnya dalam satu layar.",
          "Salin kode undangan 8 karakter untuk mengajak pemain baru bergabung ke mejamu.",
          "Gunakan Baki Dadu Cepat di kanan atau tombol menu atas untuk langsung masuk ke Pertarungan.",
        ],
        en: [
          "Track your active campaign, party HP/AC, and upcoming session at a glance.",
          "Copy the 8-character invite code to bring players straight to your table.",
          "Use Quick Dice on the right or quick actions to jump straight into Combat.",
        ],
      },
    },
    player: {
      title: { id: "Ringkasan Petualanganmu", en: "Your Adventure Hub" },
      bullets: {
        id: [
          "Cek status HP, AC, dan Bonus Profisiensi karaktermu serta kondisi rekan satu party.",
          "Gabung ke campaign teman menggunakan kode undangan dari Dungeon Master.",
          "Gunakan Baki Dadu Cepat kapan saja saat DM meminta lemparan dadu.",
        ],
        en: [
          "Check your hero's HP, AC, Proficiency Bonus, and fellow party members' status.",
          "Join a friend's table using the invite code shared by your Dungeon Master.",
          "Roll fair CSPRNG dice anytime right from the Quick Dice panel.",
        ],
      },
    },
  },
  campaigns: {
    dm: {
      title: { id: "Daftar Campaign & Paket Cerita", en: "Campaigns & Adventure Packs" },
      bullets: {
        id: [
          "Buat campaign kustom baru atau muat 1 dari 3 Paket Cerita Siap Main dalam 1 klik.",
          "Klik kartu campaign untuk membuka ruang kerja lengkap beserta Panduan Cerita DM Interaktif.",
          "Bagikan kode undangan 8 karakter agar pemain bisa menautkan karakter mereka.",
        ],
        en: [
          "Create a custom campaign or load one of 3 Ready-to-Play Adventure Packs in 1 click.",
          "Open any campaign card to access the DM workspace and Interactive Story Reader.",
          "Share the 8-character invite code so players can join and link their heroes.",
        ],
      },
    },
    player: {
      title: { id: "Meja Campaign Kamu", en: "Your Campaigns" },
      bullets: {
        id: [
          "Klik 'Gabung dengan Kode' lalu masukkan kode 8 karakter dari Dungeon Master-mu.",
          "Pilih campaign aktif untuk melihat party, jurnal sesi, peta dunia, dan pertarungan live.",
          "Buka detail campaign untuk menautkan karakter pilihanmu ke meja tersebut.",
        ],
        en: [
          "Click 'Join with Code' and enter the 8-character invite code from your DM.",
          "Switch your active campaign to view its party, journal, world map, and live combat.",
          "Open a campaign to link one of your characters to the table.",
        ],
      },
    },
  },
  campaignDetail: {
    dm: {
      title: { id: "Ruang Kerja Campaign (DM)", en: "Campaign Workspace (DM)" },
      bullets: {
        id: [
          "Buka tab Panduan Cerita (Khusus DM) untuk membaca novel 5 babak & mengirim Cek Skill live.",
          "Kelola anggota party, jadwal sesi, catatan rahasia DM, serta linimasa cerita di satu tempat.",
          "Gunakan tombol 'Semua Campaign' di kiri atas jika ingin berpindah ke campaign lain.",
        ],
        en: [
          "Open the DM-Only Story Guide tab for the 5-part novel reader and live Skill Checks.",
          "Manage party roles, sessions, private DM notes, and timeline milestones here.",
          "Use 'All Campaigns' at top-left whenever you want to switch campaigns.",
        ],
      },
    },
    player: {
      title: { id: "Detail Campaign (Pemain)", en: "Campaign Hub (Player)" },
      bullets: {
        id: [
          "Tautkan karakter aktifmu di tab Party agar tampil otomatis di Combat & Cek Skill.",
          "Baca ulang rekap sesi di tab Sesi dan catatan bersama party di tab Catatan.",
          "Pantau perkembangan cerita dan statistik dadu party di tab Linimasa & Analitik.",
        ],
        en: [
          "Link your hero under Party so they appear automatically in Combat & Skill Checks.",
          "Review past session recaps and shared party notes before game night.",
          "Follow campaign milestones and party dice stats under Timeline & Analytics.",
        ],
      },
    },
  },
  characters: {
    dm: {
      title: { id: "Daftar Karakter & NPC", en: "Character Roster" },
      bullets: {
        id: [
          "Simpan karakter pemain atau karakter contoh untuk demo & one-shot bersama pemain pemula.",
          "Klik karakter untuk membuka lembar interaktif, cetak A4/PDF, atau unduh kartu PNG.",
          "Buat karakter baru dalam 8 langkah mudah lewat tombol '+ Buat Karakter'.",
        ],
        en: [
          "Keep pre-made heroes or personal characters ready for one-shots and demos.",
          "Click any hero to open their interactive sheet, print A4/PDF, or export a PNG card.",
          "Build a new hero in 8 guided steps via '+ Create Character'.",
        ],
      },
    },
    player: {
      title: { id: "Daftar Pahlawanmu", en: "Your Heroes" },
      bullets: {
        id: [
          "Klik '+ Buat Karakter' untuk membuat hero D&D barumu lengkap dengan potret & statistik otomatis.",
          "Buka kartu karakter untuk mencatat HP, lempar skill, kelola inventaris, dan sihir.",
          "Kamu juga bisa mencetak lembar A4/PDF atau mengunduh kartu bergambar PNG.",
        ],
        en: [
          "Click '+ Create Character' to build a D&D hero with portraits and automatic stats.",
          "Open any hero to track HP, roll checks, manage inventory, and cast spells.",
          "Export printable A4/PDF sheets or illustrated PNG cards straight from your roster.",
        ],
      },
    },
  },
  characterNew: {
    dm: {
      title: { id: "Pembuat Karakter (8 Langkah)", en: "Character Builder (8 Steps)" },
      bullets: {
        id: [
          "Susun hero siap main dalam 8 langkah — HP, AC, Inisiatif, dan Bonus Profisiensi dihitung otomatis.",
          "Gunakan metode Standard Array untuk pembuatan karakter tercepat bagi pemain baru.",
          "Pilih potret bawaan atau unggah PNG kustom di Langkah 2 (Ras & Potret).",
        ],
        en: [
          "Build a ready hero in 8 steps — HP, AC, Initiative, and Proficiency calculate automatically.",
          "Use Standard Array for the fastest balanced setup with new players.",
          "Pick pixel portraits or upload custom PNG art in Step 2 (Species & Portrait).",
        ],
      },
    },
    player: {
      title: { id: "Panduan Buat Karakter", en: "Character Creation Guide" },
      bullets: {
        id: [
          "Ikuti langkah 1 sampai 8: Identitas, Ras & Potret, Kelas, Latar Belakang, hingga Perlengkapan.",
          "Semua angka RPG (HP, AC, Bonus Skill) otomatis dihitung sesuai aturan D&D 5e.",
          "Kalau bingung memilih statistik, pakai Standard Array lalu taruh angka tertinggi di atribut utama kelasmu.",
        ],
        en: [
          "Follow Steps 1–8 from Identity, Species & Portrait, and Class to Starting Gear.",
          "All D&D 5e math (HP, AC, Skill Modifiers) is calculated automatically for you.",
          "New to D&D? Pick Standard Array and put the highest score in your class's main stat.",
        ],
      },
    },
  },
  characterSheet: {
    dm: {
      title: { id: "Lembar Karakter Interaktif", en: "Interactive Character Sheet" },
      bullets: {
        id: [
          "Klik angka atribut, saving throw, atau skill mana pun untuk langsung melempar dadu 1d20.",
          "Gunakan tombol Long Rest untuk memulihkan HP penuh dan mereset slot mantra.",
          "Cetak lembar A4/PDF atau unduh Kartu PNG lewat menu di kanan atas.",
        ],
        en: [
          "Click any ability, saving throw, or skill modifier to roll 1d20 immediately.",
          "Use Long Rest to restore full HP and reset spell slots.",
          "Print A4/PDF sheets or download a PNG card from the top-right menu.",
        ],
      },
    },
    player: {
      title: { id: "Cara Pakai Lembar Karakter", en: "Using Your Character Sheet" },
      bullets: {
        id: [
          "Klik angka Inisiatif, Atribut, atau Skill untuk langsung melempar dadu 1d20 + bonus karaktermu.",
          "Catat Damage / Heal di kotak HP, dan klik Long Rest saat party beristirahat 8 jam.",
          "Gunakan tab Serangan, Inventaris, dan Mantra untuk mengecek senjata & sihir selama bermain.",
        ],
        en: [
          "Click Initiative, Ability, or Skill numbers to roll 1d20 + your character's modifier.",
          "Track Damage / Heal in the HP bar, and tap Long Rest when your party sleeps 8 hours.",
          "Switch tabs below to inspect Attacks, Inventory, Spells, and Features during play.",
        ],
      },
    },
  },
  party: {
    dm: {
      title: { id: "Kontrol Party & Cek Skill (DM)", en: "Party & Skill Checks (DM)" },
      bullets: {
        id: [
          "Pantau HP, AC, dan status kehadiran seluruh pemain sebelum dan saat sesi berlangsung.",
          "Klik 'Beri Izin Cek Skill' pada kartu pemain (atau 'Semua Party') untuk kirim lemparan live ke HP mereka.",
          "Hasil lemparan dadu pemain tampil otomatis secara real-time di panel antrean atas.",
        ],
        en: [
          "Monitor every player's HP, AC, and session availability in one roster.",
          "Click 'Request Skill Check' per player (or All Party) to push live rolls to their phones.",
          "Player roll results appear live in the queue panel as soon as they tap roll.",
        ],
      },
    },
    player: {
      title: { id: "Daftar Rekan Party", en: "Your Adventuring Party" },
      bullets: {
        id: [
          "Lihat kondisi HP, AC, kelas, dan status kehadiran seluruh rekan satu timmu.",
          "Atur status kehadiranmu (Siap / Ragu / Berhalangan) di pojok kanan atas untuk jadwal sesi.",
          "Saat DM mengirim izin Cek Skill, banner emas akan otomatis muncul di atas layarmu.",
        ],
        en: [
          "View your teammates' HP, AC, classes, and session readiness.",
          "Update your availability (Available / Tentative / Unavailable) at top-right.",
          "Whenever the DM calls for a Skill Check, a golden roll banner pops up live at top.",
        ],
      },
    },
  },
  dice: {
    dm: {
      title: { id: "Balai Dadu DM (CSPRNG)", en: "DM Dice Hall (CSPRNG)" },
      bullets: {
        id: [
          "Lempar dadu D&D (d4–d100) atau rumus kustom seperti 2d6+4 secara acak kriptografis.",
          "Gunakan mode Advantage / Disadvantage saat situasi menguntungkan atau menyulitkan.",
          "Semua lemparan tercatat otomatis di riwayat campaign agar transparan bagi meja.",
        ],
        en: [
          "Roll polyhedral dice (d4–d100) or formulas like 2d6+4 with fair cryptographic RNG.",
          "Toggle Advantage / Disadvantage whenever circumstances favor or hinder a roll.",
          "Rolls log automatically to campaign history for table transparency.",
        ],
      },
    },
    player: {
      title: { id: "Cara Pakai Balai Dadu", en: "How to Use Dice Hall" },
      bullets: {
        id: [
          "Pilih dadu yang diminta DM (paling sering d20 untuk aksi, d6/d8/d10 untuk damage senjata).",
          "Tambahkan angka modifier karaktermu lalu pilih Normal, Advantage (2× tertinggi), atau Disadvantage.",
          "Hasil lemparanmu langsung tersimpan di riwayat agar DM bisa memverifikasinya.",
        ],
        en: [
          "Pick the die your DM calls for (d20 for checks/attacks, d6/d8/d10 for weapon damage).",
          "Add your character's modifier and choose Normal, Advantage, or Disadvantage.",
          "Every roll is recorded automatically so your DM can verify it.",
        ],
      },
    },
  },
  world: {
    dm: {
      title: { id: "Atlas Dunia & Lore (DM)", en: "World Atlas & Lore (DM)" },
      bullets: {
        id: [
          "Zoom peta secara manual (scroll/cubit 2 jari/slider), pasang pin lokasi, atau unggah peta kustom.",
          "Kelola NPC lengkap dengan Rahasia Khusus DM yang tersembunyi otomatis dari pemain.",
          "Lacak papan Quest, Faksi, dan gunakan tab Alat DM untuk bantuan improvisasi cepat.",
        ],
        en: [
          "Zoom/pan the map freely (wheel/pinch/slider), drop location pins, or upload custom maps.",
          "Manage NPCs with strictly DM-only secrets hidden automatically from players.",
          "Track Quests, Factions, and use DM Tools for fast improvisation.",
        ],
      },
    },
    player: {
      title: { id: "Atlas Dunia & Papan Quest", en: "World Atlas & Quest Board" },
      bullets: {
        id: [
          "Geser dan perbesar peta dunia (cubit 2 jari di HP / scroll di PC), lalu ketuk pin untuk info lokasi.",
          "Buka tab NPC, Quest, dan Faksi untuk mengingat karakter penting dan misi aktif party.",
          "Catatan rahasia DM disaring otomatis sehingga kamu bebas menjelajah tanpa spoiler.",
        ],
        en: [
          "Pan and zoom the realm map (pinch on mobile / scroll on PC) and tap pins for lore.",
          "Check NPCs, Quests, and Factions tabs to track allies and active objectives.",
          "DM-only secrets are hidden automatically so you can explore spoiler-free.",
        ],
      },
    },
  },
  combat: {
    dm: {
      title: { id: "Pelacak Pertarungan (DM)", en: "Combat Tracker (DM)" },
      bullets: {
        id: [
          "Susun encounter baru, kocok inisiatif monster, lalu klik 'Mulai Pertarungan' untuk mengaktifkan giliran.",
          "Gunakan tombol Serang (auto Hit/Miss/Crit vs AC) atau tombol Damage/Heal untuk memperbarui HP secara live.",
          "Klik 'Kembali ke Campaign' di kiri atas kapan saja untuk balik ke Panduan Cerita tanpa kehilangan encounter.",
        ],
        en: [
          "Build encounters, roll monster initiatives, and click 'Start Combat' to activate turns.",
          "Use Attack (auto Hit/Miss/Crit vs AC) or Damage/Heal buttons to sync HP live.",
          "Click 'Back to Campaign' anytime to jump back to your Story Guide without losing state.",
        ],
      },
    },
    player: {
      title: { id: "Cara Main di Pertarungan", en: "Combat Guide (Player)" },
      bullets: {
        id: [
          "Urutan bertarung mengikuti angka Init dari tertinggi ke terendah — perhatikan label 'Giliran Aktif'.",
          "Saat giliran karaktermu tiba, klik tombol emas 'Serang' untuk memilih target dan melempar serangan otomatis.",
          "HP, kondisi status, dan hasil serangan langsung tersinkronisasi ke layar semua pemain.",
        ],
        en: [
          "Turn order follows Initiative from highest to lowest — watch for the 'Active Turn' badge.",
          "On your turn, click the gold 'Attack' button to pick a target and roll hit/damage automatically.",
          "HP changes, conditions, and attack logs sync live across everyone's screens.",
        ],
      },
    },
  },
  compendium: {
    dm: {
      title: { id: "Kompendium Aturan (DM)", en: "Rules Compendium (DM)" },
      bullets: {
        id: [
          "Cari cepat referensi Mantra, Bestiarium Monster, Senjata/Zirah, dan aturan dasar D&D 5e.",
          "Tambahkan monster langsung ke encounter aktif atau buat monster kustom dari tab Monster.",
          "Cocok dibuka di tengah sesi saat perlu cek efek mantra, harga item, atau stat monster.",
        ],
        en: [
          "Look up Spells, Monster statblocks, Equipment, and core D&D 5e rules in seconds.",
          "Add monsters straight into an active encounter or forge custom monsters from Bestiary.",
          "Keep it handy mid-session to verify spell effects, item stats, and monster CR.",
        ],
      },
    },
    player: {
      title: { id: "Ensiklopedia D&D 5e", en: "D&D 5e Encyclopedia" },
      bullets: {
        id: [
          "Pelajari daftar Mantra (Cantrip hingga Level 5) dan langsung tambahkan ke karaktermu.",
          "Cek daftar senjata, zirah, berat barang, dan daftar 18 Skill dasar D&D di tab Aturan.",
          "Gunakan kotak pencarian dan tombol Filter untuk menemukan mantra sesuai kelasmu.",
        ],
        en: [
          "Browse Spells (Cantrips to Level 5) and add them straight to your character.",
          "Inspect weapons, armor AC, item weights, and the 18 core skills under Rules.",
          "Use Search and Filters to find spells matching your character's class.",
        ],
      },
    },
  },
  spells: {
    dm: {
      title: { id: "Kitab Mantra (DM)", en: "Spellbook Reference (DM)" },
      bullets: {
        id: [
          "Filter mantra berdasarkan kelas, level, aliran sihir, waktu cast, dan status Konsentrasi.",
          "Tandai bintang Favorit pada mantra yang sering dipakai NPC penyihir atau Boss.",
          "Klik kartu mantra untuk membaca jangkauan, durasi, dan efek di slot level tinggi.",
        ],
        en: [
          "Filter spells by class, level, school, casting time, and Concentration.",
          "Star favorite spells commonly cast by enemy mages and bosses.",
          "Click any spell card to inspect range, duration, and upcasting effects.",
        ],
      },
    },
    player: {
      title: { id: "Kitab Mantra Pemain", en: "Player Spellbook" },
      bullets: {
        id: [
          "Pilih karaktermu di dropdown 'Tambahkan ke', lalu klik '+' untuk memasukkan mantra ke lembar karakter.",
          "Cantrip (Level 0) bebas dipakai berkali-kali; mantra Level 1+ membutuhkan Slot Mantra.",
          "Tandai bintang Favorit agar mantra andalanmu mudah ditemukan saat bertarung.",
        ],
        en: [
          "Select your hero in 'Assign to', then click '+' to add spells straight to your sheet.",
          "Cantrips (Level 0) are unlimited; Level 1+ spells expend Spell Slots.",
          "Star favorites so your go-to spells are effortless to find in combat.",
        ],
      },
    },
  },
  monsters: {
    dm: {
      title: { id: "Bestiarium Monster (DM)", en: "Monster Bestiary (DM)" },
      bullets: {
        id: [
          "Saring monster berdasarkan CR (tingkat bahaya), tipe makhluk, ukuran, dan habitat.",
          "Pilih encounter di atas lalu klik '+ Encounter' untuk memasukkan monster langsung ke Combat Tracker.",
          "Klik '+ Monster Kustom' untuk menciptakan musuh atau Boss orisinal sendiri.",
        ],
        en: [
          "Filter monsters by Challenge Rating (CR), creature type, size, and environment.",
          "Pick a target encounter above and click '+ Encounter' to drop monsters into Combat.",
          "Click '+ Custom Monster' to craft original foes or campaign bosses.",
        ],
      },
    },
    player: {
      title: { id: "Bestiarium Makhluk", en: "Creature Bestiary" },
      bullets: {
        id: [
          "Pelajari jenis-jenis makhluk fantasi D&D, ukuran tubuh, dan habitat tempat mereka hidup.",
          "Angka CR menunjukkan tingkat bahaya: CR 1 setara tantangan untuk 4 petualang Level 1.",
          "Klik kartu makhluk untuk melihat ilustrasi dan informasi dasarnya.",
        ],
        en: [
          "Explore D&D creature types, sizes, and natural habitats.",
          "Challenge Rating (CR) gauges danger: CR 1 matches four Level 1 adventurers.",
          "Click any card to view creature details and artwork.",
        ],
      },
    },
  },
  journal: {
    dm: {
      title: { id: "Jurnal & Kronik Sesi (DM)", en: "Session Journal (DM)" },
      bullets: {
        id: [
          "Catat jadwal sesi baru, ringkasan cerita publik, loot, serta Catatan Rahasia khusus DM.",
          "Pemain hanya melihat rekap publik sementara catatan rahasia DM tetap terkunci oleh RLS.",
          "Klik 'Buka Ruang Kerja' untuk langsung kembali ke detail campaign & Panduan Cerita.",
        ],
        en: [
          "Log upcoming sessions, public recaps, loot, and private DM-only prep notes.",
          "Players only see public recaps while DM notes remain locked by database RLS.",
          "Click 'Open Workspace' to return straight to your campaign & Story Guide.",
        ],
      },
    },
    player: {
      title: { id: "Jurnal Petualangan Party", en: "Party Chronicle" },
      bullets: {
        id: [
          "Baca rekap sesi sebelumnya agar tidak lupa jalan cerita, NPC yang ditemui, dan harta yang didapat.",
          "Cek tanggal sesi bermain berikutnya yang telah dijadwalkan oleh DM.",
          "Gunakan jurnal ini sebagai pengingat cepat sebelum sesi D&D dimulai.",
        ],
        en: [
          "Read past session recaps to recall story beats, NPCs met, and loot found.",
          "Check the date and time of the next scheduled game session.",
          "Skim the latest entry before game night to jump right back into character.",
        ],
      },
    },
  },
  homebrew: {
    dm: {
      title: { id: "Bengkel Homebrew (DM)", en: "Homebrew Workshop (DM)" },
      bullets: {
        id: [
          "Ciptakan sihir, item sihir, monster, kelas, atau aturan meja kustom khusus untuk duniamu.",
          "Atur visibilitas: Pribadi (hanya kamu), Campaign (terlihat party), atau Dibagikan.",
          "Duplikasi karya lama dengan 1 klik untuk membuat variasi item atau musuh lebih cepat.",
        ],
        en: [
          "Forge custom spells, magic items, monsters, classes, or house rules for your world.",
          "Choose visibility: Private (DM only), Campaign (shared with party), or Shared.",
          "Duplicate existing creations in 1 click to iterate on variants quickly.",
        ],
      },
    },
    player: {
      title: { id: "Bengkel Homebrew", en: "Homebrew Workshop" },
      bullets: {
        id: [
          "Lihat item sihir, mantra, atau aturan rumah khusus yang dibagikan DM untuk campaign-mu.",
          "Rancang ide mantra, senjata unik, atau latar belakang kustom lalu simpan untuk didiskusikan dengan DM.",
          "Gunakan filter kategori untuk menemukan konten buatan meja bermainmu dengan cepat.",
        ],
        en: [
          "Browse custom magic items, spells, or house rules shared by your DM.",
          "Draft your own custom spell, item, or background concepts to pitch to your DM.",
          "Filter by category to quickly locate your table's custom creations.",
        ],
      },
    },
  },
  printables: {
    dm: {
      title: { id: "Unduh & Cetak Aset Meja (DM)", en: "Printable Tabletop Assets (DM)" },
      bullets: {
        id: [
          "Unduh peta dunia resolusi tinggi atau langsung cetak kertas A4/A3 lengkap dengan garis grid opsional.",
          "Peta kustom yang kamu unggah di Atlas Dunia otomatis ikut muncul di daftar cetak ini.",
          "Buka tab Karakter untuk mencetak lembar A4/PDF atau kartu bergambar PNG bagi pemain offline.",
        ],
        en: [
          "Download high-res world maps or print them directly on A4/A3 with an optional grid overlay.",
          "Custom maps uploaded in World Atlas automatically appear ready to print here.",
          "Switch to Characters to print A4/PDF sheets or PNG cards for in-person tables.",
        ],
      },
    },
    player: {
      title: { id: "Cetak Peta & Lembar Karakter", en: "Print Maps & Character Sheets" },
      bullets: {
        id: [
          "Buka tab 'Karakter Kamu' untuk mencetak lembar karakter A4/PDF atau mengunduh Kartu PNG bergambar.",
          "Cocok dibawa saat bermain D&D tatap muka di meja tanpa harus membuka HP terus-menerus.",
          "Kamu juga bisa mengunduh peta dunia petualangan untuk referensi pribadi.",
        ],
        en: [
          "Open 'Your Characters' to print A4/PDF character sheets or download illustrated PNG cards.",
          "Perfect for in-person tabletop sessions so you don't need to stare at a screen.",
          "Download adventure realm maps anytime for offline reference.",
        ],
      },
    },
  },
  settings: {
    dm: {
      title: { id: "Pengaturan Akun & Aturan", en: "Account & Ruleset Settings" },
      bullets: {
        id: [
          "Ubah nama tampilanmu yang terlihat oleh pemain di campaign, log dadu, dan notifikasi.",
          "Pilih versi aturan default (D&D 5e 2024 atau 2014) saat membuat campaign atau karakter baru.",
          "Tinjau lisensi konten terbuka SRD 5.1 & 5.2 yang digunakan platform ini.",
        ],
        en: [
          "Update your display name shown across campaigns, dice logs, and notifications.",
          "Choose your default ruleset (D&D 5e 2024 or 2014) for new campaigns and heroes.",
          "Review the SRD 5.1 & 5.2 open content attribution used by Codex Arcana.",
        ],
      },
    },
    player: {
      title: { id: "Pengaturan Profil Pemain", en: "Player Profile Settings" },
      bullets: {
        id: [
          "Atur nama tampilan dan username agar teman party serta DM mudah mengenalimu.",
          "Pilih preferensi buku aturan D&D 5e (2024 atau 2014) untuk pembuat karaktermu.",
          "Perubahan profil langsung tersimpan ke akunmu di semua campaign.",
        ],
        en: [
          "Customize your display name and handle so your DM and party recognize you.",
          "Set your preferred D&D 5e ruleset (2024 or 2014) for character creation.",
          "Changes sync immediately across all campaigns you belong to.",
        ],
      },
    },
  },
};

export function PageHelpTooltip({
  pageKey,
  role: explicitRole,
  locale: explicitLocale,
  className,
}: {
  pageKey: PageHelpKey;
  role?: AppViewerRole;
  locale?: Locale;
  className?: string;
}) {
  const { locale: i18nLocale } = useI18n();
  const contextRole = useActiveRole();
  const role: AppViewerRole = explicitRole ?? contextRole;
  const locale: Locale = explicitLocale ?? i18nLocale;

  const entry = PAGE_HELP_CONTENT[pageKey][role];
  const title = locale === "en" ? entry.title.en : entry.title.id;
  const bullets = locale === "en" ? entry.bullets.en : entry.bullets.id;

  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          aria-label={`Panduan halaman: ${title}`}
          title={title}
          className={cn(
            "inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border/80 bg-obsidian/80 text-ink-muted transition-colors hover:border-gold/60 hover:bg-gold/15 hover:text-gold-bright focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold",
            className,
          )}
        >
          <HelpCircle className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="z-50 w-72 sm:w-80 rounded-lg border border-gold/40 bg-obsidian p-3.5 text-xs leading-relaxed text-parchment shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-border/70 pb-1.5">
          <p className="font-display text-xs font-semibold tracking-wide text-gold-bright">
            {title}
          </p>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
              role === "dm"
                ? "bg-gold/15 text-gold border border-gold/35"
                : "bg-surface text-ink-secondary border border-border",
            )}
          >
            {role === "dm" ? (
              <>
                <Crown className="size-2.5" /> DM
              </>
            ) : (
              <>
                <User className="size-2.5" /> {locale === "en" ? "Player" : "Pemain"}
              </>
            )}
          </span>
        </div>
        <ul className="list-disc space-y-1.5 pl-4 text-ink-secondary">
          {bullets.map((line, i) => (
            <li key={i} className="leading-snug">
              {line}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
