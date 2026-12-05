import type { Locale } from "./translations";
import {
  convertFeetTextToSquares,
  replaceFeetUnitsWithSquares,
} from "@/game/rules/grid-units";

const CASTING_TIME_ID: Record<string, string> = {
  Action: "Action",
  "1 action": "1 Action",
  "Bonus Action": "Bonus Action",
  "1 bonus action": "1 Bonus Action",
  Reaction: "Reaction",
  "1 reaction": "1 Reaction",
  "1 minute": "1 menit",
  "10 minutes": "10 menit",
  "1 hour": "1 jam",
};

const DURATION_ID: Record<string, string> = {
  Instantaneous: "Seketika",
  "1 round": "1 ronde",
  "1 minute": "1 menit",
  "10 minutes": "10 menit",
  "1 hour": "1 jam",
  "8 hours": "8 jam",
  "24 hours": "24 jam",
  "Up to 1 minute": "Hingga 1 menit",
  "Up to 10 minutes": "Hingga 10 menit",
  "Up to 1 hour": "Hingga 1 jam",
};

const PROFICIENCY_ID: Record<string, string> = {
  "Simple weapons": "Senjata sederhana",
  "Martial weapons": "Senjata perang",
  "Martial light weapons": "Senjata perang ringan",
  "Martial finesse or light weapons": "Senjata perang finesse / ringan",
  "Light armor": "Zirah ringan",
  "Medium armor": "Zirah sedang",
  "Heavy armor": "Zirah berat",
  Shields: "Perisai",
  "Artisan's Tools": "Peralatan Pengrajin",
  "Calligrapher's Supplies": "Alat Kaligrafi",
  "Gaming Set": "Set Permainan",
  "Thieves' Tools": "Alat Pencuri",
};

const CREATURE_TYPE_ID: Record<string, string> = {
  Beast: "Binatang Buas",
  Dragon: "Naga",
  Elemental: "Elemental",
  Fey: "Fey",
  Giant: "Raksasa",
  Humanoid: "Humanoid",
  Monstrosity: "Monstrositas",
  Undead: "Mayat Hidup",
  Fiend: "Iblis",
  Aberration: "Aberasi",
  Construct: "Konstruk",
  Celestial: "Selestial",
  Ooze: "Lendir (Ooze)",
  Plant: "Tumbuhan",
};

const SPECIES_DESC_ID: Record<string, string> = {
  human: "Makhluk fana yang mudah beradaptasi dan penuh ambisi di berbagai penjuru dunia.",
  elf: "Makhluk anggun berdarah Fey yang selaras dengan sihir, alam, dan ingatan panjang.",
  dwarf: "Pengrajin, penjaga, dan penambang tangguh yang ditempa di benteng pegunungan.",
  halfling: "Kaum lincah dan cerdik yang diberkahi keberuntungan luar biasa serta keberanian tenang.",
  dragonborn: "Keturunan naga yang gagah dengan napas elemen dan sisik yang tahan banting.",
  gnome: "Cendekiawan, ilusionis, dan penemu kreatif yang selalu dipenuhi rasa ingin tahu.",
  orc: "Pengelana dan pejuang tak kenal menyerah yang tersohor karena ketangguhan tempurnya.",
  tiefling: "Manusia berdarah alam bawah yang menentukan takdir dan jalannya sendiri.",
  goliath: "Keturunan raksasa bertubuh menjulang yang tangguh di puncak tebing dan gunung es.",
};

