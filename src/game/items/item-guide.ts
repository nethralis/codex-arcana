import type { ItemCategory, ItemRarity } from "@/types/database";
import { convertFeetTextToSquares } from "@/game/rules/grid-units";

export interface ItemGuideBi {
  id: string;
  en: string;
}

export interface ItemGuideEntry {
  purpose: ItemGuideBi;
  rule: ItemGuideBi;
}

export interface ItemGuideInput {
  name: string;
  category?: ItemCategory | string | null;
  rarity?: ItemRarity | string | null;
  weight?: number | null;
  description?: string | null;
  damageDice?: string | null;
  damageType?: string | null;
  weaponFinesse?: boolean | null;
  weaponRanged?: boolean | null;
  armorClassBase?: number | null;
  dexCap?: number | null;
  magicBonus?: number | null;
}

export interface ResolvedItemGuide {
  purpose: string;
  rule: string;
  categoryLabel: string;
  rarityLabel: string;
  weightLabel: string;
  extraNote?: string;
}

interface GuidePattern {
  keywords: string[];
  guide: ItemGuideEntry;
}

const ITEM_GUIDE_CATALOG: GuidePattern[] = [
  // ── WEAPONS ────────────────────────────────────────────────────────────────
  {
    keywords: ["dagger", "belati"],
    guide: {
      purpose: {
        id: "Senjata ringan serbaguna untuk serangan jarak dekat cepat, dual-wield (dua tangan), atau dilempar ke musuh.",
        en: "Versatile light blade ideal for quick melee strikes, two-weapon fighting, or throwing at nearby foes.",
      },
      rule: {
        id: "1d4 piercing · Finesse (STR/DEX), Light, Thrown (20/60 ft).",
        en: "1d4 piercing · Finesse (STR/DEX), Light, Thrown (20/60 ft).",
      },
    },
  },
  {
    keywords: ["shortsword", "pedang pendek"],
    guide: {
      purpose: {
        id: "Pedang cepat dan lincah — favorit Rogue, Monk, dan Ranger karena memakai DEX dan bisa dipakai berpasangan.",
        en: "Fast, nimble blade favored by Rogues and Rangers; uses DEX or STR and works with two-weapon fighting.",
      },
      rule: {
        id: "1d6 piercing · Finesse (STR/DEX), Light.",
        en: "1d6 piercing · Finesse (STR/DEX), Light.",
      },
    },
  },
  {
    keywords: ["longsword", "pedang panjang"],
    guide: {
      purpose: {
        id: "Pedang ksatria klasik yang bisa dipakai 1 tangan bersama perisai, atau 2 tangan untuk damage lebih besar.",
        en: "Classic knight's blade usable one-handed with a shield or two-handed for heavier damage.",
      },
      rule: {
        id: "1d8 slashing (1 tangan) / 1d10 (2 tangan · Versatile).",
        en: "1d8 slashing (1H) / 1d10 (2H · Versatile).",
      },
    },
  },
  {
    keywords: ["greatsword", "pedang besar"],
    guide: {
      purpose: {
        id: "Pedang raksasa dua tangan dengan damage tebasan tertinggi dan konsisten (2d6).",
        en: "Massive two-handed blade delivering high, reliable slashing damage (2d6).",
      },
      rule: {
        id: "2d6 slashing · Heavy, Two-Handed (pakai STR).",
        en: "2d6 slashing · Heavy, Two-Handed (STR).",
      },
    },
  },
  {
    keywords: ["rapier"],
    guide: {
      purpose: {
        id: "Pedang tusuk bangsawan berdamage tinggi bagi petarung bertumpu pada kelincahan (DEX).",
        en: "Precision dueling blade offering top single-handed damage for high-DEX characters.",
      },
      rule: {
        id: "1d8 piercing · Finesse (STR/DEX).",
        en: "1d8 piercing · Finesse (STR/DEX).",
      },
    },
  },
  {
    keywords: ["scimitar", "pedang lengkung"],
    guide: {
      purpose: {
        id: "Pedang melengkung ringan untuk serangan tebasan lincah berbasis DEX dan pertarungan dua senjata.",
        en: "Curved light blade for agile DEX slashing attacks and dual-wielding.",
      },
      rule: {
        id: "1d6 slashing · Finesse (STR/DEX), Light.",
        en: "1d6 slashing · Finesse (STR/DEX), Light.",
      },
    },
  },
  {
    keywords: ["greataxe", "kapak besar"],
    guide: {
      purpose: {
        id: "Kapak perang dua tangan favorit Barbarian — sangat mematikan saat Critical Hit (d12).",
        en: "Brutal two-handed Barbarian war axe that hits hard on Critical Hits (d12).",
      },
      rule: {
        id: "1d12 slashing · Heavy, Two-Handed (STR).",
        en: "1d12 slashing · Heavy, Two-Handed (STR).",
      },
    },
  },
  {
    keywords: ["battleaxe", "kapak perang"],
    guide: {
      purpose: {
        id: "Kapak tempur tangguh yang bisa dipakai bersama perisai atau diayun dengan dua tangan.",
        en: "Sturdy battle axe usable with a shield or swung two-handed for extra punch.",
      },
      rule: {
        id: "1d8 slashing (1 tangan) / 1d10 (2 tangan · Versatile).",
        en: "1d8 slashing (1H) / 1d10 (2H · Versatile).",
      },
    },
  },
  {
    keywords: ["handaxe", "kapak tangan"],
    guide: {
      purpose: {
        id: "Kapak kecil yang bisa dipakai menyerang jarak dekat, dual-wield, atau dilempar ke musuh.",
        en: "Compact axe usable in melee, off-hand dual-wielding, or thrown at medium range.",
      },
      rule: {
        id: "1d6 slashing · Light, Thrown (20/60 ft).",
        en: "1d6 slashing · Light, Thrown (20/60 ft).",
      },
    },
  },
  {
    keywords: ["warhammer", "palu perang"],
    guide: {
      purpose: {
        id: "Palu tempur penghancur tulang/zirah — sangat efektif melawan Skeleton (rentan bludgeoning).",
        en: "Armor-crushing hammer especially effective against Skeletons (vulnerable to bludgeoning).",
      },
      rule: {
        id: "1d8 bludgeoning (1 tangan) / 1d10 (2 tangan · Versatile).",
        en: "1d8 bludgeoning (1H) / 1d10 (2H · Versatile).",
      },
    },
  },
  {
    keywords: ["mace", "gada"],
    guide: {
      purpose: {
        id: "Senjata tumpul klasik Cleric untuk menghantam musuh berzirah atau undead.",
        en: "Classic Cleric bludgeoning weapon reliable against armored foes and undead.",
      },
      rule: {
        id: "1d6 bludgeoning · 1 tangan (STR).",
        en: "1d6 bludgeoning · One-handed (STR).",
      },
    },
  },
  {
    keywords: ["quarterstaff", "tongkat kayu", "staff"],
    guide: {
      purpose: {
        id: "Tongkat tempur sederhana untuk penyihir, Druid, dan Monk; bisa dipakai 1 atau 2 tangan.",
        en: "Simple fighting staff for casters and Monks; can also serve as an Arcane/Druidic focus.",
      },
      rule: {
        id: "1d6 bludgeoning (1 tangan) / 1d8 (2 tangan · Versatile).",
        en: "1d6 bludgeoning (1H) / 1d8 (2H · Versatile).",
      },
    },
  },
  {
    keywords: ["spear", "tombak", "javelin", "lembing"],
    guide: {
      purpose: {
        id: "Senjata tusuk fleksibel yang bisa dipakai jarak dekat maupun dilempar ke musuh yang jauh.",
        en: "Flexible thrusting weapon effective in melee or thrown to engage distant targets.",
      },
      rule: {
        id: "1d6 piercing · Thrown (20/60 ft atau 30/120 ft untuk Javelin).",
        en: "1d6 piercing · Thrown (20/60 ft, or 30/120 ft for Javelin).",
      },
    },
  },
  {
    keywords: ["longbow", "busur panjang"],
    guide: {
      purpose: {
        id: "Busur jarak jauh terbaik untuk menembak musuh dari posisi aman sebelum mereka mendekat.",
        en: "Premier long-range bow for picking off enemies from safety before they close in.",
      },
      rule: {
        id: "1d8 piercing · Jarak 150/600 ft, Heavy, Two-Handed (pakai DEX).",
        en: "1d8 piercing · Range 150/600 ft, Heavy, Two-Handed (DEX).",
      },
    },
  },
  {
    keywords: ["shortbow", "busur pendek"],
    guide: {
      purpose: {
        id: "Busur ringkas untuk serangan jarak jauh cepat — cocok untuk Rogue, Ranger, atau karakter ukuran Small.",
        en: "Compact bow for agile ranged attacks, ideal for Rogues and Small characters.",
      },
      rule: {
        id: "1d6 piercing · Jarak 80/320 ft, Two-Handed (pakai DEX).",
        en: "1d6 piercing · Range 80/320 ft, Two-Handed (DEX).",
      },
    },
  },
  {
    keywords: ["crossbow", "panah otomatis", "busur silang"],
    guide: {
      purpose: {
        id: "Senjata jarak jauh bertenaga besar yang mudah dipakai bahkan oleh kelas non-pemanah.",
        en: "Hard-hitting ranged weapon easy to aim even for non-archer classes.",
      },
      rule: {
        id: "1d8 piercing (Light) / 1d10 (Heavy) · Jarak 80/320 ft, Loading (pakai DEX).",
        en: "1d8 piercing (Light) / 1d10 (Heavy) · Range 80/320 ft, Loading (DEX).",
      },
    },
  },
  // ── ARMOR & SHIELDS ────────────────────────────────────────────────────────
  {
    keywords: ["studded leather"],
    guide: {
      purpose: {
        id: "Zirah ringan terbaik untuk karakter DEX tinggi — tidak mengganggu Stealth.",
        en: "Best light armor for high-DEX heroes; zero Stealth penalty.",
      },
      rule: {
        id: "AC 12 + seluruh DEX modifier · Light Armor.",
        en: "AC 12 + full DEX modifier · Light Armor.",
      },
    },
  },
  {
    keywords: ["leather armor", "zirah kulit"],
    guide: {
      purpose: {
        id: "Zirah ringan dasar yang fleksibel untuk mengendap-endap dan bergerak lincah.",
        en: "Basic light armor allowing full agility and quiet movement.",
      },
      rule: {
        id: "AC 11 + seluruh DEX modifier · Light Armor.",
        en: "AC 11 + full DEX modifier · Light Armor.",
      },
    },
  },
  {
    keywords: ["chain shirt", "scale mail", "breastplate", "half plate", "hide armor"],
    guide: {
      purpose: {
        id: "Zirah menengah seimbang untuk petarung garis depan atau Cleric/Ranger.",
        en: "Balanced medium armor for frontline fighters, Clerics, and Rangers.",
      },
      rule: {
        id: "Medium Armor: AC dasar + DEX modifier (maks. +2).",
        en: "Medium Armor: Base AC + DEX modifier (max +2).",
      },
    },
  },
  {
    keywords: ["chain mail", "splint", "plate armor", "ring mail"],
    guide: {
      purpose: {
        id: "Zirah berat berpertahanan tinggi untuk tank garis depan (Fighter/Paladin).",
        en: "High-defense heavy armor built for frontline tanks (Fighter/Paladin).",
      },
      rule: {
        id: "Heavy Armor: AC tetap tinggi (tidak tambah DEX); Disadvantage pada Stealth.",
        en: "Heavy Armor: High flat AC (no DEX bonus); imposes Stealth Disadvantage.",
      },
    },
  },
  {
    keywords: ["shield", "perisai"],
    guide: {
      purpose: {
        id: "Dipakai di satu tangan untuk menangkis serangan dan langsung menaikkan AC karakter.",
        en: "Carried in one hand to deflect incoming attacks and directly boost Armor Class.",
      },
      rule: {
        id: "+2 AC selama di-equip (butuh 1 tangan kosong).",
        en: "+2 AC while equipped (occupies one hand).",
      },
    },
  },
  // ── POTIONS & CONSUMABLES ──────────────────────────────────────────────────
  {
    keywords: ["potion of healing", "ramuan penyembuh", "healing potion"],
    guide: {
      purpose: {
        id: "Ramuan darurat penyelamat nyawa! Bisa diminum sendiri atau diberikan ke rekan yang tumbang (0 HP).",
        en: "Lifesaving emergency potion! Drink it yourself or feed it to an unconscious ally at 0 HP.",
      },
      rule: {
        id: "Pulihkan 2d4 + 2 HP (5e 2024: Bonus Action untuk minum sendiri / Action untuk rekan).",
        en: "Restores 2d4 + 2 HP (5e 2024: Bonus Action to drink / Action to administer).",
      },
    },
  },
  {
    keywords: ["antitoxin", "penawar racun"],
    guide: {
      purpose: {
        id: "Minum sebelum atau saat melawan monster beracun (laba-laba, ular, jebakan gas) agar kebal efek racun.",
        en: "Drink before or during fights with venomous monsters or poison traps to resist toxin.",
      },
      rule: {
        id: "Advantage pada Saving Throw melawan racun (Poison) selama 1 jam.",
        en: "Advantage on Saving Throws against Poison for 1 hour.",
      },
    },
  },
  {
    keywords: ["holy water", "air suci"],
    guide: {
      purpose: {
        id: "Cairan suci yang sangat efektif dilempar ke Undead (Skeleton, Zombie, Ghoul) atau Fiend.",
        en: "Blessed flask thrown at Undead or Fiends to sear them with radiant energy.",
      },
      rule: {
        id: "Lempar (20 ft): 2d6 radiant damage ke Undead/Fiend (atau DEX Save di 5e 2024).",
        en: "Thrown (20 ft): deals 2d6 radiant damage to Undead or Fiends.",
      },
    },
  },
  {
    keywords: ["silver", "minyak perak", "perak"],
    guide: {
      purpose: {
        id: "Dioleskan pada senjata agar bisa menembus kekebalan monster khusus (Werewolf, Wraith, makhluk bayangan).",
        en: "Coats a weapon so attacks bypass resistance on lycanthropes, wraiths, and shadow creatures.",
      },
      rule: {
        id: "Senjata dianggap Silvered selama 1 jam (atau 1 pertarungan).",
        en: "Treats weapon as Silvered for 1 hour (or 1 encounter).",
      },
    },
  },
  // ── EXPLORATION & SURVIVAL GEAR ────────────────────────────────────────────
  {
    keywords: ["torch", "obor"],
    guide: {
      purpose: {
        id: "Sumber cahaya utama saat menjelajah gua atau makam gelap (membantu karakter tanpa Darkvision melihat jelas dan menghindari Disadvantage Perception).",
        en: "Essential light source in dark dungeons so heroes without Darkvision can see clearly and avoid Perception Disadvantage.",
      },
      rule: {
        id: "Cahaya terang 20 ft + cahaya redup 20 ft selama 1 jam. Jika dipakai memukul: 1 fire damage.",
        en: "20 ft bright light + 20 ft dim light for 1 hour. Improvised strike: 1 fire damage.",
      },
    },
  },
  {
    keywords: ["lantern", "lentera"],
    guide: {
      purpose: {
        id: "Penerangan jauh lebih tahan lama daripada obor dan tidak mudah padam oleh angin/hujan.",
        en: "Longer-lasting dungeon light that won't blow out in wind or rain.",
      },
      rule: {
        id: "Terang 30 ft + redup 30 ft selama 6 jam per 1 botol minyak (Oil Flask).",
        en: "30 ft bright + 30 ft dim light for 6 hours per flask of oil.",
      },
    },
  },
  {
    keywords: ["oil", "minyak"],
    guide: {
      purpose: {
        id: "Bahan bakar lentera, atau bisa disiram ke lantai/musuh lalu disulut api untuk damage bakar tambahan.",
        en: "Fuels lanterns, or splash onto enemies/floors and ignite for bonus fire damage.",
      },
      rule: {
        id: "Disulut api: +5 fire damage (atau membakar area 5 ft selama 2 ronde).",
        en: "When ignited: +5 extra fire damage (or burns a 5-ft square for 2 rounds).",
      },
    },
  },
  {
    keywords: ["rations", "ransum", "bekal", "roti", "sup", "makanan", "stew", "ale", "mead"],
    guide: {
      purpose: {
        id: "Makanan harian selama perjalanan jauh agar party tidak terkena efek kelelahan (Exhaustion) karena lapar.",
        en: "Daily travel food needed during overland journeys and Long Rests to prevent Exhaustion.",
      },
      rule: {
        id: "1 paket mencukupi kebutuhan makan 1 karakter selama 1 hari perjalanan.",
        en: "1 ration sustains 1 character for 1 full day of adventuring.",
      },
    },
  },
  {
    keywords: ["waterskin", "kantung air"],
    guide: {
      purpose: {
        id: "Tempat air minum wajib saat perjalanan di hutan, gurun, atau dungeon bawah tanah.",
        en: "Essential drinking water container for wilderness travel and dungeon delves.",
      },
      rule: {
        id: "Menampung 4 pint air (cukup untuk kebutuhan minum 1 hari penuh).",
        en: "Holds 4 pints of liquid (a full day's water supply).",
      },
    },
  },
  {
    keywords: ["rope", "tali"],
    guide: {
      purpose: {
        id: "Alat serbaguna paling berguna di D&D: memanjat tebing, turun ke lubang makam, mengikat tawanan, atau menarik rekan dari jebakan.",
        en: "The most versatile tool in D&D: climb cliffs, descend pits, tie prisoners, or pull allies from traps.",
      },
      rule: {
        id: "Panjang 50 ft · 2 HP · Butuh DC 17 Strength check untuk memutus paksa.",
        en: "50 ft long · 2 HP · DC 17 Strength check to burst.",
      },
    },
  },
  {
    keywords: ["bedroll", "alas tidur", "selimut", "tent", "tenda"],
    guide: {
      purpose: {
        id: "Perlengkapan berkemah agar karakter dapat beristirahat nyaman saat Long Rest di alam liar atau ruang aman.",
        en: "Camping gear enabling comfortable Long Rests in the wilderness or safe rooms.",
      },
      rule: {
        id: "Mendukung Long Rest di luar penginapan tanpa penalti cuaca ringan.",
        en: "Supports outdoor Long Rests without mild weather penalties.",
      },
    },
  },
  {
    keywords: ["tinderbox", "pemantik api"],
    guide: {
      purpose: {
        id: "Menyalakan obor, lentera, api unggun saat berkemah, atau membakar minyak/jaring laba-laba.",
        en: "Ignites torches, lanterns, campfires, spilled oil, or spiderwebs.",
      },
      rule: {
        id: "1 Action untuk menyalakan obor/lentera; 1 menit untuk membuat api unggun.",
        en: "1 Action to light a torch/lantern; 1 minute to kindle a campfire.",
      },
    },
  },
  {
    keywords: ["crowbar", "linggis"],
    guide: {
      purpose: {
        id: "Membuka paksa peti terkunci, pintu kayu macet, atau mencungkil batu penutup makam.",
        en: "Pry open jammed doors, locked chests, or heavy stone crypt lids.",
      },
      rule: {
        id: "Memberikan Advantage pada Strength check saat mencongkel/membuka paksa.",
        en: "Grants Advantage on Strength checks where leverage can be applied.",
      },
    },
  },
  {
    keywords: ["grappling hook", "jangkar kait"],
    guide: {
      purpose: {
        id: "Diikatkan ke ujung tali 50 ft lalu dilempar untuk mengait tembok benteng, jembatan rusak, atau dahan tinggi.",
        en: "Tie to a 50-ft rope and toss to anchor onto castle walls, ledges, or broken bridges.",
      },
      rule: {
        id: "Kombinasikan dengan Rope (50 ft) untuk membuat jalur panjat bagi seluruh party.",
        en: "Pair with a 50-ft rope to create a climbing line for the whole party.",
      },
    },
  },
  {
    keywords: ["thieves' tools", "thieves tools", "alat pencuri", "lockpick"],
    guide: {
      purpose: {
        id: "Membobol gembok pintu/peti harta dan menjinakkan jebakan mekanis secara diam-diam tanpa merusak.",
        en: "Pick locks on doors/chests and disarm mechanical traps quietly.",
      },
      rule: {
        id: "DEX Check (+ Proficiency Bonus jika mahir Thieves' Tools) melawan DC gembok/jebakan.",
        en: "DEX Check (+ Proficiency Bonus if proficient) against lock or trap DC.",
      },
    },
  },
  {
    keywords: ["healer's kit", "healers kit", "kotak p3k", "perban"],
    guide: {
      purpose: {
        id: "Menstabilkan rekan yang sedang sekarat (0 HP) secara otomatis tanpa perlu lempar dadu Medicine!",
        en: "Automatically stabilizes a dying ally at 0 HP without needing a Medicine roll!",
      },
      rule: {
        id: "10 kali pakai · 1 Action untuk menstabilkan karakter 0 HP (menghentikan Death Saves).",
        en: "10 uses · 1 Action to stabilize a 0 HP creature (stops Death Saves).",
      },
    },
  },
  {
    keywords: ["piton", "pasak"],
    guide: {
      purpose: {
        id: "Pasak besi untuk mengganjal pintu agar tidak tertutup/dibuka musuh, atau sebagai pijakan panjat tebing.",
        en: "Iron spikes to wedge doors shut/open or create handholds while climbing.",
      },
      rule: {
        id: "Sangat berguna untuk mengunci pintu dungeon sementara saat party melakukan Short Rest.",
        en: "Great for jamming a dungeon door shut while the party takes a Short Rest.",
      },
    },
  },
  {
    keywords: ["caltrop", "ranjau duri"],
    guide: {
      purpose: {
        id: "Disebar di lantai koridor untuk memperlambat dan melukai musuh yang mengejar party.",
        en: "Scatter across a corridor to wound and halt pursuing enemies.",
      },
      rule: {
        id: "Menutup area 5×5 ft · DEX Save DC 15 atau 1 piercing damage & kecepatan jadi 0.",
        en: "Covers a 5×5 ft square · DC 15 DEX Save or take 1 piercing damage & speed becomes 0.",
      },
    },
  },
  {
    keywords: ["chalk", "kapur"],
    guide: {
      purpose: {
        id: "Menandai lorong dungeon atau persimpangan agar party tidak tersesat saat kembali.",
        en: "Mark dungeon walls and junctions so the party never gets lost in labyrinths.",
      },
      rule: {
        id: "Gratis tanpa roll — sangat membantu pemetaan labirin bawah tanah.",
        en: "No roll required — essential for navigating underground mazes.",
      },
    },
  },
  {
    keywords: ["backpack", "ransel"],
    guide: {
      purpose: {
        id: "Tas utama untuk membawa perlengkapan, ransum, dan harta karun selama berpetualang.",
        en: "Main pack for carrying gear, rations, and loot on the road.",
      },
      rule: {
        id: "Menampung hingga 30 lb (1 kaki kubik) barang; bisa dilepas cepat saat bertarung.",
        en: "Holds up to 30 lb (1 cubic foot) of gear.",
      },
    },
  },
  {
    keywords: ["spellbook", "kitab mantra"],
    guide: {
      purpose: {
        id: "Buku catatan mantra milik Wizard — wajib untuk menyiapkan (Prepare) mantra setelah Long Rest dan menyalin mantra baru.",
        en: "A Wizard's core tome used to prepare spells after a Long Rest and transcribe new spells.",
      },
      rule: {
        id: "Berisi 100 halaman; jaga baik-baik agar tidak hilang atau basah!",
        en: "100 parchment pages; keep safe from loss or damage!",
      },
    },
  },
  {
    keywords: ["arcane focus", "holy symbol", "druidic focus", "component pouch"],
    guide: {
      purpose: {
        id: "Alat penyalur sihir yang menggantikan bahan material mantra gratis (yang tidak punya harga emas).",
        en: "Channeling tool that replaces free material components when casting spells.",
      },
      rule: {
        id: "Cukup dipegang/dipakai saat merapal mantra berkomponen M (tanpa biaya GP).",
        en: "Hold or wear while casting spells with non-costly Material (M) components.",
      },
    },
  },
  {
    keywords: ["arrow", "anak panah", "bolt", "baut panah"],
    guide: {
      purpose: {
        id: "Amunisi utama untuk serangan jarak jauh menggunakan Busur (Shortbow/Longbow) atau Crossbow.",
        en: "Primary ammunition fired from Bows (Shortbow/Longbow) or Crossbows during ranged attacks.",
      },
      rule: {
        id: "Setiap tembakan memakai 1 amunisi; setelah pertarungan berakhir kamu dapat memungut kembali setengahnya.",
        en: "Each shot consumes 1 piece; after combat you can recover half of your expended ammunition.",
      },
    },
  },
  {
    keywords: ["lute", "alat musik", "instrument", "kecapi", "seruling", "harp"],
    guide: {
      purpose: {
        id: "Alat musik untuk aksi Performance di kedai/kota sekaligus berfungsi sebagai Spellcasting Focus bagi Bard.",
        en: "Musical instrument for Performance checks and serves as a Bard's Spellcasting Focus.",
      },
      rule: {
        id: "Menggantikan komponen Material gratis mantra Bard; tambah Proficiency jika mahir alat musik ini.",
        en: "Replaces free Material components for Bard spells; add Proficiency Bonus if proficient.",
      },
    },
  },
  {
    keywords: ["herbalism", "kit herbal", "alkimia"],
    guide: {
      purpose: {
        id: "Digunakan untuk mengenali tanaman obat/racun di alam liar serta meracik Potion of Healing & Antitoxin saat istirahat.",
        en: "Identify medicinal or toxic plants in the wild and brew Potions of Healing or Antitoxin during downtime.",
      },
      rule: {
        id: "Wajib dikuasai untuk membuat Potion of Healing secara mandiri.",
        en: "Proficiency enables crafting Potions of Healing and Antitoxin.",
      },
    },
  },
  {
    keywords: ["cloak of protection", "jubah pelindung"],
    guide: {
      purpose: {
        id: "Jubah sihir pelindung yang meningkatkan pertahanan (AC) dan seluruh Saving Throw pemakainya.",
        en: "Enchanted cloak that bolsters both Armor Class and all Saving Throws while worn.",
      },
      rule: {
        id: "+1 AC dan +1 ke semua Saving Throw saat di-equip (butuh Attunement).",
        en: "+1 to AC and all Saving Throws while equipped (requires Attunement).",
      },
    },
  },
  {
    keywords: ["bag of holding", "tas dimensi"],
    guide: {
      purpose: {
        id: "Tas sihir berruang dimensi luas untuk menyimpan ratusan pound harta karun & perlengkapan tanpa membebani karakter.",
        en: "Extradimensional satchel storing hundreds of pounds of loot and gear without slowing you down.",
      },
      rule: {
        id: "Muat hingga 500 lb (64 kaki kubik) sementara berat luarnya selalu tetap 5 lb.",
        en: "Holds up to 500 lb (64 cubic feet) while always weighing a flat 5 lb.",
      },
    },
  },
  {
    keywords: ["kunci", "key"],
    guide: {
      purpose: {
        id: "Kunci cerita atau hadiah NPC untuk membuka pintu terkunci, gudang, peti rahasia, atau gerbang makam tanpa perlu membobol gembok.",
        en: "Story or NPC-gifted key that unlocks specific doors, vaults, chests, or crypt gates without lockpicking.",
      },
      rule: {
        id: "Item kunci petualangan — simpan baik-baik dan sebutkan ke DM saat menemukan gembok yang cocok.",
        en: "Key adventure item — mention it to the DM whenever you encounter a matching lock.",
      },
    },
  },
  {
    keywords: ["lencana", "badge", "emblem", "medali", "signet"],
    guide: {
      purpose: {
        id: "Tanda pengenal resmi atau bukti kepercayaan dari NPC/faksi untuk masuk area terbatas atau membuka dialog khusus.",
        en: "Official insignia or token of trust from an NPC/faction granting passage or social leverage.",
      },
      rule: {
        id: "Tunjukkan kepada penjaga atau NPC terkait untuk mempermudah cek Persuasion / akses wilayah.",
        en: "Present to guards or faction contacts to aid Persuasion checks or gain access.",
      },
    },
  },
  {
    keywords: ["surat", "letter", "gulungan", "scroll", "jurnal", "journal", "peta", "map"],
    guide: {
      purpose: {
        id: "Dokumen petunjuk, pesan rahasia, atau peta lokasi penting yang memandu langkah party di petualangan.",
        en: "Clue document, secret dispatch, or map guiding the party's next move in the adventure.",
      },
      rule: {
        id: "Periksa catatan atau tanyakan ke DM bila ada simbol, kode, atau lokasi tersembunyi di dalamnya.",
        en: "Inspect carefully or ask the DM about hidden clues, ciphers, or landmarks.",
      },
    },
  },
  {
    keywords: ["pack", "paket petualang"],
    guide: {
      purpose: {
        id: "Paket perlengkapan pemula berisi ransel, obor, ransum, tali 50 ft, pemantik api, dan kantung air siap pakai.",
        en: "All-in-one starter bundle containing a backpack, torches, rations, 50-ft rope, tinderbox, and waterskin.",
      },
      rule: {
        id: "Mencakup kebutuhan dasar eksplorasi dungeon & perjalanan jauh.",
        en: "Covers core dungeon exploration and overland survival essentials.",
      },
    },
  },
];

