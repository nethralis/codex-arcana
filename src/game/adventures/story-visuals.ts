import type { StorySceneVisuals } from "./story-parser";

/**
 * Storybook 16:9 scene illustrations (with clickable DM objective pins),
 * inline NPC/Monster portrait cards, and inline Key Item/Artifact cards
 * for all 18 chapters (6 chapters × 3 adventure packs).
 */
export const STORY_SCENE_VISUALS: Record<string, StorySceneVisuals> = {
  // =========================================================================
  // PAKET 1: MAKAM KSATRIA TERLUPAKAN (6 BABAK)
  // =========================================================================
  "makam-act-1": {
    illustration: {
      imageUrl: "/scenes/makam-kedai.jpg",
      title: { id: "Kedai Lentera Abu · Desa Batu Kelabu", en: "Ash Lantern Inn · Greyrock Village" },
      subtitle: {
        id: "Perapian hangat di tengah malam hujan saat Kepala Desa Mira tiba membawa surat bersegel perak retak.",
        en: "A warm rainy hearth moments before Elder Mira arrives clutching a cracked silver-sealed letter.",
      },
      pins: [
        { triggerId: "kepala_desa", label: { id: "Kepala Desa Mira (Pintu)", en: "Elder Mira (Doorway)" }, x: 34, y: 54 },
        { triggerId: "meja_bar", label: { id: "Meja Bar Bramwell", en: "Bramwell's Bar" }, x: 52, y: 64 },
        { triggerId: "surat_segel", label: { id: "Surat Segel Perak", en: "Silver-Sealed Letter" }, x: 44, y: 74 },
        { triggerId: "pemabuk_kedai", label: { id: "Pengelana Berjubah (Pojok)", en: "Hooded Traveler (Booth)" }, x: 80, y: 62 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "kepala_desa",
        afterBlockIndex: 3,
        name: { id: "Kepala Desa Mira", en: "Village Elder Mira" },
        role: { id: "Pemberi Misi · Pemimpin Desa Batu Kelabu", en: "Quest Giver · Greyrock Elder" },
        imageUrl: "/portraits/npcs/mira.jpg",
        kind: "npc",
      },
    ],
    inlineItems: [
      {
        id: "item-surat-segel",
        triggerId: "surat_segel",
        afterBlockIndex: 3,
        name: { id: "Surat Bersegel Perak Retak", en: "Cracked Silver-Sealed Chapel Letter" },
        visibleDescription: {
          id: "Perkamen kapel tua bersegel lilin perak bergambar perisai yang retak tak wajar dengan sisa kabut ungu tipis.",
          en: "Aged chapel parchment stamped with a cracked silver shield wax seal leaking faint violet wisps.",
        },
        dmNote: {
          id: "Rahasia DM: Segel retak akibat mantra Necromancy murah Vexen—bukti makam dibobol dari luar, bukan Sir Aldren yang marah.",
          en: "DM Secret: Cracked by Vexen's cheap Necromancy—proves looters broke in rather than Aldren waking in wrath.",
        },
        imageUrl: "/items/surat-segel-perak.jpg",
        rarity: "common",
      },
    ],
  },
  "makam-act-2": {
    illustration: {
      imageUrl: "/maps/menara-obsidian.jpg",
      title: { id: "Desa Batu Kelabu · Tengah Malam", en: "Greyrock Village · Midnight" },
      subtitle: {
        id: "Alun-alun berkabut, menara lonceng Kapel Perisai Perak, pondok Toby di dekat pemakaman, dan bengkel pandai besi Dorn.",
        en: "Misty cobblestone square, the Silver Shield Chapel belfry, Toby's cottage near the graveyard, and Dorn's glowing smithy.",
      },
      pins: [
        { triggerId: "kapel_lonceng", label: { id: "Kapel Tua Perisai Perak", en: "Old Silver Shield Chapel" }, x: 68, y: 28 },
        { triggerId: "pondok_toby", label: { id: "Pondok Kecil Toby", en: "Toby's Cottage" }, x: 84, y: 54 },
        { triggerId: "pandai_besi", label: { id: "Bengkel Dorn si Pandai Besi", en: "Dorn's Smithy" }, x: 28, y: 48 },
      ],
    },
    inlinePortraits: [],
  },
  "makam-act-3": {
    illustration: {
      imageUrl: "/scenes/makam-hutan.jpg",
      title: { id: "Lereng Hutan Pinus Bukit Makam", en: "Barrow Hill Pine Slope" },
      subtitle: {
        id: "Jalur berlumpur di tengah hujan malam tempat kawanan serigala gunung dan pecahan lentera Toby ditemukan.",
        en: "Rain-slicked pine switchback where startled mountain wolves prowl beside Toby's shattered lantern.",
      },
      pins: [
        { triggerId: "lereng_longsor", label: { id: "Tebing Lumpur Licin", en: "Slick Mudslide Ledge" }, x: 36, y: 66 },
        { triggerId: "serigala_bukit", label: { id: "Kawanan Serigala Gunung", en: "Grey Mountain Wolves" }, x: 56, y: 46 },
        { triggerId: "pecahan_lentera", label: { id: "Pecahan Kaca Hijau Toby", en: "Toby's Green Lantern Shard" }, x: 68, y: 58 },
      ],
    },
    inlinePortraits: [],
  },
  "makam-act-4": {
    illustration: {
      imageUrl: "/scenes/makam-gerbang.jpg",
      title: { id: "Gerbang Makam Lembah Kelabu", en: "Greyrock Barrow Gate" },
      subtitle: {
        id: "Gapura batu berlumut tempat Ksatria Penjaga bertopeng baja Garan berdiri waspada.",
        en: "Moss-draped archway where masked steel Watchman Garan stands guard.",
      },
      pins: [
        { triggerId: "prasasti_perisai", label: { id: "Prasasti Perisai Retak", en: "Cracked Shield Inscription" }, x: 34, y: 52 },
        { triggerId: "penjaga_gerbang", label: { id: "Ksatria Penjaga Garan", en: "Masked Watchman Garan" }, x: 60, y: 58 },
        { triggerId: "jejak_lumpur", label: { id: "Jejak Lilin Ungu & Parit", en: "Purple Wax & South Drain" }, x: 50, y: 80 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "penjaga_gerbang",
        afterBlockIndex: 1,
        name: { id: "Garan si Ksatria Penjaga Gerbang", en: "Garan the Masked Gate Knight" },
        role: { id: "Ksatria Penjaga Bertopeng Baja · Kakak Toby", en: "Masked Steel Gate Knight · Toby's Brother" },
        imageUrl: "/portraits/npcs/garan.jpg",
        kind: "npc",
      },
    ],
  },
  "makam-act-5": {
    illustration: {
      imageUrl: "/scenes/makam-lorong.jpg",
      title: { id: "Lorong Relik & Kapel Bawah Tanah", en: "Sunken Reliquary & Lower Chapel" },
      subtitle: {
        id: "Koridor batu lembap dengan pintu besi berjebakan, altar terkutuk, dan komplotan Vexen.",
        en: "Damp crypt corridor with a trapped iron door, cursed purple-wax altar, and Vexen's looters.",
      },
      pins: [
        { triggerId: "pintu_besi", label: { id: "Pintu Besi Terkunci", en: "Locked Iron Door" }, x: 49, y: 48 },
        { triggerId: "altar_terkutuk", label: { id: "Altar Lilin Ungu", en: "Cursed Purple-Wax Altar" }, x: 76, y: 64 },
        { triggerId: "vexen_pencuri", label: { id: "Vexen si Pencuri Makam", en: "Vexen the Tomb Raider" }, x: 26, y: 58 },
        { triggerId: "cawan_sumpah", label: { id: "Cawan Sumpah Perak", en: "Silver Oath Chalice" }, x: 36, y: 74 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "vexen_pencuri",
        afterBlockIndex: 1,
        name: { id: "Vexen si Pencuri Makam", en: "Vexen the Tomb Raider" },
        role: { id: "MINI-BOSS · Pemimpin Komplotan Lilin Ungu", en: "MINI-BOSS · Purple Wax Looter" },
        imageUrl: "/portraits/npcs/vexen.jpg",
        kind: "monster",
      },
    ],
    inlineItems: [
      {
        id: "item-cawan-sumpah",
        triggerId: "cawan_sumpah",
        afterBlockIndex: 1,
        name: { id: "Cawan Sumpah Perak Sir Aldren", en: "Sir Aldren's Silver Oath Chalice" },
        visibleDescription: {
          id: "Piala perak kuno berukir barisan ksatria perisai yang memancarkan kabut biru sejuk dari tepinya.",
          en: "Ornate antique silver goblet etched with tiny shield-knights, breathing cool pale-blue mist.",
        },
        dmNote: {
          id: "Rahasia DM: Meletakkan cawan ini di Altar Perisai Babak 6 langsung menenangkan BOSS Sir Aldren tanpa duel mematikan!",
          en: "DM Secret: Placing this chalice on the Act 6 Shield Altar instantly calms BOSS Sir Aldren peacefully!",
        },
        imageUrl: "/items/cawan-sumpah.jpg",
        rarity: "rare",
      },
    ],
  },
  "makam-act-6": {
    illustration: {
      imageUrl: "/scenes/makam-boss.jpg",
      title: { id: "Ruang Sarkofagus Sir Aldren", en: "Sarcophagus Vault of Sir Aldren" },
      subtitle: {
        id: "Kubah marmer retak bermandikan cahaya biru spektral sang Ksatria Hampa.",
        en: "Cracked marble vault bathed in the pale blue glow of the Hollow Knight.",
      },
      pins: [
        { triggerId: "ksatria_hampa", label: { id: "Sir Aldren (BOSS)", en: "Sir Aldren (BOSS)" }, x: 50, y: 42 },
        { triggerId: "altar_perisai", label: { id: "Altar Perisai Kosong", en: "Empty Shield Altar" }, x: 72, y: 58 },
        { triggerId: "pedang_cahaya", label: { id: "Pedang +1 'Cahaya Lembah'", en: "+1 'Vale's Light'" }, x: 32, y: 72 },
        { triggerId: "hook_mercusuar", label: { id: "Kurir Tanjung Kelabu", en: "Greycape Courier" }, x: 82, y: 76 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "ksatria_hampa",
        afterBlockIndex: 0,
        name: { id: "Sir Aldren, Ksatria Hampa", en: "Hollow Knight Sir Aldren" },
        role: { id: "BOSS · Arwah Penjaga Ordo Perisai Perak", en: "BOSS · Spectral Warden" },
        imageUrl: "/portraits/npcs/sir-aldren.jpg",
        kind: "monster",
      },
    ],
    inlineItems: [
      {
        id: "item-pedang-cahaya",
        triggerId: "pedang_cahaya",
        afterBlockIndex: 3,
        name: { id: "Pedang +1 'Cahaya Lembah'", en: "+1 Longsword 'Vale's Light'" },
        visibleDescription: {
          id: "Pedang panjang perak-baja dengan pelindung silang bersayap emas dan permata batu surya yang memancarkan sinar fajar hangat.",
          en: "Silver-steel knightly longsword with winged golden crossguard and a glowing sunstone pommel.",
        },
        dmNote: {
          id: "Efek DM: Longsword +1 (Magic). Saat diucapkan kata sandinya, bilah menyala 15 ft Bright Light + 15 ft Dim Light.",
          en: "DM Stats: +1 Magic Longsword. On command sheds 15 ft Bright Light + 15 ft Dim Light.",
        },
        imageUrl: "/items/pedang-cahaya-lembah.jpg",
        rarity: "uncommon",
      },
    ],
  },

  // =========================================================================
  // PAKET 2: MERCUSUAR KABUT KELAM (6 BABAK)
  // =========================================================================
  "mercusuar-act-1": {
    illustration: {
      imageUrl: "/scenes/makam-kedai.jpg",
      title: { id: "Kedai Sauh Patah · Tanjung Kelabu", en: "Broken Anchor Tavern · Greycape" },
      subtitle: {
        id: "Kedai pelaut hangat di tengah malam berkabut saat Kapten Bram datang membawa kabar hilangnya awak kapal.",
        en: "Warm harbor tavern on a misty night as Captain Bram brings word of the missing sailors.",
      },
      pins: [
        { triggerId: "kedai_sauh", label: { id: "Meja Bar Sauh Patah", en: "Broken Anchor Bar" }, x: 52, y: 60 },
        { triggerId: "kapten_bram", label: { id: "Kapten Dermaga Bram", en: "Captain Bram" }, x: 34, y: 58 },
        { triggerId: "nelayan_tua", label: { id: "Nelayan Tua Bermata Satu", en: "One-Eyed Fisherman" }, x: 80, y: 64 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "kapten_bram",
        afterBlockIndex: 1,
        name: { id: "Kapten Dermaga Bram", en: "Harbormaster Captain Bram" },
        role: { id: "Pemberi Misi · Kepala Pelabuhan", en: "Quest Giver · Harbormaster" },
        imageUrl: "/portraits/npcs/kapten-bram.jpg",
        kind: "npc",
      },
    ],
  },
  "mercusuar-act-2": {
    illustration: {
      imageUrl: "/scenes/mercusuar-dermaga.jpg",
      title: { id: "Dermaga Kapal Kosong 'Bintang Utara'", en: "Empty 'Northstar' Pier" },
      subtitle: {
        id: "Kapal berdebu garam ungu di dermaga dan pondok herbal Tabib Elowen.",
        en: "Violet-salted ghost sloop at dock beside Healer Elowen's apothecary shack.",
      },
      pins: [
        { triggerId: "kapal_karam", label: { id: "Kapal 'Bintang Utara'", en: "Ship 'Northstar'" }, x: 26, y: 58 },
        { triggerId: "peti_logbook", label: { id: "Kabin Buku Log & Kompas", en: "Logbook & Compass" }, x: 46, y: 68 },
        { triggerId: "tabib_elowen", label: { id: "Pos Tabib Elowen", en: "Healer Elowen" }, x: 76, y: 60 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "tabib_elowen",
        afterBlockIndex: 1,
        name: { id: "Tabib Elowen", en: "Healer Elowen" },
        role: { id: "Herbalis & Saksi Sejarah Mercusuar", en: "Herbalist & Lorekeeper" },
        imageUrl: "/portraits/npcs/tabib-elowen.jpg",
        kind: "npc",
      },
    ],
  },
  "mercusuar-act-3": {
    illustration: {
      imageUrl: "/maps/benteng-kabut-abu.jpg",
      title: { id: "Tebing Pinus & Pantai Karang", en: "Pine Bluff & Reef Shore" },
      subtitle: {
        id: "Angin pesisir berbisik dari arah mercusuar, hutan pinus tebing, dan pantai karang berbangkaian kapal.",
        en: "Whispering sea-gale from the lighthouse, coastal pine bluff, and shipwreck reef shore.",
      },
      pins: [
        { triggerId: "bisikan_kabut", label: { id: "Bisikan Kabut Mercusuar", en: "Lighthouse Fog Whispers" }, x: 20, y: 22 },
        { triggerId: "kepiting_karang", label: { id: "Kepiting Karang Raksasa", en: "Giant Reef Crabs" }, x: 72, y: 76 },
        { triggerId: "tanda_penyelundup", label: { id: "Pilar Jangkar Patah", en: "Broken Anchor Pillar" }, x: 68, y: 56 },
      ],
    },
    inlinePortraits: [],
  },
  "mercusuar-act-4": {
    illustration: {
      imageUrl: "/scenes/mercusuar-gua.jpg",
      title: { id: "Gua Pantai Air Surut", en: "Low-Tide Shipwreck Cave" },
      subtitle: {
        id: "Bangkai perahu, gudang tong penyelundup Raka, dan gerbang katrol pasang surut.",
        en: "Wrecked hull, Raka's smuggler casks, and the rusted tidal pulley gate.",
      },
      pins: [
        { triggerId: "raka_penyelundup", label: { id: "Raka si Penyelundup", en: "Raka the Smuggler" }, x: 46, y: 62 },
        { triggerId: "gerbang_air", label: { id: "Gerbang Katrol Pasang Surut", en: "Tidal Pulley Gate" }, x: 74, y: 48 },
        { triggerId: "peti_garam", label: { id: "Peti Garam Dewan Dagang", en: "Trade Council Salt Crate" }, x: 26, y: 72 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "raka_penyelundup",
        afterBlockIndex: 0,
        name: { id: "Raka si Penyelundup", en: "Raka the Smuggler" },
        role: { id: "Pemandu Gelap Gua Air Surut", en: "Tide Cave Smuggler" },
        imageUrl: "/portraits/npcs/raka.jpg",
        kind: "npc",
      },
    ],
  },
  "mercusuar-act-5": {
    illustration: {
      imageUrl: "/scenes/mercusuar-sel.jpg",
      title: { id: "Ruang Sel Dasar Mercusuar", en: "Lighthouse Sunken Cellar" },
      subtitle: {
        id: "Jeruji awak kapal, anglo garam hijau, Kapten Tenggelam Vane, dan Jurnal Malrik.",
        en: "Captive sailor cells, green salt braziers, Drowned Captain Vane, and Malrik's Journal.",
      },
      pins: [
        { triggerId: "jeruji_sel", label: { id: "Jeruji Sel Bintang Utara", en: "Captive Crew Cells" }, x: 28, y: 54 },
        { triggerId: "kapten_tenggelam", label: { id: "Kapten Tenggelam Vane", en: "Drowned Captain Vane" }, x: 54, y: 60 },
        { triggerId: "meja_jurnal", label: { id: "Jurnal Kulit Malrik", en: "Malrik's Journal Desk" }, x: 78, y: 62 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "kapten_tenggelam",
        afterBlockIndex: 1,
        name: { id: "Kapten Tenggelam Vane", en: "Drowned Captain Vane" },
        role: { id: "MINI-BOSS · Undead Penjaga Sel", en: "MINI-BOSS · Undead Cell Warden" },
        imageUrl: "/portraits/npcs/kapten-vane.jpg",
        kind: "monster",
      },
    ],
    inlineItems: [
      {
        id: "item-jurnal-malrik",
        triggerId: "meja_jurnal",
        afterBlockIndex: 1,
        name: { id: "Jurnal Kulit Basah Pendeta Malrik", en: "Priest Malrik's Salt-Crusted Journal" },
        visibleDescription: {
          id: "Buku catatan kulit tua berkait kuningan korosi, bertabur kristal garam putih dan ukiran rune ungu berpendar.",
          en: "Salt-crusted leather tome with corroded brass clasps and glowing violet occult sigils.",
        },
        dmNote: {
          id: "Rahasia DM: Mengungkap kelemahan BOSS Babak 6—memecahkan atau memurnikan Lentera Arwah langsung meruntuhkan perisai Malrik!",
          en: "DM Secret: Reveals Act 6 Boss mechanic—breaking or purifying the Soul Lantern collapses Malrik's shield!",
        },
        imageUrl: "/items/jurnal-malrik.jpg",
        rarity: "uncommon",
      },
    ],
  },
  "mercusuar-act-6": {
    illustration: {
      imageUrl: "/scenes/mercusuar-boss.jpg",
      title: { id: "Ruang Lentera Puncak Mercusuar", en: "Lighthouse Summit Lantern Room" },
      subtitle: {
        id: "Menara kaca diterpa badai tempat Lentera Arwah hijau menyedot jiwa teluk.",
        en: "Storm-lashed glass tower where the green Soul Lantern feeds the mist.",
      },
      pins: [
        { triggerId: "lentera_arwah", label: { id: "Lentera Arwah Hijau", en: "Green Soul Lantern" }, x: 50, y: 36 },
        { triggerId: "pendeta_malrik", label: { id: "BOSS Malrik", en: "BOSS Malrik" }, x: 66, y: 58 },
        { triggerId: "penjaga_kubur", label: { id: "Penjaga Kubur Zirah", en: "Armored Guard" }, x: 32, y: 66 },
        { triggerId: "lentera_penyingkap", label: { id: "Lentera Penyingkap", en: "Lantern of Revealing" }, x: 52, y: 74 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "pendeta_malrik",
        afterBlockIndex: 0,
        name: { id: "Pendeta Kabut Malrik", en: "Mist Priest Malrik" },
        role: { id: "BOSS · Pemimpin Kultus Lentera Garam", en: "BOSS · Salt Lantern Cult Leader" },
        imageUrl: "/portraits/npcs/malrik.jpg",
        kind: "monster",
      },
    ],
    inlineItems: [
      {
        id: "item-lentera-arwah",
        triggerId: "lentera_arwah",
        afterBlockIndex: 0,
        name: { id: "Lentera Arwah Hijau (Mekanik Arena)", en: "Emerald Soul Lantern (Boss Relic)" },
        visibleDescription: {
          id: "Lentera kuningan pelaut berkisi besi yang memancarkan kabut zamrud dingin dan percikan arwah.",
          en: "Antique iron-caged brass beacon radiating thick spectral emerald mist and swirling spirit motes.",
        },
        dmNote: {
          id: "Rahasia DM: AC 12, HP 20. Selama aktif Malrik kebal setengah damage; hancurkan/murnikan untuk Stun Malrik 1 ronde.",
          en: "DM Secret: AC 12, 20 HP. While active Malrik has damage resistance; shatter/purify to Stun him 1 round.",
        },
        imageUrl: "/items/lentera-arwah.jpg",
        rarity: "rare",
      },
      {
        id: "item-lentera-penyingkap",
        triggerId: "lentera_penyingkap",
        afterBlockIndex: 3,
        name: { id: "Lentera Penyingkap (Lantern of Revealing)", en: "Lantern of Revealing" },
        visibleDescription: {
          id: "Lentera kuningan emas murni yang memancarkan cahaya hangat jernih penembus bayangan.",
          en: "Gleaming golden-brass lantern shining pure warm amber light that pierces shadow.",
        },
        dmNote: {
          id: "Efek DM: Uncommon Magic Item — menerangi 30 ft Bright + 30 ft Dim dan menyingkap makhluk/objek Invisible dalam Bright Light.",
          en: "DM Stats: Uncommon Magic Item — sheds 30 ft Bright + 30 ft Dim light and reveals Invisible creatures/objects.",
        },
        imageUrl: "/items/lentera-penyingkap.jpg",
        rarity: "uncommon",
      },
    ],
  },

  // =========================================================================
  // PAKET 3: BENTENG BARA SANG NAGA (6 BABAK)
  // =========================================================================
  "bara-act-1": {
    illustration: {
      imageUrl: "/scenes/bara-aula.jpg",
      title: { id: "Aula Basalt Benteng Khaz-Raka", en: "Basalt Throne Hall of Khaz-Raka" },
      subtitle: {
        id: "Aula megah kurcaci tempat Raja Thorgar menggelar dewan perang merebut tambang Mithral.",
        en: "Colossal dwarven hall where King Thorgar convenes the war council to reclaim Ember Peak.",
      },
      pins: [
        { triggerId: "raja_thorgar", label: { id: "Takhta Raja Thorgar", en: "King Thorgar" }, x: 50, y: 44 },
        { triggerId: "meja_perjamuan", label: { id: "Meja Perjamuan Klan", en: "Clan Feast Table" }, x: 30, y: 70 },
        { triggerId: "pengintai_selamat", label: { id: "Pengintai Terluka", en: "Wounded Scout" }, x: 76, y: 66 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "raja_thorgar",
        afterBlockIndex: 1,
        name: { id: "Raja Kurcaci Thorgar", en: "Dwarf King Thorgar" },
        role: { id: "Pemberi Misi · Penguasa Khaz-Raka", en: "Quest Giver · Lord of Khaz-Raka" },
        imageUrl: "/portraits/npcs/raja-thorgar.jpg",
        kind: "npc",
      },
    ],
  },
  "bara-act-2": {
    illustration: {
      imageUrl: "/maps/puncak-bara.jpg",
      title: { id: "Meja Peta Tambang & Bengkel Empu Borin", en: "Mine Map Table & Borin's Forge" },
      subtitle: {
        id: "Peta taktis Pegunungan Puncak Bara: Benteng Khaz-Raka, Jembatan Rantai Lava, dan Kawah Naga.",
        en: "Tactical relief map of Ember Peak: Khaz-Raka Citadel, Lava Chain Bridge, and Dragon Caldera.",
      },
      pins: [
        { triggerId: "empu_borin", label: { id: "Bengkel Empu Borin (Khaz-Raka)", en: "Runesmith Borin (Khaz-Raka)" }, x: 20, y: 54 },
        { triggerId: "peta_tambang", label: { id: "Jalur Jembatan & Kawah", en: "Bridge & Caldera Map" }, x: 56, y: 48 },
        { triggerId: "arsip_klan", label: { id: "Arsip Sejarah & Kuil Api", en: "Dragon Lore Archives" }, x: 86, y: 66 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "empu_borin",
        afterBlockIndex: 0,
        name: { id: "Empu Rune Borin", en: "Runesmith Borin" },
        role: { id: "Kepala Pandai Besi · Ahli Rune Es", en: "Master Smith · Frost Runes" },
        imageUrl: "/portraits/npcs/empu-borin.jpg",
        kind: "npc",
      },
    ],
  },
  "bara-act-3": {
    illustration: {
      imageUrl: "/scenes/bara-hutan.jpg",
      title: { id: "Hutan Hangus Abu Puncak Bara", en: "Ash-Scorched Slope of Ember Peak" },
      subtitle: {
        id: "Lereng vulkanik berasap belerang, gerobak kurcaci hangus, dan perisai retak Putri Valka.",
        en: "Sulfur-choked volcanic slope, burned dwarven supply cart, and Princess Valka's cracked shield.",
      },
      pins: [
        { triggerId: "gerobak_terbakar", label: { id: "Gerobak Terbakar", en: "Burned Supply Cart" }, x: 22, y: 66 },
        { triggerId: "lambang_valka", label: { id: "Perisai Retak Valka", en: "Valka's Cracked Shield" }, x: 32, y: 78 },
        { triggerId: "satwa_abu", label: { id: "Anjing Api Lereng", en: "Scorched Slope Hounds" }, x: 52, y: 58 },
        { triggerId: "celah_belerang", label: { id: "Celah Uap Belerang", en: "Sulfur Steam Vents" }, x: 76, y: 76 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "lambang_valka",
        afterBlockIndex: 0,
        name: { id: "Putri Valka Khaz-Raka", en: "Princess Valka Khaz-Raka" },
        role: { id: "Pewaris Takhta · Hilang di Puncak", en: "Dwarven Heir · Missing Above" },
        imageUrl: "/portraits/npcs/putri-valka.jpg",
        kind: "npc",
      },
    ],
    inlineItems: [
      {
        id: "item-perisai-valka",
        triggerId: "lambang_valka",
        afterBlockIndex: 0,
        name: { id: "Perisai Mithral Retak Putri Valka", en: "Princess Valka's Cracked Mithral Shield" },
        visibleDescription: {
          id: "Perisai kurcaci berbingkai emas dengan ukiran landasan tempa yang hangus di tepi bawahnya akibat api naga.",
          en: "Gold-rimmed dwarven Mithral shield bearing an anvil crest, scorched and cracked along its lower edge.",
        },
        dmNote: {
          id: "Rahasia DM: Goresan pisau di bagian dalam perisai membuktikan Valka selamat dan bersembunyi di tepi Kawah Babak 6.",
          en: "DM Secret: Dagger scratches inside prove Valka survived and awaits rescue at the Act 6 caldera rim.",
        },
        imageUrl: "/items/perisai-valka.jpg",
        rarity: "uncommon",
      },
    ],
  },
  "bara-act-4": {
    illustration: {
      imageUrl: "/scenes/bara-gerbang.jpg",
      title: { id: "Gerbang Tambang Luar Puncak Bara", en: "Outer Mine Gate · Ember Peak" },
      subtitle: {
        id: "Gerbang Rune Besi Kurcaci di lereng basalt, pos pengintai Kobold, dan celah ventilasi rahasia.",
        en: "Iron Dwarven Rune Doors in the basalt cliff, Kobold lookout crag, and hidden ventilation shaft.",
      },
      pins: [
        { triggerId: "pos_kobold", label: { id: "Pos Pengintai Kobold", en: "Kobold Lookout Crag" }, x: 68, y: 48 },
        { triggerId: "gerbang_rune", label: { id: "Gerbang Rune Besi", en: "Iron Rune Doors" }, x: 40, y: 74 },
        { triggerId: "lorong_ventilasi", label: { id: "Terowongan Ventilasi", en: "Ventilation Shaft" }, x: 20, y: 64 },
      ],
    },
    inlinePortraits: [],
  },
  "bara-act-5": {
    illustration: {
      imageUrl: "/scenes/bara-jembatan.jpg",
      title: { id: "Jembatan Rantai Lava", en: "Lava Chain Bridge" },
      subtitle: {
        id: "Jembatan besi gantung di atas ngarai magma yang dijaga Salamander Api bayaran.",
        en: "Iron suspension bridge over glowing magma guarded by a mercenary Fire Salamander.",
      },
      pins: [
        { triggerId: "jembatan_lava", label: { id: "Dek Jembatan Rantai", en: "Swaying Chain Deck" }, x: 38, y: 68 },
        { triggerId: "salamander_penjaga", label: { id: "Salamander Api (MINI-BOSS)", en: "Fire Salamander" }, x: 58, y: 54 },
        { triggerId: "pintu_kawah", label: { id: "Gerbang Dalam Kawah", en: "Caldera Threshold" }, x: 78, y: 42 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "salamander_penjaga",
        afterBlockIndex: 1,
        name: { id: "Salamander Api Penjaga", en: "Guardian Fire Salamander" },
        role: { id: "MINI-BOSS · Tentara Bayaran Elemental", en: "MINI-BOSS · Elemental Mercenary" },
        imageUrl: "/portraits/npcs/salamander.jpg",
        kind: "monster",
      },
    ],
  },
  "bara-act-6": {
    illustration: {
      imageUrl: "/scenes/bara-boss.jpg",
      title: { id: "Kawah Sarang Naga Ignisrax", en: "Volcanic Caldera of Ignisrax" },
      subtitle: {
        id: "Kawah berpendar bara dengan 3 pilar basalt retak, tumpukan Mithral, dan Putri Valka.",
        en: "Open ember caldera ringed by 3 cracked basalt pillars, Mithral hoard, and Princess Valka.",
      },
      pins: [
        { triggerId: "naga_ignisrax", label: { id: "BOSS Ignisrax", en: "BOSS Ignisrax" }, x: 52, y: 36 },
        { triggerId: "pilar_basalt", label: { id: "Pilar Basalt Retak", en: "Cracked Basalt Pillar" }, x: 24, y: 50 },
        { triggerId: "tumpukan_harta", label: { id: "Harta & Palu Rune Es", en: "Hoard & Frost Hammer" }, x: 54, y: 74 },
        { triggerId: "putri_valka", label: { id: "Putri Valka (Sekutu)", en: "Princess Valka" }, x: 80, y: 66 },
      ],
    },
    inlinePortraits: [
      {
        triggerId: "naga_ignisrax",
        afterBlockIndex: 0,
        name: { id: "Ignisrax, Naga Merah Muda", en: "Ignisrax, Young Red Dragon" },
        role: { id: "BOSS EPIK · Penguasa Kawah Puncak Bara", en: "EPIC BOSS · Tyrant of Ember Peak" },
        imageUrl: "/portraits/npcs/ignisrax.jpg",
        kind: "monster",
      },
      {
        triggerId: "putri_valka",
        afterBlockIndex: 0,
        name: { id: "Putri Valka Khaz-Raka", en: "Princess Valka Khaz-Raka" },
        role: { id: "Sekutu · Bantuan Help Action Tiap Ronde", en: "Ally · Grants Help Action" },
        imageUrl: "/portraits/npcs/putri-valka.jpg",
        kind: "npc",
      },
    ],
    inlineItems: [
      {
        id: "item-palu-rune-es",
        triggerId: "tumpukan_harta",
        afterBlockIndex: 2,
        name: { id: "Palu Rune Es Empu Borin", en: "Runesmith Borin's Frost-Rune Warhammer" },
        visibleDescription: {
          id: "Palu perang baja kurcaci gagah berukir rune biru es yang mengeluarkan kabut dingin berkilau.",
          en: "Heavy dwarven steel warhammer etched with blazing sapphire frost runes radiating cold mist.",
        },
        dmNote: {
          id: "Efek DM: Warhammer +1 (Rare) + 1d6 Cold damage setiap hantaman — sangat mematikan bagi monster api!",
          en: "DM Stats: +1 Rare Warhammer dealing extra +1d6 Cold damage per strike!",
        },
        imageUrl: "/items/palu-rune-es.jpg",
        rarity: "rare",
      },
      {
        id: "item-batu-segel-naga",
        triggerId: "telur_obsidian",
        afterBlockIndex: 3,
        name: { id: "Batu Segel Naga Kuno", en: "Ancient Crimson Dragon-Seal Stone" },
        visibleDescription: {
          id: "Batu obsidian berkilau seukuran kepala dengan urat magma merah berdenyut pelan seperti detak jantung.",
          en: "Head-sized faceted obsidian monolith veined with softly pulsing crimson magma runes.",
        },
        dmNote: {
          id: "Rahasia DM: Kunci penjara Ancient Dragon di utara — hook epik bila kampanye berlanjut ke Level 7+.",
          en: "DM Secret: Prison key for an Ancient Northern Wyrm — epic hook if campaign continues to Level 7+.",
        },
        imageUrl: "/items/batu-segel-naga.jpg",
        rarity: "artifact",
      },
    ],
  },
};

/**
 * Maps interactive trigger IDs to their matching NPC/Monster portrait or Key Item artwork
 * so the right-side Action Drawer automatically displays the artwork at the top.
 */
export const TRIGGER_PORTRAIT_URL: Record<string, string> = {
  kepala_desa: "/portraits/npcs/mira.jpg",
  penjaga_gerbang: "/portraits/npcs/garan.jpg",
  vexen_pencuri: "/portraits/npcs/vexen.jpg",
  ksatria_hampa: "/portraits/npcs/sir-aldren.jpg",
  kapten_bram: "/portraits/npcs/kapten-bram.jpg",
  tabib_elowen: "/portraits/npcs/tabib-elowen.jpg",
  raka_penyelundup: "/portraits/npcs/raka.jpg",
  kapten_tenggelam: "/portraits/npcs/kapten-vane.jpg",
  pendeta_malrik: "/portraits/npcs/malrik.jpg",
  raja_thorgar: "/portraits/npcs/raja-thorgar.jpg",
  empu_borin: "/portraits/npcs/empu-borin.jpg",
  lambang_valka: "/portraits/npcs/putri-valka.jpg",
  putri_valka: "/portraits/npcs/putri-valka.jpg",
  salamander_penjaga: "/portraits/npcs/salamander.jpg",
  naga_ignisrax: "/portraits/npcs/ignisrax.jpg",
  // Key Item triggers also show crisp item artwork in the Drawer!
  surat_segel: "/items/surat-segel-perak.jpg",
  cawan_sumpah: "/items/cawan-sumpah.jpg",
  pedang_cahaya: "/items/pedang-cahaya-lembah.jpg",
  meja_jurnal: "/items/jurnal-malrik.jpg",
  lentera_arwah: "/items/lentera-arwah.jpg",
  lentera_penyingkap: "/items/lentera-penyingkap.jpg",
  tumpukan_harta: "/items/palu-rune-es.jpg",
  telur_obsidian: "/items/batu-segel-naga.jpg",
};