const SPECIES_TRAIT_ID: Record<string, string> = {
  "human:Resourceful": "Mendapat Heroic Inspiration setiap selesai Istirahat Panjang (Long Rest).",
  "human:Skillful": "Mendapat profisiensi pada satu skill pilihanmu.",
  "human:Versatile": "Mendapat satu Origin Feat pilihanmu.",
  "elf:Darkvision": "Melihat dalam cahaya redup hingga 60 kaki seperti cahaya terang, dan dalam gelap seperti redup.",
  "elf:Fey Ancestry": "Advantage pada saving throw untuk menghindari atau mengakhiri kondisi Charmed.",
  "elf:Keen Senses": "Profisiensi pada Insight, Perception, atau Survival.",
  "elf:Trance": "Menyelesaikan Istirahat Panjang hanya dalam 4 jam meditasi.",
  "dwarf:Darkvision": "Penglihatan gelap (Darkvision) hingga jarak 120 kaki.",
  "dwarf:Dwarven Resilience": "Ketahanan terhadap damage Racun dan Advantage pada save melawan kondisi Poisoned.",
  "dwarf:Dwarven Toughness": "HP maksimal bertambah +1 untuk setiap level karakter.",
  "dwarf:Stonecunning": "Mendapat Tremorsense 60 kaki di permukaan batu sebagai Aksi Bonus.",
  "halfling:Brave": "Advantage pada saving throw untuk menghindari atau mengakhiri kondisi Frightened.",
  "halfling:Halfling Nimbleness": "Dapat bergerak melewati ruang makhluk yang minimal satu tingkat ukuran lebih besar.",
  "halfling:Luck": "Saat mendapat angka 1 pada d20, kamu boleh melempar ulang dadu dan memakai hasil baru.",
  "halfling:Naturally Stealthy": "Dapat mengambil aksi Hide meski hanya terlindung oleh makhluk yang lebih besar.",
  "dragonborn:Draconic Ancestry": "Memilih garis keturunan naga yang menentukan elemen Breath Weapon dan Damage Resistance.",
  "dragonborn:Breath Weapon": "Mengembuskan energi elemen dalam kerucut 15 kaki atau garis 30 kaki (1d10, naik sesuai level).",
  "dragonborn:Damage Resistance": "Ketahanan terhadap tipe damage sesuai garis keturunan nagamu.",
  "dragonborn:Darkvision": "Penglihatan gelap (Darkvision) hingga jarak 60 kaki.",
  "gnome:Darkvision": "Penglihatan gelap (Darkvision) hingga jarak 60 kaki.",
  "gnome:Gnomish Cunning": "Advantage pada saving throw Kecerdasan (INT), Kebijaksanaan (WIS), dan Karisma (CHA).",
  "gnome:Gnomish Lineage": "Kemampuan sihir minor dari garis keturunan Forest atau Rock Gnome.",
  "orc:Adrenaline Rush": "Mengambil aksi Dash sebagai Aksi Bonus dan mendapat Temp HP sebesar Bonus Profisiensi.",
  "orc:Darkvision": "Penglihatan gelap (Darkvision) hingga jarak 120 kaki.",
  "orc:Relentless Endurance": "Saat HP turun ke 0 tanpa langsung tewas, bertahan di 1 HP sekali per Istirahat Panjang.",
  "tiefling:Darkvision": "Penglihatan gelap (Darkvision) hingga jarak 60 kaki.",
  "tiefling:Fiendish Legacy": "Ketahanan dan mantra bawaan dari warisan Abyssal, Chthonic, atau Infernal.",
  "tiefling:Otherworldly Presence": "Menguasai cantrip Thaumaturgy secara alami.",
  "goliath:Giant Ancestry": "Memanggil anugerah supernatural dari garis raksasa Awan, Api, Es, Bukit, Batu, atau Badai.",
  "goliath:Large Form": "Di level 5, dapat membesar ke ukuran Besar selama 10 menit dengan Advantage cek Kekuatan.",
  "goliath:Powerful Build": "Advantage untuk lepas dari Grappled dan dihitung satu ukuran lebih besar untuk beban bawaan.",
};

const CLASS_DESC_ID: Record<string, string> = {
  barbarian: "Pejuang garang yang menyalurkan amarah purba dan menahan serangan mematikan.",
  bard: "Pengelana dan penenun musik, kata-kata, serta resonansi sihir yang menginspirasi sekutu.",
  cleric: "Penyalur kuasa suci yang menyembuhkan sekutu dan menghukum musuh keyakinannya.",
  druid: "Penjaga alam liar yang mengendalikan badai elemen serta wujud satwa.",
  fighter: "Ahli senjata tempur, taktik medan perang, dan disiplin baja di garis depan.",
  monk: "Petarung bela diri asketis yang memusatkan energi batin untuk serangan secepat kilat.",
  paladin: "Ksatria bersumpah suci yang berdiri teguh menantang kegelapan.",
  ranger: "Pelacak ulung dan penjaga cakrawala yang memadukan panahan, baja, dan sihir alam.",
  rogue: "Penjelajah bayangan, penyusup, dan penyerang presisi yang mengandalkan kecerdikan mematikan.",
  sorcerer: "Pengguna sihir murni bawaan garis keturunan yang dibentuk oleh kekuatan tekad.",
  warlock: "Pencari perjanjian terlarang yang menguasai invokasi dan Pact Magic cepat pulih.",
  wizard: "Cendekiawan sihir berdisiplin yang mempelajari misteri terdalam ilmu arkanum.",
};