const CATEGORY_LABELS: Record<string, ItemGuideBi> = {
  weapon: { id: "Senjata", en: "Weapon" },
  armor: { id: "Zirah", en: "Armor" },
  shield: { id: "Perisai", en: "Shield" },
  gear: { id: "Perlengkapan", en: "Adventuring Gear" },
  tool: { id: "Alat Keahlian", en: "Tool" },
  consumable: { id: "Konsumsi / Ramuan", en: "Consumable" },
  magic: { id: "Item Sihir", en: "Magic Item" },
  treasure: { id: "Harta / Artefak", en: "Treasure" },
  custom: { id: "Item Kustom", en: "Custom Item" },
};

const RARITY_LABELS: Record<string, ItemGuideBi> = {
  common: { id: "Umum", en: "Common" },
  uncommon: { id: "Uncommon", en: "Uncommon" },
  rare: { id: "Rare", en: "Rare" },
  very_rare: { id: "Very Rare", en: "Very Rare" },
  legendary: { id: "Legendary", en: "Legendary" },
  artifact: { id: "Artifact", en: "Artifact" },
};

function buildDynamicRuleFromStats(
  item: ItemGuideInput,
  locale: "id" | "en",
): string | null {
  const parts: string[] = [];

  if (item.damageDice) {
    const bonus =
      item.magicBonus && item.magicBonus !== 0
        ? item.magicBonus > 0
          ? `+${item.magicBonus}`
          : `${item.magicBonus}`
        : "";
    const dmgType = item.damageType ? ` ${item.damageType}` : "";
    parts.push(`${item.damageDice}${bonus}${dmgType}`);
    const props: string[] = [];
    if (item.weaponFinesse) {
      props.push(locale === "en" ? "Finesse (STR/DEX)" : "Finesse (STR/DEX)");
    }
    if (item.weaponRanged) {
      props.push(locale === "en" ? "Ranged (DEX)" : "Jarak Jauh (DEX)");
    }
    if (props.length > 0) parts.push(props.join(", "));
  } else if (item.category === "shield") {
    const bonus = (item.armorClassBase ?? 2) + (item.magicBonus ?? 0);
    parts.push(
      locale === "en"
        ? `+${bonus} AC while equipped`
        : `+${bonus} AC saat dipakai`,
    );
  } else if (item.armorClassBase) {
    const base = item.armorClassBase + (item.magicBonus ?? 0);
    const dexPart =
      item.dexCap === 0
        ? locale === "en"
          ? "no DEX"
          : "tanpa DEX"
        : item.dexCap === null || item.dexCap === undefined
          ? "+ DEX"
          : locale === "en"
            ? `+ DEX (max +${item.dexCap})`
            : `+ DEX (maks. +${item.dexCap})`;
    parts.push(`AC ${base} (${dexPart})`);
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Resolves a concise, beginner-friendly D&D 5e explanation & quick rule
 * for any Inventory or Shop item (bilingual ID/EN).
 */
export function resolveItemGuide(
  item: ItemGuideInput,
  locale: "id" | "en" = "id",
): ResolvedItemGuide {
  const normalized = item.name.trim().toLowerCase();
  const matched = ITEM_GUIDE_CATALOG.find((entry) =>
    entry.keywords.some((kw) => normalized.includes(kw)),
  );

  const catKey = (item.category ?? "gear").toLowerCase();
  const rarKey = (item.rarity ?? "common").toLowerCase();
  const categoryLabel =
    CATEGORY_LABELS[catKey]?.[locale] ??
    CATEGORY_LABELS.gear[locale];
  const rarityLabel =
    RARITY_LABELS[rarKey]?.[locale] ??
    RARITY_LABELS.common[locale];
  const weightVal = typeof item.weight === "number" ? item.weight : 0;
  const weightLabel =
    weightVal > 0
      ? `${weightVal} lb`
      : locale === "en"
        ? "Light / Negligible"
        : "Sangat ringan (<1 lb)";

  const dynamicRule = buildDynamicRuleFromStats(item, locale);
  const cleanDesc = item.description?.trim() ?? "";

  if (matched) {
    const purpose = convertFeetTextToSquares(
      matched.guide.purpose[locale],
      locale,
    );
    const rule = convertFeetTextToSquares(
      dynamicRule ?? matched.guide.rule[locale],
      locale,
    );
    const convertedCleanDesc = convertFeetTextToSquares(cleanDesc, locale);
    return {
      purpose,
      rule,
      categoryLabel,
      rarityLabel,
      weightLabel,
      extraNote:
        convertedCleanDesc.length > 0 &&
        convertedCleanDesc.toLowerCase() !== purpose.toLowerCase()
          ? convertedCleanDesc
          : undefined,
    };
  }

  // Helpful category-aware fallback for homebrew / custom / story items
  const fallbackPurposeByCat: Record<string, ItemGuideBi> = {
    weapon: {
      id: "Dipakai menyerang musuh saat pertarungan. Equip item ini agar otomatis muncul di daftar serangan & Combat.",
      en: "Used to attack enemies in combat. Equip it so its attack roll & damage auto-calculate on your sheet.",
    },
    armor: {
      id: "Melindungi karakter dengan menaikkan Armor Class (AC) saat di-equip.",
      en: "Protects your character by raising Armor Class (AC) while equipped.",
    },
    shield: {
      id: "Dipegang di satu tangan untuk menambah +2 AC terhadap serangan musuh.",
      en: "Held in one hand to grant +2 AC against incoming attacks.",
    },
    consumable: {
      id: "Item sekali pakai (ramuan, makanan, atau cairan khusus) yang memberikan efek cepat saat digunakan.",
      en: "Single-use item (potion, food, or special vial) providing an immediate effect when used.",
    },
    tool: {
      id: "Alat keahlian khusus untuk aksi di luar pertarungan (membobol gembok, meracik ramuan, atau memperbaiki barang).",
      en: "Specialized toolkit for out-of-combat tasks like picking locks, crafting, or repairs.",
    },
    magic: {
      id: "Benda berkekuatan magis dengan efek spesial — tanyakan ke DM jika butuh Attunement saat Short Rest.",
      en: "Magical item with special properties — check with your DM if it requires Attunement on a Short Rest.",
    },
    treasure: {
      id: "Barang berharga, petunjuk cerita, atau artefak yang bisa dijual di kota atau dipakai membuka rahasia petualangan.",
      en: "Valuable treasure, story clue, or artifact that can be sold in town or used to unlock story secrets.",
    },
    gear: {
      id: "Perlengkapan petualang untuk membantu eksplorasi, pemecahan teka-teki, dan bertahan hidup selama perjalanan.",
      en: "Adventuring gear used for exploration, creative problem-solving, and survival on the road.",
    },
  };

  const fallbackPurpose = convertFeetTextToSquares(
    cleanDesc.length > 0
      ? cleanDesc
      : (fallbackPurposeByCat[catKey] ?? fallbackPurposeByCat.gear)[locale],
    locale,
  );

  const fallbackRule = convertFeetTextToSquares(
    dynamicRule ??
      (locale === "en"
        ? `${categoryLabel} · Weight ${weightLabel}`
        : `${categoryLabel} · Berat ${weightLabel}`),
    locale,
  );

  return {
    purpose: fallbackPurpose,
    rule: fallbackRule,
    categoryLabel,
    rarityLabel,
    weightLabel,
  };
}
