import type { DmImprovCheatSheet } from "./story-parser";

export { MAKAM_KSATRIA_SCENES } from "./scripts/makam-ksatria";
export { MERCUSUAR_KABUT_SCENES } from "./scripts/mercusuar-kabut";
export { BENTENG_BARA_SCENES } from "./scripts/benteng-bara";

export const STANDARD_DM_DC_TABLE: DmImprovCheatSheet["dcTable"] = [
  {
    dc: 10,
    difficulty: { id: "Mudah (DC 10)", en: "Easy (DC 10)" },
    whenToUse: {
      id: "Tindakan wajar yang kadang meleset saat terburu-buru.",
      en: "Routine tasks that can still fail under pressure.",
    },
    example: {
      id: "Mendengar langkah berat di lorong, memanjat tembok rendah, membujuk warga ramah.",
      en: "Hearing heavy footsteps, climbing a low wall, convincing a friendly villager.",
    },
  },
  {
    dc: 13,
    difficulty: { id: "Sedang (DC 13)", en: "Moderate (DC 13)" },
    whenToUse: {
      id: "Standar petualangan — butuh keahlian atau keberuntungan.",
      en: "Standard adventuring challenge requiring skill or luck.",
    },
    example: {
      id: "Membuka kunci besi tua, melacak jejak basah, membaca gelagat NPC curiga.",
      en: "Picking an old lock, tracking wet prints, sensing a guarded NPC's secret.",
    },
  },
  {
    dc: 15,
    difficulty: { id: "Sulit (DC 15)", en: "Hard (DC 15)" },
    whenToUse: {
      id: "Tantangan serius, jebakan tersembunyi, atau negosiasi berisiko tinggi.",
      en: "Serious obstacles, hidden traps, or high-stakes negotiation.",
    },
    example: {
      id: "Menyelinap di depan penjaga waspada, menguraikan rune kuno, membohongi kultis.",
      en: "Sneaking past alert guards, deciphering runes, bluffing a cult leader.",
    },
  },
  {
    dc: 18,
    difficulty: { id: "Sangat Sulit (DC 18)", en: "Very Hard (DC 18)" },
    whenToUse: {
      id: "Aksi heroik nyaris mustahil yang mengubah jalannya adegan.",
      en: "Near-impossible heroic feats that reshape the scene.",
    },
    example: {
      id: "Menahan gerbang batu runtuh, menawar nyawa di hadapan naga murka.",
      en: "Holding a collapsing stone gate, bargaining with an enraged dragon.",
    },
  },
];

export const MAKAM_KSATRIA_IMPROV: DmImprovCheatSheet = {
  dcTable: STANDARD_DM_DC_TABLE,
  npcReactions: [
    {
      npcName: "Kepala Desa Mira",
      role: { id: "Pemberi Misi · Desa Batu Kelabu", en: "Quest Giver · Greyrock Village" },
      catchphrase: {
        id: "“Sir Aldren gugur membela desa ini—tak mungkin arwahnya murka tanpa sebab!”",
        en: "“Sir Aldren died defending this valley—his spirit wouldn't wake in wrath without cause!”",
      },
      ifFriendly: {
        id: "Memberi uang muka 25 GP + 2 Ramuan Penyembuh dan menjamin penginapan gratis.",
        en: "Gives 25 GP upfront + 2 Healing Potions and free lodging.",
      },
      ifSuspicious: {
        id: "Menahan bayaran penuh hingga makam benar-benar aman kembali.",
        en: "Holds full payment until the tomb rests safely again.",
      },
      ifThreatened: {
        id: "Menarik tawaran misi dan memanggil warga untuk mengusir party.",
        en: "Withdraws the bounty and rallies villagers to drive the party out.",
      },
    },
    {
      npcName: "Garan si Penjaga Gerbang",
      role: { id: "Penjaga Makam Desa", en: "Village Crypt Watchman" },
      catchphrase: {
        id: "“Kalau tulang mulai berbunyi di bawah sana, orang waras memilih pulang minum teh hangat!”",
        en: "“When bones start rattling down there, sensible folk go home for hot tea!”",
      },
      ifFriendly: {
        id: "Meminjamkan obor ekstra dan memberi tahu posisi jebakan panah.",
        en: "Lends spare torches and warns about the dart trap.",
      },
      ifSuspicious: {
        id: "Meminta janji tertulis bahwa mereka bukan pencuri makam.",
        en: "Demands proof they aren't grave robbers.",
      },
      ifThreatened: {
        id: "Menyerah ketakutan tapi meniup peluit yang menyiagakan kerangka di dalam.",
        en: "Yields in fear but blows a whistle alerting skeletons below.",
      },
    },
    {
      npcName: "Sir Aldren (Arwah Ksatria)",
      role: { id: "BOSS · Penjaga Makam Terlupakan", en: "BOSS · Warden of the Forgotten Tomb" },
      catchphrase: {
        id: "“Baja boleh berkarat, namun sumpah penjaga tidak pernah mati!”",
        en: "“Steel may rust, yet a warden's oath never dies!”",
      },
      ifFriendly: {
        id: "Bersedia damai jika Cawan Sumpah dikembalikan dan semboyan Ordo diucapkan.",
        en: "Willing to parley if the Oath Chalice is returned and the Order's motto spoken.",
      },
      ifSuspicious: {
        id: "Mengangkat pedang siaga sambil memberi satu kesempatan menjelaskan maksud.",
        en: "Raises his blade on guard while granting one final chance to explain.",
      },
      ifThreatened: {
        id: "Bertarung penuh dengan kehormatan ksatria—tidak menyerang musuh tumbang.",
        en: "Fights honorably—never striking already-downed opponents.",
      },
    },
  ],
};