const CLASS_FEATURE_ID: Record<string, string> = {
  "barbarian:Rage": "Masuk mode Amarah sebagai Aksi Bonus: tahan damage Bludgeoning/Piercing/Slashing, bonus damage jarak dekat STR, serta Advantage cek & save STR.",
  "barbarian:Unarmored Defense": "Saat tanpa zirah, AC menjadi 10 + mod DEX + mod CON (boleh memakai perisai).",
  "barbarian:Weapon Mastery": "Menguasai properti Weapon Mastery dari dua senjata jarak dekat.",
  "bard:Bardic Inspiration": "Memberikan dadu Inspirasi d6 sebagai Aksi Bonus (pemakaian = mod CHA, minimal 1).",
  "bard:Spellcasting": "Merapal mantra Bard yang disiapkan menggunakan Karisma (CHA).",
  "cleric:Spellcasting": "Menyiapkan dan merapal mantra Cleric menggunakan Kebijaksanaan (WIS).",
  "cleric:Divine Order": "Pilih Protector (zirah berat & senjata perang) atau Thaumaturge (cantrip ekstra & bonus Arcana/Religion).",
  "druid:Druidic": "Menguasai bahasa rahasia Druidic dan selalu menyiapkan mantra Speak with Animals.",
  "druid:Primal Order": "Pilih Magician (fokus sihir) atau Warden (zirah sedang & senjata perang).",
  "druid:Spellcasting": "Menyiapkan dan merapal mantra Druid menggunakan Kebijaksanaan (WIS).",
  "fighter:Fighting Style": "Mendapat feat Gaya Bertarung seperti Defense, Dueling, atau Great Weapon Fighting.",
  "fighter:Second Wind": "Sebagai Aksi Bonus, memulihkan HP sebesar 1d10 + level Fighter.",
  "fighter:Weapon Mastery": "Menguasai tiga jenis senjata Sederhana atau Senjata Perang.",
  "monk:Martial Arts": "Gunakan DEX untuk serangan tanpa senjata & senjata Monk, dadu d6 Martial Arts, serta serangan tanpa senjata sebagai Aksi Bonus.",
  "monk:Unarmored Defense": "Saat tanpa zirah dan tanpa perisai, AC menjadi 10 + mod DEX + mod WIS.",
  "paladin:Lay on Hands": "Cadangan penyembuhan sebesar 5 × level Paladin untuk memulihkan HP atau menghapus kondisi Poisoned.",
  "paladin:Spellcasting": "Menyiapkan dan merapal mantra Paladin menggunakan Karisma (CHA).",
  "paladin:Weapon Mastery": "Menguasai properti Weapon Mastery dari dua senjata.",
  "ranger:Spellcasting": "Menyiapkan dan merapal mantra Ranger menggunakan Kebijaksanaan (WIS).",
  "ranger:Favored Enemy": "Selalu menyiapkan Hunter's Mark dan dapat merapalnya dua kali tanpa slot per Istirahat Panjang.",
  "ranger:Weapon Mastery": "Menguasai properti Weapon Mastery dari dua senjata.",
  "rogue:Expertise": "Menggandakan Bonus Profisiensi pada dua skill yang dikuasai.",
  "rogue:Sneak Attack": "Memberi tambahan 1d6 damage sekali per giliran dengan senjata Finesse/Jarak Jauh saat Advantage atau ada sekutu di dekat target.",
  "rogue:Thieves' Cant": "Menguasai sandi rahasia Thieves' Cant dan satu bahasa tambahan.",
  "sorcerer:Spellcasting": "Merapal mantra Sorcerer dengan sihir bawaan Karisma (CHA).",
  "sorcerer:Innate Sorcery": "Lepaskan lonjakan arkanum sebagai Aksi Bonus selama 1 menit: +1 Spell Save DC dan Advantage pada serangan mantra Sorcerer.",
  "warlock:Eldritch Invocations": "Mempelajari satu Eldritch Invocation seperti Pact of the Blade, Pact of the Tome, atau Agonizing Blast.",
  "warlock:Pact Magic": "Merapal mantra Warlock memakai Karisma; slot Pact Magic pulih saat Istirahat Pendek atau Panjang.",
  "wizard:Spellcasting": "Memelihara buku mantra dan menyiapkan mantra Wizard menggunakan Kecerdasan (INT).",
  "wizard:Ritual Adept": "Merapal mantra ritual apa pun di buku mantramu tanpa perlu disiapkan terlebih dahulu.",
  "wizard:Arcane Recovery": "Sekali sehari setelah Istirahat Pendek, pulihkan slot mantra hingga setengah level Wizard (dibulatkan ke atas).",
};

const BACKGROUND_DESC_ID: Record<string, string> = {
  acolyte: "Pelayan taat yang terlatih dalam ritus suci, kitab, dan pengetahuan kuil.",
  criminal: "Veteran sindikat lorong gelap, pencurian terencana, dan jaringan bawah tanah.",
  "folk-hero": "Pahlawan rakyat yang bangkit dari kalangan sederhana lewat keberanian di saat genting.",
  noble: "Pewaris keluarga berpengaruh yang menguasai etiket istana, diplomasi, dan lambang bangsawan.",
  sage: "Penjaga manuskrip kuno, peta bintang, dan catatan sejarah yang terlupakan.",
  soldier: "Prajurit berpengalaman yang terlatih dalam formasi perang, tugas jaga, dan disiplin medan.",
};

const BACKGROUND_FEATURE_ID: Record<string, { name: string; desc: string }> = {
  acolyte: {
    name: "Suaka Kuil",
    desc: "Pemuka agama dan kuil sekeyakinan bersedia memberimu tempat berlindung, perawatan sederhana, dan nasihat.",
  },
  criminal: {
    name: "Kontak Dunia Bawah",
    desc: "Memiliki penghubung terpercaya ke penadah, penyelundup, dan bisikan serikat gelap.",
  },
  "folk-hero": {
    name: "Keramahan Rakyat",
    desc: "Rakyat biasa bersedia melindungi dan menyembunyikanmu selama kamu membela komunitas mereka.",
  },
  noble: {
    name: "Kedudukan Terhormat",
    desc: "Kalangan bangsawan menyambutmu di istana dan jamuan, sementara rakyat mengenali lambang keluargamu.",
  },
  sage: {
    name: "Peneliti Ulung",
    desc: "Saat tidak mengetahui suatu informasi, kamu tahu perpustakaan, arsip, atau cendekiawan mana yang menyimpannya.",
  },
  soldier: {
    name: "Pangkat Militer",
    desc: "Veteran dan pasukan garnisun mengenali pangkat lamamu dan memberimu akses serta rasa hormat di perkemahan.",
  },
};

