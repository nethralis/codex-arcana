import type { StoryScene } from "../story-parser";

export const BENTENG_BARA_SCENES: StoryScene[] = [
  // =========================================================================
  // BABAK 1: AULA BASALT KHAZ-RAKA & PERJAMUAN PERKENALAN
  // =========================================================================
  {
    id: "bara-act-1",
    chapterKey: "act1",
    actNumber: 1,
    actTitle: { id: "Babak 1 · Aula Khaz-Raka", en: "Act 1 · Khaz-Raka Hall" },
    title: {
      id: "Dewan Perang Raja Thorgar & Pasar Tungku Kurcaci",
      en: "King Thorgar's War Council & the Forge Market",
    },
    locationName: { id: "Aula Basalt · Benteng Khaz-Raka", en: "Basalt Hall · Khaz-Raka Citadel" },
    ambientMood: "tavern",
    shopId: "pasar-khaz-raka",
    objectives: [
      { id: "bara-1-intro", label: { id: "Perkenalkan party di jamuan Aula Basalt & belanja perlengkapan gunung", en: "Introduce the party at the Basalt Feast & buy mountain gear" } },
      { id: "bara-1-thorgar", label: { id: "Terima misi resmi Raja Thorgar: rebut tambang & selamatkan Putri Valka", en: "Accept King Thorgar's decree: reclaim the mine & rescue Princess Valka" } },
      { id: "bara-1-rumor", label: { id: "Dengar rumor para penambang soal naga merah muda Ignisrax", en: "Hear miners' rumors about the young red dragon Ignisrax" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Dipahat langsung di dalam tebing basalt Pegunungan Puncak Bara, Benteng Kurcaci Khaz-Raka memancarkan keagungan kuno. Pilar-pilar batu hitam setinggi empat puluh kaki dihiasi saluran bara hangat yang memandikan aula dalam sinar jingga keemasan. Aroma daging panggang rempah, bir hitam pekat dari [[meja_perjamuan|Meja Perjamuan Klan]], dan bau besi panas bercampur riuh—namun di balik denting cangkir, semua mata kurcaci sesekali mendongak cemas setiap kali lantai bergetar halus oleh gemuruh dari puncak gunung.",
          en: "Carved straight into the basalt flanks of Ember Peak, Dwarven Citadel Khaz-Raka radiates ancient grandeur. Forty-foot black pillars carry warm ember channels bathing the hall in amber glow. Roasted spiced meats, dark stout from the [[meja_perjamuan|Clan Feast Table]], and hot iron fill the air—yet beneath clinking tankards, dwarven eyes glance upward whenever the flagstones tremble from the summit above.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Di ujung aula, duduk di atas takhta batu hitam berukir landasan tempa, [[raja_thorgar|Raja Kurcaci Thorgar]] mengetukkan tongkat perunggunya sekali hingga ruangan hening. Jenggot peraknya dikepang cincin besi dan matanya menyala penuh amarah sekaligus duka seorang ayah. “Tiga pekan lalu seekor naga merah muda bernama Ignisrax merebut Kawah Tambang Mithral kami bersama gerombolan Kobold pemuja api,” geramnya berat. “Dua hari lalu putriku, Putri Valka, memimpin regu pengintai ke lereng atas dan tak pernah kembali. Seribu emas dan hak tempa Mithral bagi siapa pun yang membawa pulang putriku serta menjatuhkan tirani Ignisrax!”",
          en: "At hall's end, seated upon a black-stone anvil throne, [[raja_thorgar|Dwarf King Thorgar]] strikes his bronze staff once until silence falls. Iron rings braid his silver beard, his eyes burning with a ruler's fury and a father's grief. “Three weeks ago a young red dragon named Ignisrax seized our Mithral Caldera with fire-worshipping Kobolds,” he rumbles low. “Two days past, my daughter Princess Valka led a scout band up the slope and never returned. One thousand gold and Mithral forge-rights to whoever brings my daughter home and breaks Ignisrax's tyranny!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "MOMEN PERKENALAN & BELANJA: Biarkan pemain memperkenalkan diri di hadapan Raja Thorgar dan membuka 'Menu Kedai / Toko' (Jubah Tahan Bara, Climber's Kit, dan Potion of Greater Healing tersedia di Pasar Khaz-Raka!). Di sudut aula, seorang [[pengintai_selamat|Pengintai Kurcaci yang Terluka]] memegang perban basah sambil menggambar sketsa gunung.",
          en: "INTRO & SHOPPING: Let heroes introduce themselves before King Thorgar and open the Khaz-Raka Forge Market (Ember Cloak, Climber's Kit, Greater Healing!). In the corner, a [[pengintai_selamat|Wounded Dwarven Scout]] clutches a bandage while sketching the peak.",
        },
      },
    ],
    dmTips: [
      { id: "Tekankan bahwa Ignisrax masih 'Young Red Dragon' yang sombong—bukan Ancient Dragon—namun tetap mematikan tanpa persiapan & strategi arena!", en: "Emphasize that Ignisrax is an arrogant Young Red Dragon—deadly without prep, yet beatable using arena tactics!" },
    ],
    triggers: [
      {
        id: "meja_perjamuan",
        phrase: { id: "Meja Perjamuan Klan", en: "Clan Feast Table" },
        category: "npc",
        npcQuote: {
          id: "“Minum bir hitam Khaz-Raka dulu sebelum naik ke gunung—hanya perut hangat yang sanggup menantang api naga!”",
          en: "“Have a mug of Khaz-Raka stout before the climb—only a warm belly dares dragonfire!”",
        },
        contextHint: {
          id: "Suasana jamuan hangat kurcaci; makan & minum tidak perlu roll.",
          en: "Hearty dwarven banquet; eating & drinking needs no roll.",
        },
        actions: [
          {
            id: "jamuan-makan",
            label: { id: "Cicipi Bir Hitam & Daging Panggang Kurcaci", en: "Share Dwarven Stout & Roast" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Para penambang tertawa akrab dan bercerita bahwa Putri Valka membawa perisai Mithral berukir landasan emas serta tiga prajurit pengawal.",
              en: "Miners warm right up, noting Princess Valka carried a gold-anvil Mithral shield and led three guards.",
            },
            onFailure: {
              id: "Jamuan berjalan hangat.",
              en: "The banquet proceeds warmly.",
            },
          },
          {
            id: "jamuan-bard-nyanyi",
            label: { id: "Nyanyikan Mars Kemenangan Klan Kurcaci", en: "Sing an Ancient Dwarven Marching Anthem" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "performance",
            skillLabel: { id: "Performance", en: "Performance" },
            dc: 13,
            classTags: ["Bard"],
            onSuccess: {
              id: "Seluruh aula ikut menghentakkan gelas! Para tetua menghadiahkan 1 Potion of Fire Resistance gratis untuk menghadapi napas Ignisrax!",
              en: "The entire hall stomps in unison! Elders gift 1 free Potion of Fire Resistance for facing Ignisrax's breath!",
            },
            onFailure: {
              id: "Kurcaci tetap bertepuk tangan menghargai semangat kalian.",
              en: "The dwarves still applaud your spirit heartily.",
            },
          },
        ],
      },
      {
        id: "raja_thorgar",
        phrase: { id: "Raja Kurcaci Thorgar", en: "Dwarf King Thorgar" },
        category: "npc",
        npcQuote: {
          id: "“Emas bisa ditambang kembali, tapi darah klan tidak! Utamakan nyawa Putri Valka di atas tumpukan harta!”",
          en: "“Gold can be mined again, clan blood cannot! Put Princess Valka's life above every coin in the hoard!”",
        },
        contextHint: {
          id: "Raja tegas dan murah hati kepada pahlawan yang menghormati klan.",
          en: "Stern, generous monarch toward honorable heroes.",
        },
        actions: [
          {
            id: "thorgar-nego",
            label: { id: "Minta Dukungan Logistik & Ramuan Anti-Api", en: "Request Logistics & Fire-Ward Supplies" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 13,
            onSuccess: {
              id: "Thorgar mengangguk mantap dan memerintahkan gudang menyerahkan 2 Potion of Healing serta 100 GP uang muka ekspedisi!",
              en: "Thorgar nods firmly and orders 2 Potions of Healing plus 100 GP expedition advance!",
            },
            onFailure: {
              id: "Thorgar menyerahkan cap surat resmi untuk Empu Borin agar kalian mendapat diskon/bantuan rune es.",
              en: "Thorgar grants his royal seal for Runesmith Borin to help outfit you with frost runes.",
            },
          },
          {
            id: "thorgar-martial-sumpah",
            label: { id: "Angkat Senjata & Ucapkan Sumpah Petarung Klan", en: "Raise Steel & Swear a Warrior's Oath" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "intimidation",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Thorgar menghantamkan kepalan ke dada penuh hormat dan langsung meminjamkan 1 Batu Asah Mithral (+1 damage serangan pertama tiap pertempuran hari ini)!",
              en: "Thorgar thumps his breastplate in respect and lends a Mithral Whetstone (+1 damage on first hit each fight today)!",
            },
            onFailure: {
              id: "Thorgar menghormati keberanian kalian.",
              en: "Thorgar honors your courage.",
            },
          },
        ],
      },
      {
        id: "pengintai_selamat",
        phrase: { id: "Pengintai Kurcaci yang Terluka", en: "Wounded Dwarven Scout" },
        category: "clue",
        npcQuote: {
          id: "“Kami disergap di Hutan Hangus... Putri Valka menahan Kobold supaya aku sempat lari, lalu ia mundur ke arah Jembatan Rantai...”",
          en: "“Ambushed in the Ash Woods... Princess Valka held off the Kobolds so I could run, falling back toward the Chain Bridge...”",
        },
        contextHint: {
          id: "Satu-satunya penyintas regu Valka; tahu persis di mana gerobak pasokan diserang.",
          en: "Sole survivor of Valka's patrol; knows exactly where the supply wagon fell.",
        },
        actions: [
          {
            id: "pengintai-rawat",
            label: { id: "Rawat Luka Bakarnya & Minta Detail Posisi Musuh", en: "Tend His Burns & Gather Tactical Intel" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "medicine",
            skillLabel: { id: "Medicine", en: "Medicine" },
            dc: 12,
            onSuccess: {
              id: "Luka bakarnya mereda; ia menggambar posisi pos pengintai Kobold di tebing batu kanan Hutan Hangus sehingga kalian tak mudah disergap!",
              en: "His burns ease; he sketches the Kobold lookout crag on the right slope of Ash Woods so you avoid ambush!",
            },
            onFailure: {
              id: "Ia hanya sempat menyebut bau belerang dan seekor monster api bertubuh ular yang menjaga Jembatan Rantai Lava.",
              en: "He only manages to mention sulfur fumes and a fiery serpent-like beast guarding the Lava Chain Bridge.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 2: ARSIP TAMBANG & BENGKEL EMPU RUNE BORIN
  // =========================================================================
  {
    id: "bara-act-2",
    chapterKey: "act2",
    actNumber: 2,
    actTitle: { id: "Babak 2 · Bengkel & Peta", en: "Act 2 · Forge & Maps" },
    title: {
      id: "Tungku Rune Es Empu Borin & Arsip Tambang Kuno",
      en: "Runesmith Borin's Frost Forge & Ancient Mine Archives",
    },
    locationName: { id: "Bengkel Rune & Ruang Peta Khaz-Raka", en: "Runeforge & Map Vault · Khaz-Raka" },
    ambientMood: "tavern",
    shopId: "pasar-khaz-raka",
    objectives: [
      { id: "bara-2-borin", label: { id: "Temui Empu Rune Borin & dapatkan rahasia Palu Rune Es", en: "Consult Runesmith Borin & learn about the Frost-Rune Hammer" } },
      { id: "bara-2-peta", label: { id: "Pelajari Meja Peta Tambang Lama untuk kelemahan arena Kawah Naga", en: "Study the Old Mine Map Table for caldera weaknesses" } },
      { id: "bara-2-persiapan", label: { id: "Siapkan strategi anti-api sebelum mendaki Puncak Bara", en: "Finalize anti-fire prep before ascending Ember Peak" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Dari aula utama, lorong batu berhias lentera biru mengantar kalian ke jantung kerajinan Khaz-Raka. Di sini bukan api merah yang menyala, melainkan bara biru dingin milik [[empu_borin|Empu Rune Borin]], pandai besi legendaris yang tangannya dipenuhi tato rune perak. Denting palunya berirama tajam di atas landasan batu es, sementara di tengah ruangan terbentang [[peta_tambang|Meja Peta Basalt Tambang Lama]] lengkap dengan miniatur jembatan rantai dan kawah puncak gunung.",
          en: "From the main hall, a corridor lit by cool blue lanterns leads into Khaz-Raka's master workshop. Here burns not crimson fire, but chill sapphire flame tended by [[empu_borin|Runesmith Borin]], a legendary smith whose forearms bear silver rune-tattoos. His hammer rings crisply on frost-stone while at center lies the [[peta_tambang|Basalt Old Mine Map Table]], sculpted with the chain bridge and summit caldera.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Borin menghentikan tempaannya dan menatap kalian lekat: “Dengar baik-baik! Kalian tak bisa mengalahkan Ignisrax cuma dengan mengayunkan pedang di ruang terbuka. Kawah itu ditopang tiga pilar basalt tua yang sudah retak oleh gempa—dan di antara tumpukan harta di sana masih tertinggal maha karyaku, Palu Rune Es yang tertinggal saat tambang dievakuasi! Jika kalian rebut kembali palu itu di tengah duel, dinginnya akan menembus sisik merah sang naga!”",
          en: "Borin halts his hammer and fixes you with a fierce gaze: “Listen close! You won't slay Ignisrax just swinging steel in the open. That caldera rests on three quake-cracked basalt pillars—and buried in his hoard still lies my masterwork Frost-Rune Warhammer left behind during evacuation! Reclaim it mid-fight and its cold bite will crack red dragonscale!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Di rak arsip samping bengkel terdapat [[arsip_klan|Gulungan Sejarah Naga Puncak Bara]] yang menjelaskan mengapa Ignisrax datang ke gunung ini dan perjanjiannya dengan Salamander Api.",
          en: "On the workshop archive shelf rests the [[arsip_klan|Scroll of Ember Peak Dragon Lore]], explaining why Ignisrax claimed the peak and hired a Fire Salamander.",
        },
      },
    ],
    dmTips: [
      { id: "Pastikan pemain mengingat 2 taktik kunci Boss Babak 6: (1) Robohkan pilar basalt ke atas Ignisrax, dan (2) Ambil Palu Rune Es di tumpukan harta!", en: "Make sure players remember both Act 6 Boss tactics: (1) Topple cracked basalt pillars onto Ignisrax, (2) Grab the Frost-Rune Hammer from the hoard!" },
    ],
    triggers: [
      {
        id: "empu_borin",
        phrase: { id: "Empu Rune Borin", en: "Runesmith Borin" },
        category: "npc",
        npcQuote: {
          id: "“Bawa pulang Palu Rune Es-ku atau pakai langsung untuk mematahkan tanduk Ignisrax—tapi jangan sampai meleleh!”",
          en: "“Bring back my Frost-Rune Hammer—or smash Ignisrax's horns with it first!”",
        },
        contextHint: {
          id: "Ahli rune kurcaci; bisa mengukir rune dingin sementara pada senjata party.",
          en: "Dwarven runesmith; can etch temporary frost runes onto party weapons.",
        },
        actions: [
          {
            id: "borin-ukir",
            label: { id: "Minta Borin Mengukir Rune Es Sementara pada Senjata", en: "Ask Borin to Etch Temporary Frost Runes" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 13,
            onSuccess: {
              id: "Borin menyetujui dengan bangga—2 senjata party mendapat +1d4 Cold damage selama 24 jam ke depan!",
              en: "Borin proudly agrees—2 party weapons gain +1d4 Cold damage for the next 24 hours!",
            },
            onFailure: {
              id: "Waktu terlalu mepet untuk ukiran penuh, namun Borin memberi 1 batu es penghilang rasa panas untuk meredam asap belerang.",
              en: "Time is too short for full etching, though Borin gifts a frost-stone charm easing sulfur fumes.",
            },
          },
          {
            id: "borin-wizard-rune",
            label: { id: "Bantu Menyelaraskan Aliran Mana pada Landasan Rune", en: "Channel Arcane Resonance into the Rune Anvil" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 11,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Terpesona oleh presisi sihir kalian, Borin langsung mengukir Rune Es pada SEMUA senjata/fokus sihir party (+1d4 Cold untuk serangan pertama tiap ronde melawan monster api)!",
              en: "Dazzled by your arcane precision, Borin etches Frost Runes onto EVERY hero's weapon or focus (+1d4 Cold once per round vs fire foes)!",
            },
            onFailure: {
              id: "Percikan es melompat liar—hanya 1 senjata berhasil diukir.",
              en: "Frost sparks jump wildly—only 1 weapon takes the rune.",
            },
          },
        ],
      },
      {
        id: "peta_tambang",
        phrase: { id: "Meja Peta Basalt Tambang Lama", en: "Basalt Old Mine Map Table" },
        category: "clue",
        contextHint: {
          id: "Model 3D tambang yang mengungkap jalur ventilasi rahasia dan titik lemah pilar kawah.",
          en: "3D sculpted mine model revealing a ventilation shortcut and weak caldera pillars.",
        },
        actions: [
          {
            id: "peta-studi",
            label: { id: "Teliti Jalur Ventilasi & Titik Retak Pilar Kawah", en: "Study Air Shafts & Pillar Cracks" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 12,
            onSuccess: {
              id: "Kalian menemukan terowongan ventilasi samping di Babak 4 yang bisa memutari jebakan gerbang depan, plus posisi 3 pilar kawah yang mudah dirobohkan!",
              en: "You spot a side air-shaft bypassing Act 4's front trap, plus the exact weak joints of the 3 caldera pillars!",
            },
            onFailure: {
              id: "Kalian menghafal rute utama lewat Hutan Hangus dan Jembatan Rantai Lava menuju Kawah.",
              en: "You memorize the main route across Ash Woods and the Lava Chain Bridge.",
            },
          },
        ],
      },
      {
        id: "arsip_klan",
        phrase: { id: "Gulungan Sejarah Naga Puncak Bara", en: "Scroll of Ember Peak Dragon Lore" },
        category: "clue",
        contextHint: {
          id: "Menjelaskan sifat sombong Naga Merah dan kontrak bayaran Elemental Api.",
          en: "Details Red Dragon arrogance and Fire Elemental mercenary pacts.",
        },
        actions: [
          {
            id: "arsip-baca",
            label: { id: "Pelajari Kelemahan Psikologis Ignisrax & Salamander", en: "Study Ignisrax & Salamander Lore" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "history",
            skillLabel: { id: "History", en: "History" },
            dc: 12,
            onSuccess: {
              id: "Terungkap: Salamander Api di Jembatan Lava cuma tentara bayaran yang bisa disuap dengan permata/Mithral—bukan pengikut setia Ignisrax!",
              en: "Revealed: the Fire Salamander on the Lava Bridge is a paid mercenary who can be bribed with gems—not a loyal zealot!",
            },
            onFailure: {
              id: "Catatan hanya mengonfirmasi bahwa Naga Merah sangat terobsesi pada pujian dan harta berkilau.",
              en: "Records confirm only that Red Dragons obsess over flattery and gleaming treasure.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 3: HUTAN HANGUS ABU & RINTANGAN VULKANIK / SATWA
  // =========================================================================
  {
    id: "bara-act-3",
    chapterKey: "act3",
    actNumber: 3,
    actTitle: { id: "Babak 3 · Hutan Hangus", en: "Act 3 · Ash Woods" },
    title: {
      id: "Lereng Belerang, Gerobak Terbakar & Perisai Valka",
      en: "Sulfur Slope, Burned Cart & Valka's Shield",
    },
    locationName: { id: "Hutan Hangus Abu · Lereng Puncak Bara", en: "Ash-Scorched Woods · Ember Slope" },
    ambientMood: "wilderness_night",
    objectives: [
      { id: "bara-3-gerobak", label: { id: "Periksa Gerobak Kurcaci Terbakar & selamatkan sisa pasokan", en: "Inspect the Burned Dwarven Cart & salvage supplies" } },
      { id: "bara-3-perisai", label: { id: "Temukan Perisai Retak Putri Valka & lacak arah pelariannya", en: "Recover Princess Valka's Cracked Shield & track her path" } },
      { id: "bara-3-satwa", label: { id: "Atasi celah uap belerang & kawanan Anjing Bara (Hell Hound / Wolf)", en: "Overcome sulfur vents & Ash Hounds on the trail" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Begitu keluar dari gerbang atas Khaz-Raka, hawa dingin pegunungan berganti menjadi panas kering berbau belerang. Batang-batang pohon pinus berdiri menghitam seperti arang, sementara serpihan abu putih melayang turun bagai salju hangat. Di tepi jalan setapak yang retak, sebuah [[gerobak_terbakar|Gerobak Pasokan Kurcaci Terbakar]] terguling miring dengan roda patah—dan di sampingnya tergeletak [[lambang_valka|Perisai Mithral Retak Milik Putri Valka]] yang permukaannya masih hangat oleh jejak semburan api naga.",
          en: "Beyond Khaz-Raka's upper gate, crisp mountain air turns into dry sulfur heat. Charred pine trunks stand like black ribs while warm white ash drifts down like snow. Beside the cracked switchback lies an overturned [[gerobak_terbakar|Burned Dwarven Supply Cart]]—and half-buried in cinders gleams [[lambang_valka|Princess Valka's Cracked Mithral Shield]], still faintly warm from dragonfire.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Dari balik celah batu berasap di sisi kiri jalan, dua pasang mata merah bara menyala—[[satwa_abu|Sepasang Anjing Api Lereng (Hell Hounds)]] menggeram rendah mengendus sisa ransum di gerobak sementara letupan [[celah_belerang|Celah Uap Belerang Panas]] mendesis menutup sebagian jalur pendakian menuju gerbang tambang atas.",
          en: "From behind steaming fissure rocks on the left glare two pairs of ember-red eyes—[[satwa_abu|A Pair of Scorched Slope Hounds]] snarl low over spilled rations while hissing [[celah_belerang|Sulfur Steam Vents]] veil part of the switchback leading up to the mine gate.",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Tampilkan kartu item 'Perisai Retak Putri Valka' ke layar pemain! Periksa apakah ada Druid/Ranger untuk membaca arah angin belerang & menenangkan satwa, atau biarkan party menyelinap / menyingkirkan mereka secara umum.",
          en: "Project the 'Princess Valka's Cracked Shield' item handout to players! Druid/Ranger heroes can read ash-winds and soothe/redirect the hounds, while any party can sneak, bait, or fight through.",
        },
      },
    ],
    dmTips: [
      { id: "Bila pemain sudah membeli Jubah Tahan Bara di Pasar Khaz-Raka, beri mereka Advantage pada Saving Throw terhadap Celah Uap Belerang!", en: "If players bought Ember-Treated Cloaks at Khaz-Raka Market, grant Advantage on saves against Sulfur Vents!" },
    ],
    triggers: [
      {
        id: "gerobak_terbakar",
        phrase: { id: "Gerobak Pasokan Kurcaci Terbakar", en: "Burned Dwarven Supply Cart" },
        category: "object",
        contextHint: {
          id: "Peti besi kecil di bawah jok masih utuh dan berisi pasokan darurat.",
          en: "An iron lockbox beneath the seat survived intact with emergency supplies.",
        },
        actions: [
          {
            id: "gerobak-cari",
            label: { id: "Bongkar Peti Besi di Bawah Bangkai Gerobak", en: "Salvage the Iron Lockbox Under the Cart" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 12,
            onSuccess: {
              id: "Kalian menyelamatkan 2 Potion of Healing dan 1 kantong permata garnet (75 GP)—cukup untuk menyuap Salamander di Babak 5!",
              en: "You salvage 2 Potions of Healing and a pouch of garnets (75 GP)—enough to bribe the Salamander in Act 5!",
            },
            onFailure: {
              id: "Sebagian besar botol pecah; hanya 1 obor dan seikat tali utuh yang tersisa.",
              en: "Most vials shattered; only a torch and intact rope coil remain.",
            },
          },
        ],
      },
      {
        id: "lambang_valka",
        phrase: { id: "Perisai Mithral Retak Milik Putri Valka", en: "Princess Valka's Cracked Mithral Shield" },
        category: "clue",
        contextHint: {
          id: "Petunjuk emosional sekaligus bukti Valka masih hidup dan sengaja meninggalkan tanda arah!",
          en: "Emotional clue proving Valka survived and deliberately left a trail sign!",
        },
        actions: [
          {
            id: "valka-lacak",
            label: { id: "Periksa Goresan Sengaja di Bagian Dalam Perisai", en: "Inspect Scratches Inside the Shield" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "survival",
            skillLabel: { id: "Survival", en: "Survival" },
            dc: 11,
            onSuccess: {
              id: "Di balik perisai tergores panah kecil buatan pisau Valka menunjuk ke arah timur: 'Aku hidup. Terjebak di tepi kawah!'",
              en: "Scratched inside by Valka's dagger is an arrow east: 'Alive. Pinned at the caldera rim!'",
            },
            onFailure: {
              id: "Jejak sepatu besi Valka tetap tampak mengarah mendaki ke arah gerbang tambang.",
              en: "Valka's iron bootprints clearly climb toward the mine gate.",
            },
          },
        ],
      },
      {
        id: "satwa_abu",
        phrase: { id: "Sepasang Anjing Api Lereng (Hell Hounds)", en: "A Pair of Scorched Slope Hounds" },
        category: "obstacle",
        contextHint: {
          id: "Hewan pemburu vulkanik yang tertarik oleh bau daging dan bara.",
          en: "Volcanic hounds drawn by scent of meat and glowing embers.",
        },
        actions: [
          {
            id: "anjing-alihkan",
            label: { id: "Lempar Daging / Rations & Menyelinap Naik", en: "Toss Rations & Slip Uphill" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "stealth",
            skillLabel: { id: "Stealth", en: "Stealth" },
            dc: 13,
            onSuccess: {
              id: "Kedua anjing berebut ransum di balik gerobak sementara party mendaki lewat punggungan batu tanpa bertarung!",
              en: "Both hounds snap over the rations while the party slips up the ridge unharmed!",
            },
            onFailure: {
              id: "Mereka mengendus bau kalian dan menerjang! (Pertempuran cepat melawan 2× Wolf/Hell Hound).",
              en: "They catch your scent and lunge! (Quick skirmish vs 2× Slope Hounds).",
            },
          },
          {
            id: "anjing-druid-alihkan",
            label: { id: "Tirukan Panggilan Predator & Arahkan Mereka Menjauh", en: "Command the Slope Beasts Off-Trail" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "animal_handling",
            skillLabel: { id: "Animal Handling", en: "Animal Handling" },
            dc: 11,
            classTags: ["Druid", "Ranger"],
            onSuccess: {
              id: "Dengan naluri alam yang tajam, kalian mengintimidasi sekaligus mengarahkan kawanan itu menjauh ke lembah bawah tanpa suara bising!",
              en: "Reading their pack instincts cleanly, you herd them down into the ash gully silently!",
            },
            onFailure: {
              id: "Api di darah mereka terlalu liar; satu mundur, satu lagi tetap menggeram menantang.",
              en: "Volcanic fire makes them too wild; one backs off while the other lunges.",
            },
          },
        ],
      },
      {
        id: "celah_belerang",
        phrase: { id: "Celah Uap Belerang Panas", en: "Sulfur Steam Vents" },
        category: "obstacle",
        contextHint: {
          id: "Letupan uap panas tiap 6 detik; butuh timing atau ketahanan fisik.",
          en: "Scalding steam bursts every 6 seconds; takes timing or endurance.",
        },
        actions: [
          {
            id: "belerang-lewat",
            label: { id: "Tahan Napas & Berlari di Jeda Letupan", en: "Hold Breath & Dash Between Bursts" },
            rollMode: "check",
            checkType: "saving_throw",
            skillKey: "con",
            skillLabel: { id: "CON Save", en: "CON Save" },
            dc: 13,
            onSuccess: {
              id: "Seluruh party melesat melewati celah uap dengan selamat tanpa terbatuk maupun terbakar.",
              en: "Everyone darts through the vents cleanly without choking or burns.",
            },
            onFailure: {
              id: "Asap panas menyengat paru-paru dan kulit (1d8 fire damage) sebelum kalian tiba di sisi aman.",
              en: "Scalding fumes sear lungs and skin (1d8 fire damage) before you reach clear air.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 4: GERBANG TAMBANG LUAR & TEKA-TEKI RUNE KURCACI
  // =========================================================================
  {
    id: "bara-act-4",
    chapterKey: "act4",
    actNumber: 4,
    actTitle: { id: "Babak 4 · Gerbang Rune", en: "Act 4 · Rune Gate" },
    title: {
      id: "Pos Pengintai Kobold & Teka-Teki Gerbang Tambang",
      en: "Kobold Lookout Crag & the Dwarven Rune Gate",
    },
    locationName: { id: "Gerbang Tambang Luar Puncak Bara", en: "Outer Mine Gate · Ember Peak" },
    ambientMood: "crypt_cavern",
    objectives: [
      { id: "bara-4-kobold", label: { id: "Tangani pos pengintai Kobold sebelum lonceng alarm dibunyikan", en: "Handle the Kobold lookout before the alarm rings" } },
      { id: "bara-4-gerbang", label: { id: "Pecahkan teka-teki Gerbang Rune Besi atau pakai terowongan ventilasi", en: "Solve the Iron Rune Gate or take the air-shaft shortcut" } },
      { id: "bara-4-masuk", label: { id: "Masuk ke ngarai dalam menuju Jembatan Rantai Lava", en: "Enter the inner chasm toward the Lava Chain Bridge" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Di puncak lereng abu berdiri pintu masuk raksasa Tambang Mithral Khaz-Raka—dua daun [[gerbang_rune|Gerbang Rune Besi Kurcaci]] setinggi dua puluh kaki yang kini dipasangi paku jebakan kasar oleh para Kobold. Di atas batu menjorok sebelah kanan bertengger [[pos_kobold|Pos Pengintai Empat Kobold Bersayap]], sibuk menajamkan tombak sambil menjaga lonceng peringatan dari panci tembaga.",
          en: "At the ash ridge rises the monumental entrance to Khaz-Raka's Mithral Mine—twenty-foot [[gerbang_rune|Iron Dwarven Rune Doors]] crudely booby-trapped with spikes by Kobolds. Perched on the right-hand crag sits a [[pos_kobold|Lookout Post of Four Kobolds]], sharpening spears beside a makeshift copper alarm gong.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Tepat dua puluh kaki di samping kiri gerbang, tersembunyi di balik semak hangus, terlihat kisi besi berdebu dari [[lorong_ventilasi|Terowongan Ventilasi Tambang Lama]]—terlalu sempit untuk makhluk besar, namun cukup lebar untuk petualang merangkak masuk secara senyap jika gemboknya berhasil dibuka.",
          en: "Twenty feet left of the gate, half-hidden behind charred scrub, sits the dusty grate of the [[lorong_ventilasi|Old Mine Ventilation Shaft]]—too narrow for large beasts, yet wide enough for heroes to crawl inside unseen if its latch is cleared.",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Tawarkan kebebasan penuh ala BG3: party bisa menyergap/menipu Kobold, memecahkan teka-teki 3 rune kurcaci di gerbang (Api, Batu, Es), ATAU menyusup lewat Terowongan Ventilasi agar melewati jebakan paku depan.",
          en: "Offer pure BG3 freedom: heroes can ambush/bluff the Kobolds, solve the 3 dwarven runes on the gate (Fire, Stone, Frost), OR slip through the Ventilation Shaft to bypass front traps.",
        },
      },
    ],
    dmTips: [
      { id: "Kobold sangat takut pada sihir ilusi dan suara naga—kalau ada karakter bisa berbahasa Draconic atau merapal Thaumaturgy, beri Advantage!", en: "Kobolds are terrified of dragon voices—if anyone speaks Draconic or casts Thaumaturgy, grant Advantage!" },
    ],
    triggers: [
      {
        id: "pos_kobold",
        phrase: { id: "Pos Pengintai Empat Kobold Bersayap", en: "Lookout Post of Four Kobolds" },
        category: "obstacle",
        npcQuote: {
          id: "“Sssst! Ada kaki besar datang! Bunyikan panci atau Tuan Ignisrax panggang kita jadi sate!”",
          en: "“Hiss! Big-feet coming! Bang the gong or Master Ignisrax roasts us on spits!”",
        },
        contextHint: {
          id: "Pengintai pengecut; bisa ditipu, disergap senyap, atau diusir cepat.",
          en: "Cowardly lookouts; easily bluffed, ambushed, or scattered.",
        },
        actions: [
          {
            id: "kobold-tipu",
            label: { id: "Gertak / Menyamar sebagai Utusan Upeti Naga", en: "Bluff as Tribute Bearers for Ignisrax" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "deception",
            skillLabel: { id: "Deception", en: "Deception" },
            dc: 13,
            onSuccess: {
              id: "Para Kobold langsung membungkuk ketakutan dan buru-buru mematikan jebakan paku depan sambil mempersilakan kalian lewat!",
              en: "The Kobolds bow trembling, disarm their front spike traps, and wave you straight inside!",
            },
            onFailure: {
              id: "Satu Kobold memukul panci tembaga keras-keras—pertempuran cepat dimulai dan Salamander di dalam bersiap siaga!",
              en: "A Kobold bangs the copper gong—quick skirmish starts and the inner bridge guard goes alert!",
            },
          },
          {
            id: "kobold-bard-suara",
            label: { id: "Tiru Auman Naga Ignisrax untuk Membubarkan Pos", en: "Mimic Ignisrax's Roar to Scatter the Post" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "performance",
            skillLabel: { id: "Performance", en: "Performance" },
            dc: 11,
            classTags: ["Bard"],
            onSuccess: {
              id: "Keempat Kobold menjatuhkan tombak dan lari tunggang-langgang menjauh dari gunung, meninggalkan peta jebakan jembatan!",
              en: "All four Kobolds drop their spears and bolt down the mountain, leaving behind a map of bridge traps!",
            },
            onFailure: {
              id: "Mereka ragu sejenak lalu melempar batu ke arah kalian.",
              en: "They hesitate a beat before slinging stones down at you.",
            },
          },
        ],
      },
      {
        id: "gerbang_rune",
        phrase: { id: "Gerbang Rune Besi Kurcaci", en: "Iron Dwarven Rune Doors" },
        category: "object",
        contextHint: {
          id: "Menampilkan 3 segel ukiran: Api, Batu, dan Es. Urutan benar menurut tradisi Khaz-Raka: Batu → Api → Es (ditempa lalu didinginkan).",
          en: "Three reliefs: Fire, Stone, Frost. Proper Khaz-Raka forging order: Stone → Fire → Frost.",
        },
        actions: [
          {
            id: "gerbang-rune-pecah",
            label: { id: "Tekan Urutan Rune Tempa (Batu → Api → Es)", en: "Press the Forging Sequence (Stone → Fire → Frost)" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "history",
            skillLabel: { id: "History / Investigation", en: "History / Investigation" },
            dc: 13,
            onSuccess: {
              id: "Daun pintu besi bergeser terbuka mulus tanpa memicu jebakan panas!",
              en: "The iron doors glide open smoothly without triggering the heat ward!",
            },
            onFailure: {
              id: "Rune berkedip merah menyemburkan percikan api (DEX Save DC 13 atau 2d6 fire damage) sebelum pintu terbuka.",
              en: "Runes flash crimson with a fire jet (DEX Save DC 13 or 2d6 fire damage) before unsealing.",
            },
          },
          {
            id: "gerbang-wizard-baca",
            label: { id: "Urai Sirkuit Rune Besi dengan Sihir Arcane", en: "Bypass the Rune Circuit Arcanely" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 11,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Kalian membuka pintu tanpa suara sekaligus mengalirkan sisa rune dingin ke perisai party (+6 Temporary HP untuk 1 sekutu)!",
              en: "You unseal the doors silently and siphon frost-ward energy (+6 Temporary HP to 1 ally)!",
            },
            onFailure: {
              id: "Pintu terbuka aman, hanya memunculkan bunyi dengung rendah.",
              en: "The doors open safely with a low resonant hum.",
            },
          },
        ],
      },
      {
        id: "lorong_ventilasi",
        phrase: { id: "Terowongan Ventilasi Tambang Lama", en: "Old Mine Ventilation Shaft" },
        category: "obstacle",
        contextHint: {
          id: "Jalan pintas sempit yang menembus langsung ke balkon tinggi di atas Jembatan Rantai Lava.",
          en: "Narrow shortcut emerging onto the high ledge overlooking the Lava Chain Bridge.",
        },
        actions: [
          {
            id: "ventilasi-rogue",
            label: { id: "Buka Kisi Ventilasi & Pimpin Party Menyusup", en: "Unlatch the Shaft Grate & Lead a Stealth Infiltration" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "sleight_of_hand",
            skillLabel: { id: "Sleight of Hand", en: "Sleight of Hand" },
            dc: 11,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Kisi terbuka tanpa bunyi! Party tiba di balkon atas Babak 5 dengan posisi ketinggian (High Ground) dan Surprise terhadap penjaga jembatan!",
              en: "The grate swings silently! Party reaches the Act 5 upper ledge with High Ground and Surprise over the bridge guards!",
            },
            onFailure: {
              id: "Baut berkarat patah; kalian tetap bisa masuk namun debu yang jatuh membuat Salamander menoleh ke atas.",
              en: "A rusted bolt snaps; you still get in, though falling dust draws the Salamander's eye.",
            },
          },
          {
            id: "ventilasi-umum",
            label: { id: "Congkel Kisi & Merangkak Lewat Lorong Sempit", en: "Pry the Grate & Crawl Through" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "acrobatics",
            skillLabel: { id: "Acrobatics", en: "Acrobatics" },
            dc: 13,
            onSuccess: {
              id: "Kalian meloloskan diri lewat lorong gelap dan melewati seluruh jebakan gerbang depan!",
              en: "You squeeze through the dark shaft, bypassing every front-gate trap!",
            },
            onFailure: {
              id: "Zirah bergesekan keras di dinding batu; kalian tetap tembus namun penjaga di depan sudah bersiap.",
              en: "Armor scrapes loudly against stone; you get through, though guards ahead brace.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 5: JEMBATAN RANTAI LAVA, LORE NAGA & MINI-BOSS SALAMANDER API
  // =========================================================================
  {
    id: "bara-act-5",
    chapterKey: "act5",
    actNumber: 5,
    actTitle: { id: "Babak 5 · Jembatan Lava", en: "Act 5 · Lava Bridge" },
    title: {
      id: "Ngarai Magma & Salamander Api Penjaga",
      en: "Magma Chasm & the Guardian Fire Salamander",
    },
    locationName: { id: "Jembatan Rantai Lava", en: "Lava Chain Bridge" },
    ambientMood: "volcano_boss",
    linkedEncounterName: {
      id: "Jembatan Lava: Salamander Api & Pemanah Kobold",
      en: "Lava Bridge: Fire Salamander & Kobold Archers",
    },
    objectives: [
      { id: "bara-5-jembatan", label: { id: "Seberangi Jembatan Rantai Lava yang bergoyang di atas magma", en: "Cross the swaying Lava Chain Bridge safely" } },
      { id: "bara-5-salamander", label: { id: "Kalahkan atau suap MINI-BOSS Salamander Api Penjaga", en: "Defeat or bribe MINI-BOSS Fire Salamander" } },
      { id: "bara-5-kawah", label: { id: "Buka jalan menuju Kawah Sarang Naga Ignisrax", en: "Clear the threshold to Ignisrax's Volcanic Caldera" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Di balik gerbang tambang terbentang gua kawah raksasa yang dasar ngarainya dialiri sungai magma menyala oranye. Satu-satunya penghubung menuju [[pintu_kawah|Gerbang Dalam Menuju Kawah]] adalah [[jembatan_lava|Jembatan Rantai Besi sepanjang 60 kaki]] yang berayun pelan mengikuti arus udara panas. Bau logam membara dan desisan bara menyapu wajah kalian.",
          en: "Beyond the mine doors yawns a colossal cavern split by a glowing river of molten magma. The sole crossing to the [[pintu_kawah|Inner Threshold to the Caldera]] is a [[jembatan_lava|60-Foot Iron Chain Bridge]] swaying gently on rising thermal drafts. Scorching iron and ember crackles sweep across your faces.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Melilit tiang rantai di ujung jembatan sambil memutar tombak besi pijar adalah [[salamander_penjaga|Salamander Api Penjaga]]—makhluk elemental bertubuh ular sisik merah menyala dari Alam Api yang disewa Ignisrax dengan janji segenggam permata. “Makhluk daging dingin berani menginjak rantaiku?” desisnya seperti besi panas dicelup air. “Bayar tol batu mulia yang layak, atau rasakan panasnya tombakku di atas lava!”",
          en: "Coiled around the far chain pylon twirling a white-hot iron spear waits the [[salamander_penjaga|Guardian Fire Salamander]]—a fiery serpentine elemental from the Plane of Fire hired by Ignisrax for a promise of rubies. “Cold-flesh mortals dare step on my chains?” it hisses like hot iron plunging into water. “Pay a proper gemstone toll, or taste molten steel above the magma!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "LORE MONSTER & DUA JALUR: Salamander tidak setia pada Ignisrax—ia bahkan kesal karena Ignisrax pelit membagi harta! Party bisa menyuapnya (permata dari gerobak Babak 3 atau 75 GP) agar ia menyingkir damai, ATAU menghadapinya di /combat. Setelah jembatan aman, sangat disarankan DM mengaktifkan 'Short Rest' sebelum duel BOSS Naga!",
          en: "MONSTER LORE & DUAL ROUTE: The Salamander has zero loyalty to Ignisrax—it's annoyed the dragon hoards every gem! Party can bribe it (garnets from Act 3 or 75 GP) to pass peacefully OR fight in /combat. Offer a 1-Click Short Rest before the Red Dragon BOSS!",
        },
      },
    ],
    dmTips: [
      { id: "Ingatkan petarung jarak dekat bahwa sisik Salamander panas (Heated Body)—serangan jarak jauh atau Rune Es Empu Borin sangat efektif!", en: "Remind melee heroes of the Salamander's Heated Body—ranged attacks and Borin's Frost Runes shine here!" },
    ],
    triggers: [
      {
        id: "jembatan_lava",
        phrase: { id: "Jembatan Rantai Besi sepanjang 60 kaki", en: "60-Foot Iron Chain Bridge" },
        category: "obstacle",
        contextHint: {
          id: "Dek besi sempit (lebar 10 kaki) dan bergoyang saat pertempuran.",
          en: "Narrow 10-ft iron deck swaying during combat.",
        },
        actions: [
          {
            id: "jembatan-seberang",
            label: { id: "Jaga Keseimbangan di Dek Rantai Bergoyang", en: "Keep Footing Across the Swaying Chains" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "acrobatics",
            skillLabel: { id: "Acrobatics", en: "Acrobatics" },
            dc: 12,
            onSuccess: {
              id: "Kalian melintas lincah di atas dek besi panas dan langsung mengambil posisi taktis di ujung jembatan.",
              en: "You cross the swaying deck smoothly and take strong tactical footing at the far side.",
            },
            onFailure: {
              id: "Goyangan kuat membuat kecepatan gerak terpotong setengah selama 1 giliran (namun rantai pengaman mencegah jatuh ke lava).",
              en: "Heavy swaying halves speed for 1 turn (side chains catch you before any fall).",
            },
          },
          {
            id: "jembatan-martial-jangkar",
            label: { id: "Kencangkan Rantai Samping dengan Tenaga Penuh", en: "Brace & Steady the Side Chains" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 12,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Kalian menstabilkan rantai utama hingga dek berhenti bergoyang—seluruh rekan melintas bebas tanpa perlu roll Acrobatics!",
              en: "You lock down the main chain until the deck steadies—all allies cross cleanly with no Acrobatics rolls!",
            },
            onFailure: {
              id: "Rantai terasa panas menyengat (1d4 fire), namun dek tetap sedikit lebih stabil.",
              en: "Hot iron stings your palms (1d4 fire), though the bridge steadies slightly.",
            },
          },
        ],
      },
      {
        id: "salamander_penjaga",
        phrase: { id: "Salamander Api Penjaga", en: "Guardian Fire Salamander" },
        category: "boss",
        npcQuote: {
          id: "“Ignisrax cuma naga muda rakus yang ingkar janji rubi! Kasih aku permata yang layak, dan aku pura-pura tidur waktu kalian lewat!”",
          en: "“Ignisrax is a greedy hatchling who stiffed me on rubies! Hand over decent gems and I'll nap while you walk right past!”",
        },
        contextHint: {
          id: "MINI-BOSS elemental bayaran—bisa disuap permata 75 GP atau dilawan di /combat.",
          en: "Mercenary elemental MINI-BOSS—bribable with 75 GP gems or fought in /combat.",
        },
        actions: [
          {
            id: "salamander-suap",
            label: { id: "Tawarkan Permata / 75 GP & Buat Kesepakatan Damai", en: "Offer Gems / 75 GP for Safe Passage" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 13,
            onSuccess: {
              id: "Salamander tertawa mendesis, menelan permata dengan puas, dan meluncur turun dari jembatan—kalian melewati MINI-BOSS dengan HP penuh!",
              en: "The Salamander hisses happily, pockets the gems, and slithers off the bridge—skipping the MINI-BOSS at full HP!",
            },
            onFailure: {
              id: "Ia menganggap tawaran kurang menghargai harganya dan mengangkat tombak pijar—pertempuran MINI-BOSS dimulai di /combat!",
              en: "Insulted by the offer, it levels its molten spear—MINI-BOSS combat begins in /combat!",
            },
          },
          {
            id: "salamander-wizard-planar",
            label: { id: "Uji Kontrak Elemental Alam Api (Planar Lore)", en: "Invoke Plane of Fire Contract Lore" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 12,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Kalian membuktikan Ignisrax melanggar sumpah upah elemental—Salamander murka pada sang naga, membuka jalan gratis, dan bahkan memberi tahu celah napas api Ignisrax!",
              en: "You expose Ignisrax's breach of planar contract—the Salamander abandons post for free and tips you off on Ignisrax's recharge tells!",
            },
            onFailure: {
              id: "Salamander mendengus tak peduli aturan manusia dan tetap menuntut permata atau duel.",
              en: "The Salamander scoffs at mortal treaties and demands gems or blood.",
            },
          },
        ],
      },
      {
        id: "pintu_kawah",
        phrase: { id: "Gerbang Dalam Menuju Kawah", en: "Inner Threshold to the Caldera" },
        category: "clue",
        contextHint: {
          id: "Ambang gua menuju sarang Ignisrax; di sini party bisa mengintip posisi Putri Valka dan Palu Rune Es.",
          en: "Cavern threshold to Ignisrax's lair; heroes can spot Princess Valka and the Frost Hammer.",
        },
        actions: [
          {
            id: "kawah-intai",
            label: { id: "Intai Kawah Sebelum Masuk Arena BOSS", en: "Scout the Caldera Before Entering" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "perception",
            skillLabel: { id: "Perception", en: "Perception" },
            dc: 12,
            onSuccess: {
              id: "Kalian langsung melihat 3 hal penting: Putri Valka bersembunyi di balik batu kanan, Palu Rune Es menyala biru di tumpukan emas, dan 3 pilar basalt retak siap dirobohkan!",
              en: "You spot 3 key assets: Princess Valka crouched behind right boulders, the Frost Hammer glowing blue in the hoard, and 3 cracked basalt pillars ready to topple!",
            },
            onFailure: {
              id: "Hawa panas mengaburkan pandangan; hanya sosok raksasa Ignisrax di tengah kawah yang terlihat jelas.",
              en: "Heat shimmer blurs details; only Ignisrax's massive silhouette at center is clear.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 6: KAWAH SARANG IGNISRAX, KLIMAKS BOSS NAGA & EPILOG PESTA
  // =========================================================================
  {
    id: "bara-act-6",
    chapterKey: "act6",
    actNumber: 6,
    actTitle: { id: "Babak 6 · Boss Naga & Epilog", en: "Act 6 · Dragon & Epilogue" },
    title: {
      id: "Kawah Bara Ignisrax & Pesta Kemenangan Khaz-Raka",
      en: "Caldera of Ignisrax & the Victory Feast of Khaz-Raka",
    },
    locationName: { id: "Kawah Sarang Naga Puncak Bara", en: "Ember Peak Dragon Caldera" },
    ambientMood: "volcano_boss",
    linkedEncounterName: {
      id: "BOSS EPIK: Ignisrax, Naga Merah Muda",
      en: "EPIC BOSS: Ignisrax, Young Red Dragon",
    },
    objectives: [
      { id: "bara-6-valka", label: { id: "Selamatkan Putri Valka dari balik batu kawah", en: "Rescue Princess Valka from behind the caldera boulders" } },
      { id: "bara-6-boss", label: { id: "Gunakan Pilar Basalt / Palu Rune Es untuk menjatuhkan BOSS Ignisrax", en: "Use Basalt Pillars / Frost Hammer to defeat BOSS Ignisrax" } },
      { id: "bara-6-epilog", label: { id: "Klaim Palu Rune Es, 1000 GP, & periksa Batu Segel Naga Kuno", en: "Claim the Frost Hammer, 1000 GP, & inspect the Crimson Dragon-Seal Stone" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Langit malam berhias bara terbang terbuka di atas Kawah Puncak Bara. Melingkar angkuh di puncak [[tumpukan_harta|Tumpukan Emas & Palu Rune Es]] yang berkilau biru dingin adalah [[naga_ignisrax|Ignisrax, Naga Merah Muda]]—sisiknya berkilau bagai rubi membara, sayap kulitnya membentang dua puluh kaki, dan asap hitam mengepul dari sela taringnya. Tiga [[pilar_basalt|Pilar Basalt Retak]] menjulang mengelilingi arena, sementara di sudut kanan belakang batu besar terlihat [[putri_valka|Putri Valka Khaz-Raka]] yang terluka ringan memberi isyarat tangan ke arah kalian.",
          en: "An ember-streaked night sky opens above the caldera. Coiled imperiously atop a [[tumpukan_harta|Glittering Hoard & Frost-Rune Hammer]] glowing icy blue rests [[naga_ignisrax|Ignisrax, Young Red Dragon]]—scales gleaming like molten ruby, twenty-foot wings mantled, black smoke curling past fangs. Three [[pilar_basalt|Cracked Basalt Pillars]] ring the arena while behind right-hand boulders [[putri_valka|Princess Valka Khaz-Raka]], bruised yet defiant, signals toward you.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Ignisrax mendongak dan mengaum menggelegar hingga batu-batu kecil berloncatan: “Lagi-lagi semut kurcaci dan pengawal sewaannya! Datanglah mendekat—aku butuh perisai mengilap baru untuk bantal tidurku!”",
          en: "Ignisrax rears back with a thunderous roar shaking loose scree: “More dwarven ants and hired tin-cans! Step closer—I need fresh polished shields for my bedding!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "DUEL BOSS EPIK: Buka /combat! Tiga peluang taktis membuat pertarungan terasa sinematik: (1) Merobohkan Pilar Basalt menjatuhkan Ignisrax ke tanah (Prone + 3d6 bludgeoning), (2) Merebut Palu Rune Es memberi senjata +1/+1d6 Cold, (3) Membebaskan Putri Valka memberi Help Action (Advantage) setiap ronde! Tampilkan handout Palu Rune Es & Batu Segel Naga saat ditemukan!",
          en: "EPIC BOSS DUEL: Open /combat! Three cinematic tactics shine: (1) Toppling a Basalt Pillar slams Ignisrax Prone + 3d6 bludgeoning, (2) Grabbing the Frost-Rune Hammer grants a +1/+1d6 Cold weapon, (3) Reaching Princess Valka grants a free Help Action (Advantage) every round! Project the Frost Hammer & Dragon-Seal Stone handouts!",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Dengan gemuruh terakhir yang menggetarkan puncak gunung, tirani Ignisrax runtuh—hujan abu mereda dan angin sejuk fajar menyapu Kawah Puncak Bara. Di bawah tumpukan emasnya, kalian menemukan sebuah artefak berdenyut hangat: [[telur_obsidian|Batu Segel Naga Kuno]] berurat magma yang bergetar pelan seolah memanggil sesuatu di benua utara. Kembali ke Khaz-Raka bersama Putri Valka, Raja Thorgar menggelar pesta kemenangan megah, menyerahkan 1.000 GP, Palu Rune Es, dan gelar abadi 'Sahabat Tungku Khaz-Raka'!",
          en: "With one final mountain-shaking roar, Ignisrax's tyranny breaks—ashfall slows and cool dawn air sweeps Ember Peak. Beneath the dragon's gold rests a pulsing obsidian relic: the [[telur_obsidian|Ancient Crimson Dragon-Seal Stone]], thrumming faintly toward something far in the northern wastes. Returning to Khaz-Raka with Princess Valka, King Thorgar throws a thunderous victory feast—bestowing 1,000 GP, the Frost-Rune Hammer, and the eternal title 'Forge-Friends of Khaz-Raka'!",
        },
      },
    ],
    dmTips: [
      { id: "Berikan momen epik bagi setiap pemain untuk mendeskripsikan pukulan terakhir pada Ignisrax ('Bagaimana kalian mengakhirinya?')!", en: "Give players a triumphant 'How do you want to finish the dragon?' moment!" },
    ],
    triggers: [
      {
        id: "naga_ignisrax",
        phrase: { id: "Ignisrax, Naga Merah Muda", en: "Ignisrax, Young Red Dragon" },
        category: "boss",
        npcQuote: {
          id: "“Puncak ini milikku, Mithral ini milikku, dan abu kalian akan memperindah mahkotaku!”",
          en: "“This peak is mine, this Mithral is mine, and your ashes will gild my crown!”",
        },
        contextHint: {
          id: "BOSS EPIK! Sebar posisi party agar tidak kena Fire Breath sekaligus.",
          en: "EPIC BOSS! Spread party positions to avoid clumping against Fire Breath.",
        },
        actions: [
          {
            id: "ignisrax-pancing",
            label: { id: "Pancing Kesombongan Ignisrax agar Turun Mendarat", en: "Taunt Ignisrax's Pride to Ground Him" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion / Performance", en: "Persuasion / Performance" },
            dc: 14,
            onSuccess: {
              id: "Tersinggung egonya, Ignisrax mendarat tepat di dekat Pilar Basalt Retak di ronde 1 sehingga petarung jarak dekat langsung bisa menyerang!",
              en: "Stung in his pride, Ignisrax lands right beside a Cracked Basalt Pillar on Round 1, putting him in melee reach!",
            },
            onFailure: {
              id: "Ignisrax mendengus panas dan langsung mengambil napas dalam untuk Fire Breath pembuka!",
              en: "Ignisrax snorts flame and inhales deeply for an opening Fire Breath!",
            },
          },
        ],
      },
      {
        id: "pilar_basalt",
        phrase: { id: "Pilar Basalt Retak", en: "Cracked Basalt Pillars" },
        category: "obstacle",
        contextHint: {
          id: "Mekanik arena Boss: mendorong atau menghancurkan pilar menimpa Ignisrax.",
          en: "Boss arena mechanic: toppling a pillar crashes onto Ignisrax.",
        },
        actions: [
          {
            id: "pilar-roboh",
            label: { id: "Dorong / Hancurkan Sendi Pilar Basalt ke Arah Naga", en: "Topple Cracked Basalt Pillar onto Ignisrax" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 14,
            onSuccess: {
              id: "Batu raksasa runtuh menimpa Ignisrax (3d6 bludgeoning damage + terjatuh Prone dan tak bisa terbang selama 1 ronde)!",
              en: "Massive basalt crashes onto Ignisrax (3d6 bludgeoning + knocked Prone and grounded for 1 round)!",
            },
            onFailure: {
              id: "Pilar berderak retak parah namun belum jatuh—percobaan berikutnya otomatis berhasil!",
              en: "The pillar groans and cracks wide—the next attempt automatically topples it!",
            },
          },
          {
            id: "pilar-martial-hantam",
            label: { id: "Hantam Titik Retak dengan Serangan Penuh Tenaga", en: "Shatter the Pillar Base in One Mighty Blow" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 11,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Pilar langsung tumbang akurat menghantam sayap Ignisrax—4d6 bludgeoning damage + Prone!",
              en: "The pillar snaps cleanly across Ignisrax's wing—4d6 bludgeoning damage + Prone!",
            },
            onFailure: {
              id: "Bongkahan besar jatuh membuat Ignisrax terhuyung (2d6 bludgeoning), pilar tetap miring.",
              en: "Heavy rubble staggers Ignisrax (2d6 bludgeoning) while the pillar tilts.",
            },
          },
        ],
      },
      {
        id: "tumpukan_harta",
        phrase: { id: "Tumpukan Emas & Palu Rune Es", en: "Glittering Hoard & Frost-Rune Hammer" },
        category: "object",
        contextHint: {
          id: "Warhammer +1 dengan bonus +1d6 Cold damage—senjata pamungkas Empu Borin!",
          en: "+1 Warhammer dealing bonus +1d6 Cold damage—Runesmith Borin's masterwork!",
        },
        actions: [
          {
            id: "harta-ambil-palu",
            label: { id: "Melesat ke Tumpukan Emas & Cabut Palu Rune Es", en: "Sprint to the Hoard & Pull the Frost Hammer" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "acrobatics",
            skillLabel: { id: "Acrobatics / Athletics", en: "Acrobatics / Athletics" },
            dc: 12,
            onSuccess: {
              id: "Palu Rune Es tergenggam menyala biru dingin (+1 Warhammer, +1d6 Cold damage per hantaman)!",
              en: "You wrench free the Frost-Rune Hammer blazing cold blue (+1 Warhammer, +1d6 Cold per hit)!",
            },
            onFailure: {
              id: "Koin emas tergelincir di bawah kaki—palu tetap terambil, namun gerakan kalian melambat sampai giliran depan.",
              en: "Coins slide underfoot—you still grab the hammer, though movement slows until next turn.",
            },
          },
        ],
      },
      {
        id: "putri_valka",
        phrase: { id: "Putri Valka Khaz-Raka", en: "Princess Valka Khaz-Raka" },
        category: "npc",
        npcQuote: {
          id: "“Jangan biarkan dia terbang lagi! Lempar kapak atau ramuan ke sini—aku masih sanggup melindungi punggung kalian!”",
          en: "“Keep him grounded! Toss me a potion or blade—I can still guard your backs!”",
        },
        contextHint: {
          id: "Sekutu tangguh; bila dibantu/disembuhkan, ia memberi Advantage (Help) tiap ronde!",
          en: "Fierce ally; once aided or healed, she grants Advantage (Help) every round!",
        },
        actions: [
          {
            id: "valka-tolong",
            label: { id: "Sembuhkan / Jangkau Putri Valka di Balik Batu", en: "Heal or Reach Princess Valka" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "medicine",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Putri Valka bangkit penuh semangat dan langsung bergabung membantu party—memberi Help Action (Advantage serangan) tiap ronde!",
              en: "Princess Valka rises fiercely and joins the fight—granting a Help Action (Advantage) every round!",
            },
            onFailure: {
              id: "Valka tetap bertahan aman di balik batu.",
              en: "Valka stays safe behind cover.",
            },
          },
        ],
      },
      {
        id: "telur_obsidian",
        phrase: { id: "Batu Segel Naga Kuno", en: "Ancient Crimson Dragon-Seal Stone" },
        category: "object",
        contextHint: {
          id: "Artefak misterius epilog—pembuka kampanye tingkat tinggi (Level 7+) bila kelompok ingin terus bermain!",
          en: "Epilogue mystery relic—launches a high-tier campaign (Level 7+) if the group continues!",
        },
        actions: [
          {
            id: "segel-periksa",
            label: { id: "Periksa Denyut Sihir Batu Segel & Terima 1.000 GP", en: "Inspect the Seal Stone & Claim 1,000 GP" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 14,
            onSuccess: {
              id: "Batu ini bukan telur, melainkan kunci penjara naga kuno yang jauh lebih besar di utara—tanda Ignisrax hanyalah pembuka jalan bagi ancaman legendaris! (Plus 1.000 GP & Zirah Mithral dari Raja Thorgar!)",
              en: "Not an egg—it's a prison key for an ancient northern wyrm, proving Ignisrax was merely a herald! (Plus 1,000 GP & Mithral Scale from King Thorgar!)",
            },
            onFailure: {
              id: "Batunya terasa hangat seperti jantung naga dan disimpan aman oleh Empu Borin bersama hadiah 1.000 GP untuk party!",
              en: "The stone hums like a dragon's heart; Borin safeguards it while King Thorgar awards your 1,000 GP!",
            },
          },
        ],
      },
    ],
  },
];