export const MERCUSUAR_KABUT_IMPROV: DmImprovCheatSheet = {
  dcTable: STANDARD_DM_DC_TABLE,
  npcReactions: [
    {
      npcName: "Kapten Dermaga Bram",
      role: { id: "Kepala Pelabuhan Tanjung Kelabu", en: "Harbormaster of Greycape" },
      catchphrase: {
        id: "“Angin boleh berubah, tapi pelaut tidak pernah meninggalkan rekannya di kabut!”",
        en: "“Winds may shift, but a sailor never leaves kin lost in the fog!”",
      },
      ifFriendly: {
        id: "Memberikan perahu gratis, ramuan, dan tambahan 150 GP bila adiknya selamat.",
        en: "Provides a free boat, potions, and +150 GP if his brother survives.",
      },
      ifSuspicious: {
        id: "Meminta bukti dari Mercusuar sebelum mencairkan hadiah penuh.",
        en: "Demands proof from the Lighthouse before paying the full bounty.",
      },
      ifThreatened: {
        id: "Memanggil 4 penjaga pelabuhan untuk mengawal party keluar dermaga.",
        en: "Calls 4 harbor guards to escort the party off the pier.",
      },
    },
    {
      npcName: "Raka si Penyelundup",
      role: { id: "Pemandu Gelap Gua Air Surut", en: "Tide Cave Smuggler" },
      catchphrase: {
        id: "“Semua informasi ada harganya, bos — kecuali yang bikin aku ikut dimakan hantu!”",
        en: "“Every secret has a price, boss — except the ones that get me eaten by ghosts!”",
      },
      ifFriendly: {
        id: "Membuka jalur rahasia gratis dan membekali party dengan Belati Perak.",
        en: "Opens the hidden passage free and equips the party with a Silvered Dagger.",
      },
      ifSuspicious: {
        id: "Menjual rute seharga 40 GP dan enggan ikut masuk lebih dalam.",
        en: "Sells the route for 40 GP and refuses to go deeper.",
      },
      ifThreatened: {
        id: "Melempar bom asap garam dan menghilang ke tebing pantai.",
        en: "Drops a salt smoke bomb and vanishes up the cliffside.",
      },
    },
    {
      npcName: "Pendeta Kabut Malrik",
      role: { id: "BOSS · Pemimpin Kultus Lentera Garam", en: "BOSS · Salt Lantern Cult Leader" },
      catchphrase: {
        id: "“Ketika badai menelan darah dagingku, tak satu pun lonceng pelabuhan berbunyi!”",
        en: "“When the storm swallowed my kin, not a single harbor bell rang for them!”",
      },
      ifFriendly: {
        id: "Goyah bila party menunjukkan empati pada tragedi keluarganya.",
        en: "Wavers if the party shows genuine empathy for his lost family.",
      },
      ifSuspicious: {
        id: "Tetap berlindung di belakang Penjaga Kubur sambil menjaga jarak mantra.",
        en: "Holds behind his Armored Tomb Guard at spellcasting range.",
      },
      ifThreatened: {
        id: "Menyalakan daya penuh Lentera Arwah dan memanggil Arwah Pelaut di Ronde 2.",
        en: "Surges the Soul Lantern and summons Spectral Sailors on Round 2.",
      },
    },
  ],
};