const SPELL_ID: Record<string, { desc: string; higher?: string }> = {
  "eldritch-blast": {
    desc: "Lontarkan berkas energi force yang menyambar. Lakukan Ranged Spell Attack ke satu makhluk atau objek dalam Range; jika kena, target menerima 1d10 damage Force.",
    higher: "Menciptakan berkas tambahan di level karakter lebih tinggi: 2 berkas di level 5, 3 di level 11, dan 4 di level 17.",
  },
  "fire-bolt": {
    desc: "Luncurkan percikan api ke satu makhluk atau objek dalam Range. Lakukan Ranged Spell Attack; jika kena, target menerima 1d10 damage Fire.",
    higher: "Damage bertambah +1d10 di level 5 (2d10), level 11 (3d10), dan level 17 (4d10).",
  },
  guidance: {
    desc: "Sentuh (Touch) satu makhluk yang bersedia dan pilih satu skill. Selama Concentration aktif, makhluk tersebut menambahkan 1d4 pada cek skill tersebut.",
  },
  light: {
    desc: "Sentuh (Touch) satu objek berukuran Besar atau lebih kecil yang tidak dipegang musuh. Objek memancarkan Cahaya Terang radius 20 ft dan Cahaya Redup 20 ft tambahan.",
  },
  "mage-hand": {
    desc: "Tangan spektral melayang muncul di titik dalam Range. Dapat memanipulasi benda, membuka pintu/peti tak terkunci, atau menuang botol (maks 10 lb); tidak bisa melakukan Attack.",
  },
  prestidigitation: {
    desc: "Melakukan trik sihir ringan: efek sensorik tak berbahaya, menyalakan/memadamkan lilin atau obor, membersihkan/mengotori benda, mengubah suhu/rasa, atau memunculkan pernak-pernik sesaat.",
  },
  "sacred-flame": {
    desc: "Cahaya bak api turun menyambar makhluk yang terlihat dalam Range. Target wajib lolos Dexterity Saving Throw (mengabaikan cover) atau menerima 1d8 damage Radiant.",
    higher: "Damage bertambah +1d8 di level 5 (2d8), level 11 (3d8), dan level 17 (4d8).",
  },
  "vicious-mockery": {
    desc: "Lontarkan rentetan ejekan sihir pada makhluk yang mendengarmu. Jika gagal Wisdom Saving Throw, target menerima 1d6 damage Psychic dan terkena Disadvantage pada Attack berikutnya.",
    higher: "Damage bertambah +1d6 di level 5 (2d6), level 11 (3d6), dan level 17 (4d6).",
  },
  bless: {
    desc: "Berkati hingga tiga makhluk dalam Range. Setiap kali target melakukan Attack atau Saving Throw sebelum mantra berakhir, tambahkan 1d4 pada hasilnya.",
    higher: "Menambah 1 target ekstra untuk setiap level Spell Slot di atas level 1.",
  },
  "cure-wounds": {
    desc: "Makhluk yang kamu sentuh (Touch) mendapatkan Heal dan memulihkan Hit Points sebesar 2d8 + modifier kemampuan sihirmu.",
    higher: "Jumlah Heal bertambah +2d8 untuk setiap level Spell Slot di atas level 1.",
  },
  "detect-magic": {
    desc: "Merasakan keberadaan efek sihir dalam Range 30 ft dan dapat menggunakan Action untuk mengenali aura serta aliran sihirnya.",
  },
  "faerie-fire": {
    desc: "Objek dan makhluk di dalam kubus 20 ft diselimuti cahaya biru, hijau, atau ungu jika gagal Dexterity Saving Throw. Attack terhadap target mendapat Advantage dan target tidak bisa memanfaatkan status Invisible.",
  },
  "guiding-bolt": {
    desc: "Kilatan cahaya suci melesat ke arah makhluk. Lakukan Ranged Spell Attack; jika kena, target menerima 4d6 damage Radiant dan Attack berikutnya ke target mendapat Advantage.",
    higher: "Damage bertambah +1d6 untuk setiap level Spell Slot di atas level 1.",
  },
  "healing-word": {
    desc: "Satu makhluk pilihanmu yang terlihat dalam Range mendapatkan Heal dan memulihkan Hit Points sebesar 2d4 + modifier kemampuan sihirmu.",
    higher: "Jumlah Heal bertambah +2d4 untuk setiap level Spell Slot di atas level 1.",
  },
  hex: {
    desc: "Kutuk satu makhluk dalam Range: berikan tambahan 1d6 damage Necrotic setiap kali Attack-mu mengenainya, serta berikan Disadvantage pada cek ability yang kamu pilih.",
    higher: "Durasi menjadi 4 jam dengan Spell Slot level 2, 8 jam di level 3–4, atau 24 jam di level 5+.",
  },
  "hunters-mark": {
    desc: "Tandai mangsa secara mistis dalam Range. Berikan tambahan 1d6 damage Force tiap kali Attack-mu mengenainya, serta Advantage pada cek Perception/Survival untuk melacaknya.",
    higher: "Durasi hingga 8 jam dengan Spell Slot level 3–4, atau 24 jam dengan Spell Slot level 5+.",
  },
  "mage-armor": {
    desc: "Sentuh (Touch) satu makhluk tanpa zirah yang bersedia; Armor Class (AC) dasarnya menjadi 13 + modifier DEX hingga mantra berakhir atau ia mengenakan zirah.",
  },
  "magic-missile": {
    desc: "Menciptakan tiga panah cahaya force yang otomatis mengenai makhluk pilihanmu yang terlihat dalam Range, masing-masing menghasilkan 1d4 + 1 damage Force.",
    higher: "Menambah 1 panah sihir ekstra untuk setiap level Spell Slot di atas level 1.",
  },
  "shield-spell": {
    desc: "Reaction saat terkena Attack atau menjadi target Magic Missile: mendapat bonus +5 AC (termasuk terhadap serangan pemicu) dan kebal terhadap Magic Missile hingga awal giliranmu berikutnya.",
  },
  sleep: {
    desc: "Makhluk pilihanmu dalam bola radius 5 ft harus lolos Wisdom Saving Throw atau menjadi Incapacitated hingga akhir giliran berikutnya, lalu tertidur (Unconscious) jika gagal Saving Throw kedua.",
  },
  thunderwave: {
    desc: "Gelombang kejut menyapu kubus 15 ft. Makhluk di dalamnya melakukan Constitution Saving Throw; jika gagal menerima 2d8 damage Thunder dan terdorong 10 ft, atau setengah damage jika berhasil.",
    higher: "Damage bertambah +1d8 untuk setiap level Spell Slot di atas level 1.",
  },
  "hold-person": {
    desc: "Pilih satu Humanoid yang terlihat dalam Range. Target harus lolos Wisdom Saving Throw atau lumpuh (Paralyzed) selama durasi (mengulang Saving Throw di akhir tiap gilirannya).",
    higher: "Menambah 1 target Humanoid ekstra untuk setiap level Spell Slot di atas level 2.",
  },
  invisibility: {
    desc: "Makhluk yang kamu sentuh (Touch) menjadi Invisible hingga mantra berakhir. Efek langsung berakhir jika target melakukan Attack, memberi damage, atau merapal mantra.",
    higher: "Menambah 1 target ekstra untuk setiap level Spell Slot di atas level 2.",
  },
  "lesser-restoration": {
    desc: "Sentuh (Touch) satu makhluk untuk menyembuhkan (Heal) satu kondisi padanya: Blinded, Deafened, Paralyzed, atau Poisoned.",
  },
  "misty-step": {
    desc: "Diselimuti kabut perak sesaat, kamu berteleportasi hingga 30 ft ke ruang kosong yang terlihat.",
  },
  "scorching-ray": {
    desc: "Lontarkan tiga berkas api ke target dalam Range. Lakukan Ranged Spell Attack untuk tiap berkas; jika kena, menghasilkan 2d6 damage Fire.",
    higher: "Menambah 1 berkas api ekstra untuk setiap level Spell Slot di atas level 2.",
  },
  shatter: {
    desc: "Ledakan dentingan keras meletus dalam bola radius 10 ft. Makhluk melakukan Constitution Saving Throw; menerima 3d8 damage Thunder jika gagal atau setengahnya jika berhasil.",
    higher: "Damage bertambah +1d8 untuk setiap level Spell Slot di atas level 2.",
  },
  "spiritual-weapon": {
    desc: "Menciptakan senjata spektral melayang yang melakukan Melee Spell Attack saat dirapal dan sebagai Bonus Action di giliran berikutnya, memberi 1d8 + modifier sihir damage Force.",
    higher: "Damage bertambah +1d8 untuk setiap level Spell Slot di atas level 2.",
  },
  web: {
    desc: "Memunculkan jaring lengket tebal memenuhi kubus 20 ft sebagai Medan Sulit yang mengaburkan pandangan dan mengikat (Restrained) makhluk yang gagal Dexterity Saving Throw.",
  },
  counterspell: {
    desc: "Reaction saat melihat makhluk dalam Range 60 ft merapal mantra: target melakukan Constitution Saving Throw; jika gagal, mantra musuh buyar tanpa efek (Spell Slot musuh tidak hangus).",
  },
  "dispel-magic": {
    desc: "Pilih satu makhluk, objek, atau efek sihir dalam Range. Mantra level 3 ke bawah langsung berakhir; untuk level lebih tinggi, lakukan cek kemampuan sihir (DC 10 + level mantra).",
    higher: "Otomatis mengakhiri mantra yang levelnya kurang dari atau sama dengan Spell Slot yang dipakai.",
  },
  fireball: {
    desc: "Kilatan terang melesat dari jarimu ke titik tujuan dan meledak menjadi bola api radius 20 ft. Makhluk melakukan Dexterity Saving Throw, menerima 8d6 damage Fire jika gagal atau setengah jika berhasil.",
    higher: "Damage bertambah +1d6 untuk setiap level Spell Slot di atas level 3.",
  },
  fly: {
    desc: "Sentuh (Touch) satu makhluk bersedia; selama Concentration bertahan, target memperoleh kecepatan terbang (Fly Speed) 60 ft dan dapat melayang di tempat.",
    higher: "Menambah 1 target ekstra untuk setiap level Spell Slot di atas level 3.",
  },
  haste: {
    desc: "Kecepatan target berlipat ganda, mendapat +2 AC, Advantage Dexterity Saving Throw, serta 1 Action tambahan tiap giliran (1 Weapon Attack, Dash, Disengage, Hide, atau Utilize). Target lemas 1 giliran saat efek selesai.",
  },
  "hypnotic-pattern": {
    desc: "Menenun pola warna memutar di kubus 30 ft. Makhluk yang melihatnya melakukan Wisdom Saving Throw; jika gagal menjadi Charmed, Incapacitated, dan Speed 0 hingga diguncang atau terkena damage.",
  },
  revivify: {
    desc: "Sentuh (Touch) satu makhluk yang baru tewas dalam 1 menit terakhir. Makhluk tersebut hidup kembali dengan 1 Hit Point.",
  },
  "spirit-guardians": {
    desc: "Roh pelindung mengelilingimu dalam pancaran 15 ft, memotong setengah kecepatan musuh dan memberi 3d8 damage Radiant atau Necrotic jika gagal Wisdom Saving Throw (setengah jika berhasil).",
    higher: "Damage bertambah +1d8 untuk setiap level Spell Slot di atas level 3.",
  },
  banishment: {
    desc: "Berusaha membuang satu makhluk yang terlihat ke alam dimensi aman (atau alam asalnya) jika gagal Charisma Saving Throw.",
    higher: "Menambah 1 target ekstra untuk setiap level Spell Slot di atas level 4.",
  },
  "dimension-door": {
    desc: "Teleportasi dirimu beserta hingga satu sekutu bersedia (ukuran Medium atau lebih kecil) dalam jarak 5 ft menuju titik mana pun hingga Range 500 ft.",
  },
  polymorph: {
    desc: "Mengubah makhluk dalam Range (Wisdom Saving Throw jika menolak) menjadi Beast dengan CR tidak melebihi level/CR target, memberikan Temp Hit Points sebesar HP Beast tersebut.",
  },
  "cone-of-cold": {
    desc: "Hembusan udara beku menyembur dalam kerucut 60 ft. Tiap makhluk melakukan Constitution Saving Throw, menerima 8d8 damage Cold jika gagal atau setengah jika berhasil.",
    higher: "Damage bertambah +1d8 untuk setiap level Spell Slot di atas level 5.",
  },
  "greater-restoration": {
    desc: "Alirkan energi positif pada makhluk yang disentuh (Touch) untuk menghapus 1 tingkat Exhaustion, Charmed, Petrified, kutukan, atau pengurangan ability/maksimum Hit Points.",
  },
};

