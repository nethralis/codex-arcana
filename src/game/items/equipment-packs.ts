import type { ItemCategory } from "@/types/database";

export interface UnpackedPackItem {
  name: string;
  category: ItemCategory;
  quantity: number;
  weight: number;
  description: string;
}

export interface EquipmentPackSpec {
  id: string;
  matchPatterns: RegExp[];
  label: string;
  items: UnpackedPackItem[];
}

export const EQUIPMENT_PACKS: EquipmentPackSpec[] = [
  {
    id: "explorers-pack",
    label: "Explorer's Pack",
    matchPatterns: [/explorer'?s?\s+pack/i, /paket\s+penjelajah/i],
    items: [
      {
        name: "Backpack",
        category: "gear",
        quantity: 1,
        weight: 5,
        description:
          "Tas ransel kulit kokoh berkapasitas hingga 30 lb perlengkapan petualangan.",
      },
      {
        name: "Bedroll",
        category: "gear",
        quantity: 1,
        weight: 7,
        description:
          "Alas tidur gulung untuk berkemah nyaman saat Long Rest di alam liar atau ruang bawah tanah.",
      },
      {
        name: "Mess Kit",
        category: "gear",
        quantity: 1,
        weight: 1,
        description:
          "Kotak timah berisi cangkir, sendok, garpu, dan panci kecil untuk memasak di perkemahan.",
      },
      {
        name: "Tinderbox",
        category: "gear",
        quantity: 1,
        weight: 1,
        description:
          "Batu api, baja, dan rabuk kering untuk menyalakan Obor atau api unggun dalam 1 Action.",
      },
      {
        name: "Torch",
        category: "gear",
        quantity: 10,
        weight: 1,
        description:
          "Menerangi 20 ft cahaya terang + 20 ft remang selama 1 jam. Bisa dipakai sebagai senjata darurat (1 Fire damage).",
      },
      {
        name: "Rations (1 day)",
        category: "consumable",
        quantity: 10,
        weight: 2,
        description:
          "Bekal makanan kering tahan lama (dendeng, biskuit keras, buah kering) untuk 1 hari penuh.",
      },
      {
        name: "Waterskin",
        category: "gear",
        quantity: 1,
        weight: 5,
        description:
          "Kantung kulit berisi 4 pint air minum untuk mencegah kelelahan (Exhaustion).",
      },
      {
        name: "Hempen Rope (50 feet)",
        category: "gear",
        quantity: 1,
        weight: 10,
        description:
          "Tali rami kuat 50 kaki (≈15 meter) untuk memanjat tebing, turun ke sumur, atau mengikat tawanan.",
      },
    ],
  },
  {
    id: "dungeoneers-pack",
    label: "Dungeoneer's Pack",
    matchPatterns: [/dungeoneer'?s?\s+pack/i, /paket\s+dungeon/i],
    items: [
      {
        name: "Backpack",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Tas ransel kulit kokoh berkapasitas hingga 30 lb.",
      },
      {
        name: "Crowbar",
        category: "gear",
        quantity: 1,
        weight: 5,
        description:
          "Linggis besi — memberi Advantage pada Strength check saat mencongkel peti, pintu macet, atau batu berat.",
      },
      {
        name: "Hammer",
        category: "gear",
        quantity: 1,
        weight: 3,
        description: "Palu besi untuk menancapkan piton atau memecah rintangan rapuh.",
      },
      {
        name: "Piton",
        category: "gear",
        quantity: 10,
        weight: 0.25,
        description:
          "Paku panjat besi untuk menambatkan tali di dinding batu atau mengganjal pintu dungeon.",
      },
      {
        name: "Torch",
        category: "gear",
        quantity: 10,
        weight: 1,
        description:
          "Menerangi 20 ft cahaya terang + 20 ft remang selama 1 jam.",
      },
      {
        name: "Tinderbox",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Pemantik api batu-baja untuk menyalakan Obor dalam 1 Action.",
      },
      {
        name: "Rations (1 day)",
        category: "consumable",
        quantity: 10,
        weight: 2,
        description: "Bekal makanan kering tahan lama untuk 1 hari penuh.",
      },
      {
        name: "Waterskin",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Kantung air kulit berisi 4 pint air minum.",
      },
      {
        name: "Hempen Rope (50 feet)",
        category: "gear",
        quantity: 1,
        weight: 10,
        description: "Tali rami kuat 50 kaki (≈15 meter).",
      },
    ],
  },
  {
    id: "burglars-pack",
    label: "Burglar's Pack",
    matchPatterns: [/burglar'?s?\s+pack/i, /paket\s+pencuri/i],
    items: [
      {
        name: "Backpack",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Tas ransel gelap serbaguna untuk operasi penyusupan.",
      },
      {
        name: "Ball Bearings (bag of 1,000)",
        category: "gear",
        quantity: 1,
        weight: 2,
        description:
          "Tebarkan di area 10×10 ft (1 Action): makhluk yang lewat wajib DEX Save DC 10 atau jatuh Prone.",
      },
      {
        name: "String (10 feet)",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Benang tipis 10 kaki untuk perangkap alarm sederhana bersama lonceng.",
      },
      {
        name: "Bell",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Lonceng kecil untuk alarm perkemahan atau pengalih perhatian penjaga.",
      },
      {
        name: "Candle",
        category: "gear",
        quantity: 5,
        weight: 0,
        description: "Lilin kecil: menerangi 5 ft terang + 5 ft remang selama 1 jam.",
      },
      {
        name: "Crowbar",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Linggis besi — memberi Advantage pada Strength check saat mencongkel.",
      },
      {
        name: "Hammer",
        category: "gear",
        quantity: 1,
        weight: 3,
        description: "Palu untuk menancapkan piton.",
      },
      {
        name: "Piton",
        category: "gear",
        quantity: 10,
        weight: 0.25,
        description: "Paku panjat besi untuk tambatan tali atau ganjal pintu.",
      },
      {
        name: "Hooded Lantern",
        category: "gear",
        quantity: 1,
        weight: 2,
        description:
          "Lentera bertudung: 30 ft terang + 30 ft remang selama 6 jam (1 botol minyak); tudung bisa diturunkan jadi 5 ft remang.",
      },
      {
        name: "Oil (flask)",
        category: "consumable",
        quantity: 2,
        weight: 1,
        description:
          "Bahan bakar lentera (6 jam) atau bisa dilempar & dibakar untuk 5 Fire damage.",
      },
      {
        name: "Rations (1 day)",
        category: "consumable",
        quantity: 5,
        weight: 2,
        description: "Bekal makanan kering tahan lama untuk 1 hari penuh.",
      },
      {
        name: "Tinderbox",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Pemantik api batu-baja untuk menyalakan lentera/lilin.",
      },
      {
        name: "Waterskin",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Kantung air kulit berisi 4 pint air minum.",
      },
      {
        name: "Hempen Rope (50 feet)",
        category: "gear",
        quantity: 1,
        weight: 10,
        description: "Tali rami kuat 50 kaki (≈15 meter).",
      },
    ],
  },
  {
    id: "priests-pack",
    label: "Priest's Pack",
    matchPatterns: [/priest'?s?\s+pack/i, /paket\s+pendeta/i],
    items: [
      {
        name: "Backpack",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Tas ransel kulit untuk membawa perlengkapan ibadah & perjalanan.",
      },
      {
        name: "Blanket",
        category: "gear",
        quantity: 1,
        weight: 3,
        description: "Selimut tebal pelindung dari dingin malam saat istirahat.",
      },
      {
        name: "Candle",
        category: "gear",
        quantity: 10,
        weight: 0,
        description: "Lilin ritual: 5 ft cahaya terang + 5 ft remang selama 1 jam.",
      },
      {
        name: "Tinderbox",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Pemantik api untuk menyalakan lilin dan dupa.",
      },
      {
        name: "Alms Box",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Kotak derma kecil milik kuil atau ordo suci.",
      },
      {
        name: "Incense (block)",
        category: "consumable",
        quantity: 2,
        weight: 0,
        description: "Dupa wangi untuk upacara suci atau ritual pembersihan.",
      },
      {
        name: "Censer",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Pedupaan logam untuk membakar dupa selama upacara.",
      },
      {
        name: "Vestments",
        category: "gear",
        quantity: 1,
        weight: 4,
        description: "Jubah resmi pendeta atau rohaniwan.",
      },
      {
        name: "Rations (1 day)",
        category: "consumable",
        quantity: 2,
        weight: 2,
        description: "Bekal makanan kering tahan lama.",
      },
      {
        name: "Waterskin",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Kantung air kulit berisi 4 pint air minum.",
      },
    ],
  },
  {
    id: "scholars-pack",
    label: "Scholar's Pack",
    matchPatterns: [/scholar'?s?\s+pack/i, /paket\s+cendekiawan/i],
    items: [
      {
        name: "Backpack",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Tas ransel untuk membawa buku dan gulungan catatan.",
      },
      {
        name: "Book of Lore",
        category: "gear",
        quantity: 1,
        weight: 5,
        description:
          "Buku referensi sejarah, sihir, atau pengetahuan kuno untuk membantu riset.",
      },
      {
        name: "Ink (1 ounce bottle)",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Botol tinta hitam untuk menulis catatan atau menyalin gulungan.",
      },
      {
        name: "Ink Pen",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Pena bulu untuk menulis pada perkamen.",
      },
      {
        name: "Parchment (sheet)",
        category: "gear",
        quantity: 10,
        weight: 0,
        description: "10 lembar perkamen kosong untuk peta, surat, atau catatan petualangan.",
      },
      {
        name: "Little Bag of Sand",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Kantung kecil pasir halus untuk mengeringkan tinta atau keperluan sihir.",
      },
      {
        name: "Small Knife",
        category: "gear",
        quantity: 1,
        weight: 0.5,
        description: "Pisau kecil untuk meraut pena bulu dan memotong tali.",
      },
    ],
  },
  {
    id: "diplomats-pack",
    label: "Diplomat's Pack",
    matchPatterns: [/diplomat'?s?\s+pack/i],
    items: [
      {
        name: "Chest",
        category: "gear",
        quantity: 1,
        weight: 25,
        description: "Peti kayu kokoh untuk menyimpan dokumen dan barang berharga.",
      },
      {
        name: "Map or Scroll Case",
        category: "gear",
        quantity: 2,
        weight: 1,
        description: "Tabung kulit tahan air untuk menyimpan peta atau gulungan mantra.",
      },
      {
        name: "Fine Clothes",
        category: "gear",
        quantity: 1,
        weight: 6,
        description: "Pakaian bangsawan elegan untuk audiensi istana dan diplomasi.",
      },
      {
        name: "Ink (1 ounce bottle)",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Botol tinta untuk menyusun surat resmi.",
      },
      {
        name: "Ink Pen",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Pena bulu tulis.",
      },
      {
        name: "Lamp",
        category: "gear",
        quantity: 1,
        weight: 1,
        description: "Lampu minyak: 15 ft cahaya terang + 30 ft remang selama 6 jam.",
      },
      {
        name: "Oil (flask)",
        category: "consumable",
        quantity: 2,
        weight: 1,
        description: "Minyak lampu untuk 6 jam nyala per botol.",
      },
      {
        name: "Paper (sheet)",
        category: "gear",
        quantity: 5,
        weight: 0,
        description: "5 lembar kertas halus.",
      },
      {
        name: "Perfume (vial)",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Botol kecil wewangian bangsawan.",
      },
      {
        name: "Sealing Wax",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Lilin segel untuk menutup amplop surat rahasia.",
      },
      {
        name: "Soap",
        category: "gear",
        quantity: 1,
        weight: 0,
        description: "Sabun mandi perjalanan.",
      },
    ],
  },
  {
    id: "entertainers-pack",
    label: "Entertainer's Pack",
    matchPatterns: [/entertainer'?s?\s+pack/i],
    items: [
      {
        name: "Backpack",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Tas ransel untuk membawa kostum dan perlengkapan pentas.",
      },
      {
        name: "Bedroll",
        category: "gear",
        quantity: 1,
        weight: 7,
        description: "Alas tidur gulung untuk perjalanan.",
      },
      {
        name: "Costume",
        category: "gear",
        quantity: 2,
        weight: 4,
        description: "Kostum panggung yang juga berguna untuk penyamaran.",
      },
      {
        name: "Candle",
        category: "gear",
        quantity: 5,
        weight: 0,
        description: "Lilin kecil untuk penerangan panggung atau kamar.",
      },
      {
        name: "Rations (1 day)",
        category: "consumable",
        quantity: 5,
        weight: 2,
        description: "Bekal makanan kering tahan lama.",
      },
      {
        name: "Waterskin",
        category: "gear",
        quantity: 1,
        weight: 5,
        description: "Kantung air kulit berisi 4 pint air minum.",
      },
      {
        name: "Disguise Kit",
        category: "tool",
        quantity: 1,
        weight: 3,
        description:
          "Alat rias, rambut palsu, dan pewarna untuk menyamar jadi orang lain.",
      },
    ],
  },
];

export function matchEquipmentPack(itemName: string): EquipmentPackSpec | null {
  const clean = itemName.trim();
  if (!clean) return null;
  return (
    EQUIPMENT_PACKS.find((pack) =>
      pack.matchPatterns.some((rx) => rx.test(clean)),
    ) ?? null
  );
}

export function isUnpackablePack(itemName: string): boolean {
  return matchEquipmentPack(itemName) !== null;
}