export const BENTENG_BARA_IMPROV: DmImprovCheatSheet = {
  dcTable: STANDARD_DM_DC_TABLE,
  npcReactions: [
    {
      npcName: "Raja Kurcaci Thorgar",
      role: { id: "Penguasa Benteng Khaz-Raka", en: "Lord of Khaz-Raka Hold" },
      catchphrase: {
        id: "“Gunung ini ditempa keringat leluhur kami — bukan bantal tidur kadal bersayap!”",
        en: "“This mountain was forged by our ancestors' sweat — not a winged lizard's bed!”",
      },
      ifFriendly: {
        id: "Membuka gudang pusaka (Potion of Fire Resistance) dan bonus 500 GP jika Valka selamat.",
        en: "Opens the vault (Fire Resistance potions) and +500 GP bonus if Valka survives.",
      },
      ifSuspicious: {
        id: "Memberi peralatan seadanya dan menuntut sisik naga sebagai bukti.",
        en: "Offers minimal gear and demands a dragon scale as proof.",
      },
      ifThreatened: {
        id: "Enam Pengawal Perisai Kurcaci menutup pintu aula — negosiasi buntu.",
        en: "Six Dwarven Shieldbearers seal the hall — negotiations collapse.",
      },
    },
    {
      npcName: "Putri Valka Khaz-Raka",
      role: { id: "Pewaris Takhta & Pengintai", en: "Heir & Scout of Khaz-Raka" },
      catchphrase: {
        id: "“Jangan berdiri berdekatan! Bidik sisik retak di bawah sayap kirinya!”",
        en: "“Don't bunch up! Aim for the cracked scale beneath its left wing!”",
      },
      ifFriendly: {
        id: "Jika dibangunkan saat pertarungan, ia memberi Advantage lewat Help Action tiap ronde!",
        en: "If revived mid-fight, she grants 1 ally Advantage every round via Help!",
      },
      ifSuspicious: {
        id: "Tetap waspada hingga party menyebut nama ayahnya, Raja Thorgar.",
        en: "Stays guarded until the party speaks her father King Thorgar's name.",
      },
      ifThreatened: {
        id: "Menarik kapak cadangannya dan menolak dijadikan alat tawar-menawar.",
        en: "Draws her spare axe and refuses to be used as leverage.",
      },
    },
    {
      npcName: "Ignisrax, Naga Merah Muda",
      role: { id: "BOSS · Penguasa Kawah Puncak Bara", en: "BOSS · Tyrant of Ember Caldera" },
      catchphrase: {
        id: "“Emas, batu, dan tulang kalian — semuanya akan meleleh menjadi mahkotaku!”",
        en: "“Gold, stone, and your bones — all shall melt into my crown!”",
      },
      ifFriendly: {
        id: "Mau mengobrol sebentar jika dipuji habis-habisan (memberi waktu menyebar formasi).",
        en: "Entertains brief talk if lavishly flattered (letting the party spread out).",
      },
      ifSuspicious: {
        id: "Terbang menjaga jarak dan langsung membuka ronde dengan Fire Breath.",
        en: "Hovers at range and opens immediately with Fire Breath.",
      },
      ifThreatened: {
        id: "Menyerang brutal karakter yang menyentuh harta atau membawa senjata Rune Es.",
        en: "Savagely targets anyone touching its hoard or wielding Frost-Runed steel.",
      },
    },
  ],
};