const ITEM_DESC_ID: Record<string, string> = {
  dagger: "Belati bermata ganda seimbang untuk pertarungan jarak dekat maupun lempar.",
  handaxe: "Kapak satu tangan ringkas yang seimbang untuk tebasan dekat atau dilempar.",
  mace: "Gada berkepala besi berbilah di atas gagang yang diperkuat.",
  quarterstaff: "Tongkat kayu keras andalan pengelana, biksu, dan penyihir.",
  shortsword: "Pedang pendek lincah kesukaan pengintai dan rogue.",
  rapier: "Pedang duel ramping yang dirancang untuk tusukan cepat dan presisi.",
  longsword: "Pedang ksatria serbaguna yang dapat diayunkan satu atau dua tangan.",
  greatsword: "Pedang perang dua tangan yang mampu membelah musuh berzirah berat.",
  greataxe: "Kapak perang sabit raksasa untuk ayunan penghancur.",
  shortbow: "Busur lengkung ringkas yang cocok bagi pengintai lincah.",
  longbow: "Busur perang kayu yew tinggi dengan jarak tembak jauh.",
  "light-crossbow": "Busur silang ringan bertuas yang menembakkan anak panah berat.",
  "leather-armor": "Zirah kulit rebus yang melindungi dada dan bahu tanpa membatasi kelincahan.",
  "studded-leather": "Kulit lentur yang diperkuat paku keling baja rapat.",
  "chain-shirt": "Baju rantai baja saling mengunci yang dipakai di antara lapisan kain.",
  "scale-mail": "Zirah sisik logam bertumpuk dengan lapisan kulit di dalamnya.",
  breastplate: "Pelindung dada baja pas badan yang melindungi organ vital tanpa menghambat sembunyi.",
  "half-plate": "Pelat baja berbentuk khusus dipadukan pelindung kaki dan sarung tangan rantai.",
  "chain-mail": "Zirah rantai penuh dari kepala hingga lutut di atas bantalan tebal.",
  "plate-armor": "Set lengkap pelat baja berengsel dengan perlindungan tertinggi.",
  shield: "Perisai kayu atau baja yang diikat di lengan (+2 AC).",
  "explorers-pack": "Berisi ransel, alas tidur, alat makan, pemantik api, 10 obor, ransum 10 hari, kantong air, dan tali 50 kaki.",
  "burglars-pack": "Berisi ransel, bola besi, lonceng, 5 lilin, linggis, lentera bertudung, botol minyak, ransum, pemantik, kantong air, dan tali.",
  "priests-pack": "Berisi ransel, selimut, air suci, lampu, ransum 7 hari, jubah, dan pemantik api.",
  "scholars-pack": "Berisi ransel, buku, tinta, pena, lampu, 10 botol minyak, 10 lembar perkamen, dan pemantik api.",
  "thieves-tools": "Kunci pembobol, cermin kecil, gunting ramping, dan tang untuk melumpuhkan jebakan serta membuka kunci.",
  "herbalism-kit": "Kantong herbal, gunting tanaman, lumpang dan alu untuk meracik ramuan obat.",
  "healers-kit": "Perban, salep, dan bidai untuk menstabilkan makhluk ber-HP 0 tanpa cek Medicine.",
  "potion-of-healing": "Ramuan merah rubi yang memulihkan 2d4 + 2 HP saat diminum.",
  "longsword-plus-1": "Pedang berukir rune halus yang memberikan bonus +1 pada lemparan serangan dan damage.",
  "bag-of-holding": "Menampung hingga 500 pon barang dalam ruang dimensi 64 kaki kubik sambil hanya berbobot 5 pon.",
  "cloak-of-protection": "Memberikan bonus +1 pada Armor Class dan semua saving throw selama diselaraskan (attuned).",
};

const MONSTER_DESC_ID: Record<string, string> = {
  kobold: "Penggali reptil licik pemasang jebakan yang bertarung secara terkoordinasi dalam kawanan.",
  bandit: "Perampok jalanan, bajak laut, dan penjahat yang mengincar kafilah tanpa pengawalan.",
  goblin: "Penyergap lincah yang melesat dari bayangan lalu menghilang sebelum sempat dibalas.",
  skeleton: "Kerangka berderak yang dibangkitkan oleh sihir nekromansi untuk menjaga makam kuno.",
  wolf: "Pemburu berkelompok yang tanpa henti mengepung mangsa terpisah di hutan dan padang.",
  zombie: "Mayat hidup terseok yang digerakkan energi gelap dan sulit dijatuhkan.",
  hobgoblin: "Legiun prajurit disiplin yang bertempur dalam barisan perisai rapat penuh taktik.",
  "tough-warrior": "Tentara bayaran veteran, algojo, dan petarung tangguh pelabuhan.",
  bugbear: "Penguntit bayangan bertubuh tinggi besar dengan jangkauan serangan yang mengejutkan.",
  ghoul: "Pemakan bangkai makam yang cakar sedingin esnya mampu melumpuhkan makhluk hidup.",
  "giant-spider": "Predator laba-laba senyap yang bersarang di gua gelap dan tajuk hutan lebat.",
  gargoyle: "Penjaga batu bersayap yang bertengger mematung di menara katedral hingga mangsa lewat.",
  mimic: "Penyergap dungeon pengubah wujud yang menyamar sebagai peti harta, pintu, atau meja.",
  ogre: "Raksasa brutal yang didorong kerakusan dan kekuatan hantaman luar biasa.",
  owlbear: "Buas puncak berbulu yang memadukan keganasan beruang dengan ketajaman burung hantu.",
  basilisk: "Reptil berkaki delapan yang tatapan zamrudnya mengubah daging hidup menjadi batu rapuh.",
  wight: "Penguasa kuburan penuh dendam bersenjata baja pengisap nyawa dan pemimpin mayat hidup.",
  troll: "Monster kurus tinggi dengan regenerasi cepat yang hanya dapat ditumbangkan permanen dengan api atau asam.",
  wraith: "Bayangan roh penuh kebencian yang memadamkan kehangatan dan membangkitkan korban sebagai hantu.",
  "hill-giant": "Raksasa penyerbu yang mencabut pohon pinus sebagai gada dan memeras upeti desa.",
  "young-red-dragon": "Naga merah angkuh yang terobsesi menimbun emas dan menguasai wilayah gunung berapi.",
  vampire: "Bangsawan malam penguasa kabut, kawanan serigala, dan kastil bayangan.",
  "adult-black-dragon": "Penguasa rawa kejam yang napas asam korosifnya melarutkan reruntuhan batu dan zirah.",
  lich: "Penyihir agung abadi yang mengikat jiwanya pada filakteri arkanum demi keabadian.",
};

export function translateCastingTime(raw: string, locale: Locale): string {
  if (locale !== "id") return raw;
  return CASTING_TIME_ID[raw] ?? raw;
}

export function translateRangeText(raw: string, locale: Locale): string {
  return convertFeetTextToSquares(raw, locale);
}

export function translateDuration(raw: string, locale: Locale): string {
  if (locale !== "id") return raw;
  return DURATION_ID[raw] ?? raw;
}

export function translateProficiency(raw: string, locale: Locale): string {
  if (locale !== "id") return raw;
  return PROFICIENCY_ID[raw] ?? raw;
}

export function translateCreatureType(raw: string, locale: Locale): string {
  if (locale !== "id") return raw;
  return CREATURE_TYPE_ID[raw] ?? raw;
}

export function translateSpeciesDesc(
  slug: string,
  fallback: string,
  locale: Locale,
): string {
  if (locale !== "id") return fallback;
  return SPECIES_DESC_ID[slug] ?? fallback;
}

export function translateSpeciesTrait(
  speciesSlug: string,
  traitName: string,
  fallback: string,
  locale: Locale,
): string {
  const raw =
    locale !== "id"
      ? fallback
      : (SPECIES_TRAIT_ID[`${speciesSlug}:${traitName}`] ?? fallback);
  return replaceFeetUnitsWithSquares(raw);
}

export function translateClassDesc(
  slug: string,
  fallback: string,
  locale: Locale,
): string {
  if (locale !== "id") return fallback;
  return CLASS_DESC_ID[slug] ?? fallback;
}

export function translateClassFeature(
  classSlug: string,
  featureName: string,
  fallback: string,
  locale: Locale,
): string {
  const raw =
    locale !== "id"
      ? fallback
      : (CLASS_FEATURE_ID[`${classSlug}:${featureName}`] ?? fallback);
  return replaceFeetUnitsWithSquares(raw);
}

export function translateBackgroundDesc(
  slug: string,
  fallback: string,
  locale: Locale,
): string {
  if (locale !== "id") return fallback;
  return BACKGROUND_DESC_ID[slug] ?? fallback;
}

export function translateBackgroundFeature(
  slug: string,
  fallbackName: string,
  fallbackDesc: string,
  locale: Locale,
): { name: string; desc: string } {
  if (locale !== "id") return { name: fallbackName, desc: fallbackDesc };
  return (
    BACKGROUND_FEATURE_ID[slug] ?? { name: fallbackName, desc: fallbackDesc }
  );
}

function translateSpellFallbackId(raw: string): string {
  return raw
    .replace(/Healing increases by (\S+) for each spell slot level above (\d+)\.?/gi, "Jumlah Heal bertambah +$1 untuk setiap level Spell Slot di atas level $2.")
    .replace(/Damage increases by (\S+) for each spell slot level above (\d+)\.?/gi, "Damage bertambah +$1 untuk setiap level Spell Slot di atas level $2.")
    .replace(/Target one additional (\w+) for each spell slot level above (\d+)\.?/gi, "Menambah 1 target $1 ekstra untuk setiap level Spell Slot di atas level $2.")
    .replace(/A creature you touch regains Hit Points equal to/gi, "Makhluk yang kamu sentuh (Touch) mendapatkan Heal dan memulihkan Hit Points sebesar")
    .replace(/your spellcasting ability modifier/gi, "modifier kemampuan sihirmu")
    .replace(/within range/gi, "dalam Range")
    .replace(/on a failed (\w+) saving throw/gi, "jika gagal $1 Saving Throw")
    .replace(/must succeed on a (\w+) saving throw/gi, "wajib lolos $1 Saving Throw")
    .replace(/for each spell slot level above (\d+)/gi, "untuk setiap level Spell Slot di atas level $1");
}

function normalizeSpellLookupKey(slugOrName: string): string {
  return slugOrName
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function translateSpellDesc(
  slug: string,
  fallback: string,
  locale: Locale,
): string {
  if (locale !== "id") return replaceFeetUnitsWithSquares(fallback);
  const entry = SPELL_ID[slug] ?? SPELL_ID[normalizeSpellLookupKey(slug)];
  if (entry?.desc) return replaceFeetUnitsWithSquares(entry.desc);
  return replaceFeetUnitsWithSquares(translateSpellFallbackId(fallback));
}

export function translateSpellHigherLevel(
  slug: string,
  fallback: string | null,
  locale: Locale,
): string | null {
  if (!fallback) return null;
  if (locale !== "id") return replaceFeetUnitsWithSquares(fallback);
  const entry = SPELL_ID[slug] ?? SPELL_ID[normalizeSpellLookupKey(slug)];
  if (entry?.higher) return replaceFeetUnitsWithSquares(entry.higher);
  return replaceFeetUnitsWithSquares(translateSpellFallbackId(fallback));
}

export function translateItemDesc(
  slug: string,
  fallback: string,
  locale: Locale,
): string {
  const raw = locale !== "id" ? fallback : (ITEM_DESC_ID[slug] ?? fallback);
  return replaceFeetUnitsWithSquares(raw);
}

export function translateMonsterDesc(
  slug: string,
  fallback: string,
  locale: Locale,
): string {
  const raw = locale !== "id" ? fallback : (MONSTER_DESC_ID[slug] ?? fallback);
  return replaceFeetUnitsWithSquares(raw);
}

export function translateSpeedText(raw: string, locale: Locale): string {
  const sqConverted = convertFeetTextToSquares(raw, locale);
  if (locale !== "id") return sqConverted;
  return sqConverted
    .replace(/\bfly\b/gi, "terbang")
    .replace(/\bclimb\b/gi, "panjat")
    .replace(/\bswim\b/gi, "renang")
    .replace(/\bburrow\b/gi, "gali");
}
