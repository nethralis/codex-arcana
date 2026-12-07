export interface GlossaryBi {
  id: string;
  en: string;
}

export interface GlossaryEntry {
  key: string;
  title: GlossaryBi;
  summary: GlossaryBi;
  rule?: GlossaryBi;
}

export const DND_GLOSSARY: Record<string, GlossaryEntry> = {
  // ── 6 ABILITY SCORES ───────────────────────────────────────────────────────
  str: {
    key: "str",
    title: { id: "STR (Strength / Kekuatan)", en: "STR (Strength)" },
    summary: {
      id: "Kekuatan otot fisik karaktermu. Dipakai untuk serangan senjata jarak dekat berat (Pedang, Kapak), mendorong/mengangkat beban, dan skill Athletics.",
      en: "Physical brawn and athletic power. Used for melee weapon attacks, lifting/pushing, and Athletics checks.",
    },
  },
  dex: {
    key: "dex",
    title: { id: "DEX (Dexterity / Ketangkasan)", en: "DEX (Dexterity)" },
    summary: {
      id: "Kelincahan, refleks, dan keseimbangan. Menentukan AC (zirah ringan/sedang), urutan Inisiatif, serangan busur & senjata Finesse, serta Stealth/Acrobatics.",
      en: "Agility, reflexes, and balance. Governs AC, Initiative order, bows & Finesse weapons, and Stealth/Acrobatics.",
    },
  },
  con: {
    key: "con",
    title: { id: "CON (Constitution / Daya Tahan)", en: "CON (Constitution)" },
    summary: {
      id: "Kesehatan fisik dan stamina tubuh. Menambah jumlah HP maksimum setiap naik level serta menjaga Konsentrasi spell saat terkena serangan.",
      en: "Health, stamina, and vital force. Increases max HP every level and protects spell Concentration when taking damage.",
    },
  },
  int: {
    key: "int",
    title: { id: "INT (Intelligence / Kecerdasan)", en: "INT (Intelligence)" },
    summary: {
      id: "Daya ingat, logika, dan pengetahuan akademis. Menjadi atribut sihir utama Wizard serta skill Investigation, Arcana, History, Nature, dan Religion.",
      en: "Mental acuity, recall, and reasoning. Primary spellcasting stat for Wizards and fuels Investigation, Arcana, and History.",
    },
  },
  wis: {
    key: "wis",
    title: { id: "WIS (Wisdom / Kebijaksanaan)", en: "WIS (Wisdom)" },
    summary: {
      id: "Kepekaan panca indra, intuisi, dan keteguhan batin. Atribut sihir Cleric/Druid/Ranger serta skill Perception, Insight, Survival, dan Animal Handling.",
      en: "Awareness, intuition, and attunement. Primary spell stat for Clerics/Druids/Rangers and powers Perception, Insight, and Survival.",
    },
  },
  cha: {
    key: "cha",
    title: { id: "CHA (Charisma / Karisma)", en: "CHA (Charisma)" },
    summary: {
      id: "Pesona, kepercayaan diri, dan wibawa sosial. Atribut sihir Bard/Paladin/Sorcerer/Warlock serta skill Persuasion, Deception, Intimidation, dan Performance.",
      en: "Force of personality and charm. Primary spell stat for Bards/Paladins/Sorcerers/Warlocks and drives social skills.",
    },
  },

  // ── CORE STATS & MECHANICS ─────────────────────────────────────────────────
  ac: {
    key: "ac",
    title: { id: "AC (Armor Class)", en: "AC (Armor Class)" },
    summary: {
      id: "Angka pertahanan karaktermu. Serangan musuh harus menyamai atau melampaui angka AC ini agar mengenaimu.",
      en: "Your character's defense rating. Enemy attack rolls must meet or beat this number to hit you.",
    },
    rule: {
      id: "Zirah + DEX (sesuai batas zirah) + Perisai (+2) + bonus sihir.",
      en: "Armor + DEX (up to armor cap) + Shield (+2) + magic bonuses.",
    },
  },
  hp: {
    key: "hp",
    title: { id: "HP (Hit Points)", en: "HP (Hit Points)" },
    summary: {
      id: "Nyawa atau ketahanan fisik karaktermu. Jika mencapai 0 HP, kamu tumbang dan mulai melakukan Death Saving Throws.",
      en: "Your character's health and vitality. Reaching 0 HP knocks you unconscious and starts Death Saving Throws.",
    },
  },
  temp_hp: {
    key: "temp_hp",
    title: { id: "Temp HP (Temporary HP)", en: "Temporary HP" },
    summary: {
      id: "Perisai HP sementara yang menyerap damage terlebih dahulu sebelum HP asli berkurang. Tidak dapat dipulihkan dengan healing.",
      en: "Buffer Hit Points absorbed before real HP take damage. Cannot be restored by healing.",
    },
  },
  initiative: {
    key: "initiative",
    title: { id: "Inisiatif (DEX)", en: "Initiative (DEX)" },
    summary: {
      id: "Lemparan 1d20 + modifier DEX di awal pertarungan untuk menentukan urutan siapa yang bergerak lebih dulu.",
      en: "A 1d20 + DEX modifier roll at the start of combat determining turn order.",
    },
  },
  speed: {
    key: "speed",
    title: { id: "Kecepatan / Movement", en: "Speed / Movement" },
    summary: {
      id: "Jarak maksimal karaktermu berjalan dalam 1 giliran tempur. 1 sq (1 kotak) = 10 ft (mis. 30 ft = 3 sq, 35 ft = 4 sq).",
      en: "Maximum distance you can move on your turn in combat. 1 sq (1 square) = 10 ft (e.g. 30 ft = 3 sq, 35 ft = 4 sq).",
    },
  },
  movement: {
    key: "movement",
    title: { id: "Movement (Gerak Giliran)", en: "Movement" },
    summary: {
      id: "Jarak langkah yang bisa ditempuh karaktermu dalam 1 giliran. Di Battle Map, ketuk petak biru di sekeliling tokenmu (1 langkah = 1 sq, lurus atau diagonal).",
      en: "Distance your character can walk on their turn. On the Battle Map, tap a highlighted blue square around your token (1 step = 1 sq, straight or diagonal).",
    },
    rule: {
      id: "Tidak menghabiskan Action. Gunakan Dash jika butuh jarak gerak 2× lipat pada giliran ini.",
      en: "Does not cost your Action. Use Dash to double your movement distance for this turn.",
    },
  },
  opportunity_attack: {
    key: "opportunity_attack",
    title: { id: "Opportunity Attack (Serangan Kesempatan)", en: "Opportunity Attack" },
    summary: {
      id: "Serangan melee gratis memakai Reaction saat musuh/pemain yang menempel (jarak 1 sq) bergerak menjauh keluar dari jangkauan tanpa memakai Disengage.",
      en: "A free melee attack using your Reaction when an adjacent creature (1 sq away) moves out of your reach without using Disengage.",
    },
    rule: {
      id: "Pakai 🌀 Disengage dulu jika ingin mundur aman dari musuh di jarak 1 sq.",
      en: "Use Disengage first to retreat safely from an adjacent enemy.",
    },
  },
  shield: {
    key: "shield",
    title: { id: "Shield (Perisai Fisik & Spell Shield)", en: "Shield (Armor & Reaction Spell)" },
    summary: {
      id: "Perisai fisik yang dipasang di tas otomatis menambah +2 AC. Sedangkan spell Shield dirapal sebagai 🟣 Reaction untuk menambah +5 AC hingga awal giliranmu berikutnya!",
      en: "An equipped physical Shield grants +2 AC. The Shield spell is cast as a Reaction to grant +5 AC until the start of your next turn!",
    },
  },
  d4: {
    key: "d4",
    title: { id: "Dadu d4 (4 Sisi)", en: "d4 (4-Sided Die)" },
    summary: {
      id: "Dadu piramida bernilai 1–4. Sering dipakai untuk senjata ringan (Dagger), Healing Word, Potion of Healing (2d4+2), dan spell Bless.",
      en: "4-sided pyramid die (1–4). Used for light weapons (Dagger), Healing Word, Potion of Healing (2d4+2), and Bless.",
    },
  },
  d6: {
    key: "d6",
    title: { id: "Dadu d6 (6 Sisi)", en: "d6 (6-Sided Die)" },
    summary: {
      id: "Dadu kubus klasik bernilai 1–6. Dipakai untuk Shortsword, Shortbow, Sneak Attack Rogue, Fireball (8d6), dan Hit Die Wizard/Sorcerer.",
      en: "Classic 6-sided die (1–6). Used for Shortsword, Shortbow, Rogue Sneak Attack, Fireball (8d6), and Wizard/Sorcerer Hit Die.",
    },
  },
  d8: {
    key: "d8",
    title: { id: "Dadu d8 (8 Sisi)", en: "d8 (8-Sided Die)" },
    summary: {
      id: "Dadu oktahedron bernilai 1–8. Dipakai untuk Longsword, Rapier, Longbow, Cure Wounds, Divine Smite (2d8), dan Hit Die Rogue/Cleric/Bard/Monk.",
      en: "8-sided die (1–8). Used for Longsword, Rapier, Longbow, Cure Wounds, Divine Smite (2d8), and Rogue/Cleric/Bard/Monk Hit Die.",
    },
  },
  d10: {
    key: "d10",
    title: { id: "Dadu d10 (10 Sisi)", en: "d10 (10-Sided Die)" },
    summary: {
      id: "Dadu 10 sisi bernilai 1–10. Dipakai untuk Heavy Crossbow, Fire Bolt, Eldritch Blast, Second Wind (1d10+Lv), dan Hit Die Fighter/Paladin/Ranger.",
      en: "10-sided die (1–10). Used for Heavy Crossbow, Fire Bolt, Eldritch Blast, Second Wind (1d10+Lv), and Fighter/Paladin/Ranger Hit Die.",
    },
  },
  d12: {
    key: "d12",
    title: { id: "Dadu d12 (12 Sisi)", en: "d12 (12-Sided Die)" },
    summary: {
      id: "Dadu 12 sisi bernilai 1–12. Dipakai untuk senjata berat Greataxe, spell Toll the Dead, dan Hit Die terbesar milik Barbarian.",
      en: "12-sided die (1–12). Used for Greataxe, Toll the Dead, and the Barbarian's largest Hit Die.",
    },
  },
  d20: {
    key: "d20",
    title: { id: "Dadu d20 (20 Sisi — Dadu Utama D&D)", en: "d20 (20-Sided Core Die)" },
    summary: {
      id: "Dadu inti D&D bernilai 1–20 untuk menentukan keberhasilan Attack Roll, Skill Check, Saving Throw, dan Initiative. Nat 20 = Critical Hit, Nat 1 = Critical Fail!",
      en: "The core D&D die (1–20) rolled for Attack Rolls, Skill Checks, Saving Throws, and Initiative. Nat 20 = Critical Hit, Nat 1 = Critical Fail!",
    },
  },
  sq: {
    key: "sq",
    title: {
      id: "sq (Kotak / Square di Battle Map)",
      en: "sq (Battle Map Square)",
    },
    summary: {
      id: "1 sq (1 kotak) = 10 ft (mis. 30 ft = 3 sq, 35 ft = 4 sq, Dash = 6 sq).",
      en: "1 sq (1 square) = 10 ft (e.g. 30 ft = 3 sq, 35 ft = 4 sq, Dash = 6 sq).",
    },
  },
  fase_formasi: {
    key: "fase_formasi",
    title: {
      id: "Fase Formasi (Marching Order)",
      en: "Formation Phase (Marching Order)",
    },
    summary: {
      id: "Digunakan saat kondisi non-ambush atau sebelum masuk ruangan/dungeon agar party dapat mengatur posisi awal (Marching Order) dan persiapan sebelum Roll Initiative.",
      en: "Used in non-ambush situations or before entering a room/dungeon so the party can arrange starting positions (Marching Order) and prepare before rolling Initiative.",
    },
    rule: {
      id: "Selama Fase Formasi terbuka, pemain bebas menggeser tokennya sendiri di Battle Map tanpa batas gerak dan tanpa menunggu giliran.",
      en: "While Formation Phase is open, players can freely drag their own tokens on the Battle Map without movement limits or turn order.",
    },
  },
  formation_phase: {
    key: "formation_phase",
    title: {
      id: "Fase Formasi (Marching Order)",
      en: "Formation Phase (Marching Order)",
    },
    summary: {
      id: "Digunakan saat kondisi non-ambush atau sebelum masuk ruangan/dungeon agar party dapat mengatur posisi awal (Marching Order) dan persiapan sebelum Roll Initiative.",
      en: "Used in non-ambush situations or before entering a room/dungeon so the party can arrange starting positions (Marching Order) and prepare before rolling Initiative.",
    },
    rule: {
      id: "Selama Fase Formasi terbuka, pemain bebas menggeser tokennya sendiri di Battle Map tanpa batas gerak dan tanpa menunggu giliran.",
      en: "While Formation Phase is open, players can freely drag their own tokens on the Battle Map without movement limits or turn order.",
    },
  },
  proficiency: {
    key: "proficiency",
    title: { id: "PB (Proficiency Bonus)", en: "Proficiency Bonus (PB)" },
    summary: {
      id: "Bonus keahlian otomatis berdasarkan level (+2 di Lv 1–4, +3 di Lv 5–8) yang ditambahkan ke serangan, skill, saving throw, dan spell yang kamu kuasai.",
      en: "Level-based mastery bonus (+2 at Lv 1–4, +3 at Lv 5–8) added to proficient attacks, skills, saves, and spells.",
    },
  },
  hit_dice: {
    key: "hit_dice",
    title: { id: "Hit Dice", en: "Hit Dice" },
    summary: {
      id: "Dadu cadangan tenaga yang bisa dipakai saat Short Rest untuk memulihkan HP (hasil dadu + CON mod). Pulih kembali saat Long Rest.",
      en: "Stamina dice spent during a Short Rest to recover HP (die roll + CON mod). Restored on a Long Rest.",
    },
  },
  death_saves: {
    key: "death_saves",
    title: { id: "Death Saving Throws", en: "Death Saving Throws" },
    summary: {
      id: "Di 0 HP karakter belum langsung mati! Lempar 1d20 setiap giliran: 10–20 = Sukses (3× Sukses = Stabil); 1–9 = Gagal (3× Gagal = Mati).",
      en: "At 0 HP you aren't dead yet! Roll 1d20 each turn: 10–20 = Success (3 = Stabilized); 1–9 = Failure (3 = Dead).",
    },
    rule: {
      id: "Natural 20 = langsung bangun dengan 1 HP! Natural 1 = dihitung 2× Gagal.",
      en: "Natural 20 = instantly wake up with 1 HP! Natural 1 = counts as 2 Failures.",
    },
  },
  saving_throw: {
    key: "saving_throw",
    title: { id: "Saving Throws", en: "Saving Throws" },
    summary: {
      id: "Lemparan refleks atau ketahanan tubuh/mental untuk menahan efek jebakan, racun, atau spell musuh (1d20 + mod atribut + PB jika mahir).",
      en: "A defensive roll to resist traps, poisons, or enemy spells (1d20 + ability mod + PB if proficient).",
    },
  },
  passive_perception: {
    key: "passive_perception",
    title: { id: "Passive Perception", en: "Passive Perception" },
    summary: {
      id: "Kewaspadaan otomatis tanpa lempar dadu (10 + bonus Perception). DM memakainya untuk mengecek apakah kamu sadar ada penyergapan atau jebakan.",
      en: "Automatic awareness without rolling (10 + Perception modifier), used by the DM to spot ambushes or hidden traps.",
    },
  },
  advantage: {
    key: "advantage",
    title: { id: "Advantage (Keunggulan)", en: "Advantage" },
    summary: {
      id: "Lempar 2 dadu d20 sekaligus lalu ambil angka yang PALING TINGGI. Sangat meningkatkan peluang berhasil dan Critical Hit!",
      en: "Roll two d20s and keep the HIGHER result, dramatically improving your odds of success.",
    },
  },
  disadvantage: {
    key: "disadvantage",
    title: { id: "Disadvantage (Kerugian)", en: "Disadvantage" },
    summary: {
      id: "Lempar 2 dadu d20 sekaligus lalu wajib ambil angka yang PALING RENDAH. Biasanya muncul akibat kondisi seperti Poisoned atau Blinded.",
      en: "Roll two d20s and keep the LOWER result, typically imposed by conditions like Poisoned or Blinded.",
    },
  },
  dc: {
    key: "dc",
    title: { id: "DC (Difficulty Class)", en: "DC (Difficulty Class)" },
    summary: {
      id: "Angka target kesulitan dari DM (mis. 10 = Mudah, 15 = Sedang, 20 = Sulit). Hasil 1d20 + bonusmu harus sama atau lebih tinggi dari DC untuk berhasil.",
      en: "Target difficulty number set by the DM (10 Easy, 15 Medium, 20 Hard). Your d20 + modifier must meet or beat the DC.",
    },
  },
  critical_hit: {
    key: "critical_hit",
    title: { id: "Critical Hit (Nat 20)", en: "Critical Hit (Nat 20)" },
    summary: {
      id: "Keluar angka 20 murni di d20 saat menyerang! Serangan otomatis kena tanpa peduli AC musuh dan semua dadu damage digandakan (2×).",
      en: "Rolling a natural 20 on an attack roll! Automatically hits regardless of AC and doubles all damage dice.",
    },
  },
  short_rest: {
    key: "short_rest",
    title: { id: "Short Rest (Istirahat Pendek)", en: "Short Rest" },
    summary: {
      id: "Istirahat sekitar 1 jam untuk membalut luka: kamu bisa memakai Hit Dice untuk memulihkan HP serta memulihkan fitur tertentu (seperti Slot Warlock).",
      en: "A 1-hour breather where you can spend Hit Dice to heal HP and recharge short-rest class abilities.",
    },
  },
  long_rest: {
    key: "long_rest",
    title: { id: "Long Rest (Istirahat Panjang)", en: "Long Rest" },
    summary: {
      id: "Tidur/berkemah penuh 8 jam: seluruh HP pulih 100%, semua Spell Slot kembali penuh, dan setengah Hit Dice yang terpakai pulih.",
      en: "An 8-hour sleep/camp: restores all HP, refills every Spell Slot, and recovers half of spent Hit Dice.",
    },
  },
  action: {
    key: "action",
    title: { id: "Action (Aksi Utama)", en: "Action" },
    summary: {
      id: "Tindakan utamamu di setiap giliran tempur: Menyerang (Attack), Merapal Spell, Dash (lari 2×), Dodge, Disengage, atau Help.",
      en: "Your primary move each combat turn: Attack, Cast a Spell, Dash, Dodge, Disengage, or Help.",
    },
  },
  bonus_action: {
    key: "bonus_action",
    title: { id: "Bonus Action (Aksi Bonus)", en: "Bonus Action" },
    summary: {
      id: "Tindakan cepat tambahan yang HANYA bisa dipakai jika kamu punya fitur, spell, atau senjata khusus (mis. Healing Word, Rogue Cunning Action, minum Potion 2024).",
      en: "An extra swift action usable ONLY when a feature, spell, or rule explicitly grants one (e.g., Healing Word, Cunning Action).",
    },
  },
  reaction: {
    key: "reaction",
    title: { id: "Reaction (Reaksi)", en: "Reaction" },
    summary: {
      id: "Respons instan 1× per ronde di luar giliranmu saat ada pemicu (mis. Opportunity Attack saat musuh kabur, atau spell Shield).",
      en: "An instant 1/round response outside your turn triggered by an event (e.g., Opportunity Attack or the Shield spell).",
    },
  },
  dash: {
    key: "dash",
    title: { id: "Dash (Lari Cepat 2×)", en: "Dash Action" },
    summary: {
      id: "Pakai Action giliran ini untuk menggandakan jarak gerak (2× sq). Cocok untuk mengejar musuh jauh atau kabur ke posisi aman.",
      en: "Spend your Action to double your movement speed (2× sq) for this turn—great for closing distance or escaping.",
    },
    rule: {
      id: "Jarak gerak giliran ini = 2× Speed (sq).",
      en: "This turn's movement = 2× Speed (sq).",
    },
  },
  dodge: {
    key: "dodge",
    title: { id: "Dodge (Menghindar Penuh)", en: "Dodge Action" },
    summary: {
      id: "Fokus bertahan penuh sampai giliran berikutnya: semua serangan musuh ke arahmu mendapat Disadvantage dan kamu dapat Advantage pada DEX Saving Throw.",
      en: "Focus on defense until your next turn: incoming attacks have Disadvantage and you gain Advantage on DEX Saving Throws.",
    },
    rule: {
      id: "Serangan musuh = Disadvantage · DEX Save = Advantage.",
      en: "Incoming attacks = Disadvantage · DEX Saves = Advantage.",
    },
  },
  disengage: {
    key: "disengage",
    title: { id: "Disengage (Mundur Aman)", en: "Disengage Action" },
    summary: {
      id: "Mundur secara hati-hati dari jangkauan musuh tanpa memicu Opportunity Attack (serangan gratis musuh) sepanjang sisa giliranmu.",
      en: "Move away from enemies carefully without provoking Opportunity Attacks for the rest of your turn.",
    },
    rule: {
      id: "Bebas dari Opportunity Attack sampai akhir giliran.",
      en: "Immune to Opportunity Attacks until end of turn.",
    },
  },
  help: {
    key: "help",
    title: { id: "Help (Bantu Sekutu)", en: "Help Action" },
    summary: {
      id: "Bantu 1 rekan di dekatmu: rekan tersebut mendapat Advantage pada lemparan skill berikutnya, atau pada serangan pertama melawan musuh dalam jarak 1 sq darimu.",
      en: "Aid an ally: grant them Advantage on their next ability check, or on the next attack roll against a foe within 1 sq of you.",
    },
    rule: {
      id: "1 rekan mendapat Advantage (lempar 2d20 ambil tertinggi).",
      en: "1 ally gains Advantage (roll 2d20, take highest).",
    },
  },

  // ── MAGIC & CHARACTER PROGRESSION ──────────────────────────────────────────
  cantrip: {
    key: "cantrip",
    title: { id: "Cantrip (Spell Lv 0)", en: "Cantrip (Level 0 Spell)" },
    summary: {
      id: "Spell dasar yang bisa dirapal berkali-kali GRATIS tanpa menghabiskan Spell Slot.",
      en: "At-will basic spell you can cast unlimited times for FREE without spending a Spell Slot.",
    },
  },
  spell_slot: {
    key: "spell_slot",
    title: { id: "Spell Slot (Slot Sihir)", en: "Spell Slot" },
    summary: {
      id: "Energi sihir harian untuk merapal Spell Level 1 ke atas. Terpakai 1 slot setiap merapal dan pulih penuh saat Long Rest (Warlock pulih saat Short Rest).",
      en: "Daily magical fuel required to cast Level 1+ spells. Restored on a Long Rest (Short Rest for Warlock Pact Slots).",
    },
  },
  concentration: {
    key: "concentration",
    title: { id: "Konsentrasi (Concentration)", en: "Concentration" },
    summary: {
      id: "Kamu hanya bisa menjaga 1 Spell Konsentrasi bersamaan. Jika terkena damage, wajib CON Save (DC 10 atau setengah damage) agar efek spell tidak putus.",
      en: "You can maintain only 1 Concentration spell at a time. Taking damage triggers a CON Save (DC 10 or half damage).",
    },
  },
  spell_save_dc: {
    key: "spell_save_dc",
    title: { id: "Spell Save DC", en: "Spell Save DC" },
    summary: {
      id: "Target angka yang harus dicapai musuh saat melakukan Saving Throw untuk menahan atau menghindari spell-mu (8 + PB + mod atribut sihir).",
      en: "Target number enemies must meet or beat on a Saving Throw to resist your spells (8 + PB + spellcasting mod).",
    },
  },
  spell_attack: {
    key: "spell_attack",
    title: { id: "Spell Attack Bonus", en: "Spell Attack Bonus" },
    summary: {
      id: "Bonus yang ditambahkan ke lemparan 1d20 saat merapal spell serangan yang menargetkan AC musuh (PB + mod atribut sihir).",
      en: "Bonus added to your 1d20 roll when casting attack-roll spells against an enemy's AC (PB + spellcasting mod).",
    },
  },
  ritual: {
    key: "ritual",
    title: { id: "Ritual", en: "Ritual" },
    summary: {
      id: "Spell bertanda Ritual bisa dirapal GRATIS tanpa menghabiskan Spell Slot asalkan kamu meluangkan waktu tambahan +10 menit di luar pertarungan.",
      en: "A Ritual spell can be cast without spending a Spell Slot by adding 10 extra minutes to its casting time.",
    },
  },
  casting_time: {
    key: "casting_time",
    title: { id: "Casting Time (Waktu Rapal)", en: "Casting Time" },
    summary: {
      id: "Jenis aksi dan durasi untuk merapal spell — umumnya 1 Action, 1 Bonus Action, 1 Reaction, atau 1–10 Menit di luar pertarungan.",
      en: "The action economy and time required to cast a spell — typically 1 Action, 1 Bonus Action, 1 Reaction, or 1–10 Minutes.",
    },
    rule: {
      id: "1 Action = aksi utama giliran; 1 Bonus Action = aksi cepat tambahan; 1 Reaction = reaksi saat dipicu.",
      en: "1 Action = main turn action; 1 Bonus Action = quick extra action; 1 Reaction = triggered response.",
    },
  },
  vsm: {
    key: "vsm",
    title: { id: "Komponen Spell (V / S / M)", en: "Spell Components (V / S / M)" },
    summary: {
      id: "Syarat fisik untuk merapal sebuah Spell: V (Verbal) = ucapan suara, S (Somatic) = gerakan tangan bebas, M (Material) = bahan khusus atau Spellcasting Focus.",
      en: "Physical requirements to cast a Spell: V (Verbal) = spoken words, S (Somatic) = hand gestures, M (Material) = specific material or Spellcasting Focus.",
    },
    rule: {
      id: "V = butuh bicara · S = butuh 1 tangan bebas · M = butuh fokus/bahan sihir.",
      en: "V = must speak · S = free hand required · M = focus or material component.",
    },
  },
  v: {
    key: "v",
    title: { id: "V (Verbal — Ucapan Sihir)", en: "V (Verbal Component)" },
    summary: {
      id: "Spell ini membutuhkan ucapan kata-kata sihir dengan lantang. Tidak bisa dirapal jika kamu berada di area bisu (Silence) atau mulut terikat.",
      en: "Requires chanting arcane words aloud. Cannot be cast while silenced or gagged.",
    },
  },
  s: {
    key: "s",
    title: { id: "S (Somatic — Gerakan Tangan)", en: "S (Somatic Component)" },
    summary: {
      id: "Spell ini membutuhkan isyarat gerakan tangan yang presisi — minimal 1 tangan harus bebas untuk merapalnya.",
      en: "Requires precise hand gestures — at least one hand must be free to cast.",
    },
  },
  m: {
    key: "m",
    title: { id: "M (Material — Bahan / Fokus Sihir)", en: "M (Material Component)" },
    summary: {
      id: "Spell ini membutuhkan bahan kecil tertentu, yang biasanya bisa digantikan oleh Spellcasting Focus (tongkat sihir, simbol suci, atau Component Pouch).",
      en: "Requires a physical item, usually satisfied by a Spellcasting Focus or Component Pouch unless a gold cost is listed.",
    },
  },

  // ── 8 SCHOOLS OF MAGIC (ALIRAN SIHIR) ──────────────────────────────────────
  evocation: {
    key: "evocation",
    title: { id: "Evocation (Aliran Elemen & Ledakan)", en: "Evocation School" },
    summary: {
      id: "Aliran sihir yang menyalurkan energi murni elemen untuk serangan langsung atau penyembuhan — seperti Fireball, Magic Missile, Lightning Bolt, dan Cure Wounds.",
      en: "Channels raw elemental or divine energy for direct blasts or healing — like Fireball, Magic Missile, and Cure Wounds.",
    },
  },
  abjuration: {
    key: "abjuration",
    title: { id: "Abjuration (Aliran Pelindung & Perisai)", en: "Abjuration School" },
    summary: {
      id: "Aliran sihir pertahanan yang menciptakan perisai magis, menangkis serangan, atau menangkal sihir musuh — seperti Shield, Mage Armor, dan Counterspell.",
      en: "Protective magic that creates barriers, wards off harm, or negates enemy spells — like Shield, Mage Armor, and Counterspell.",
    },
  },
  divination: {
    key: "divination",
    title: { id: "Divination (Aliran Ramalan & Deteksi)", en: "Divination School" },
    summary: {
      id: "Aliran sihir untuk mengungkap rahasia, mendeteksi bahaya, membaca pikiran, dan melacak target — seperti Hunter's Mark, Detect Magic, dan Guidance.",
      en: "Reveals hidden secrets, senses danger, reads minds, or tracks targets — like Hunter's Mark, Detect Magic, and Guidance.",
    },
  },
  enchantment: {
    key: "enchantment",
    title: { id: "Enchantment (Aliran Pikiran & Pesona)", en: "Enchantment School" },
    summary: {
      id: "Aliran sihir yang memengaruhi pikiran, emosi, atau tekad makhluk lain — baik memberi semangat (Bless) maupun melemahkan/memikat musuh (Bane, Charm Person, Hold Person).",
      en: "Influences minds, emotions, and willpower — inspiring allies (Bless) or charming/hindering foes (Bane, Hold Person).",
    },
  },
  illusion: {
    key: "illusion",
    title: { id: "Illusion (Aliran Tipuan & Bayangan)", en: "Illusion School" },
    summary: {
      id: "Aliran sihir yang menipu panca indra lawan dengan bayangan, suara palsu, penyamaran, atau menghilang dari pandangan — seperti Disguise Self, Minor Illusion, dan Invisibility.",
      en: "Deceives the senses with false images, sounds, disguises, or invisibility — like Disguise Self, Minor Illusion, and Invisibility.",
    },
  },
  necromancy: {
    key: "necromancy",
    title: { id: "Necromancy (Aliran Kehidupan & Kematian)", en: "Necromancy School" },
    summary: {
      id: "Aliran sihir yang memanipulasi energi hidup dan mati — bisa menyedot kekuatan lawan (Toll the Dead, Chill Touch), membangkitkan undead, atau menghidupkan rekan (Revivify).",
      en: "Manipulates life and death energy — draining foes (Toll the Dead), raising undead, or restoring fallen allies (Revivify).",
    },
  },
  transmutation: {
    key: "transmutation",
    title: { id: "Transmutation (Aliran Perubahan Bentuk)", en: "Transmutation School" },
    summary: {
      id: "Aliran sihir yang mengubah sifat fisik benda atau makhluk menjadi lebih kuat, cepat, atau berbeda wujud — seperti Haste, Fly, Feather Fall, dan Polymorph.",
      en: "Alters the physical properties or form of creatures and objects — like Haste, Fly, Feather Fall, and Polymorph.",
    },
  },
  conjuration: {
    key: "conjuration",
    title: { id: "Conjuration (Aliran Pemanggilan & Teleportasi)", en: "Conjuration School" },
    summary: {
      id: "Aliran sihir yang memindahkan makhluk/benda lintas ruang atau memanggil sekutu & awan kabut — seperti Misty Step, Find Familiar, Entangle, dan Fog Cloud.",
      en: "Teleports across space or summons creatures, objects, and hazards — like Misty Step, Find Familiar, and Fog Cloud.",
    },
  },
  ammunition: {
    key: "ammunition",
    title: { id: "Amunisi (Ammunition)", en: "Ammunition" },
    summary: {
      id: "Peluru fisik seperti Arrows (anak panah) untuk Bow atau Crossbow Bolts untuk Crossbow. Setiap tembakan menghabiskan 1 buah amunisi.",
      en: "Physical projectiles like Arrows for Bows or Crossbow Bolts for Crossbows. Each shot consumes 1 piece of ammunition.",
    },
    rule: {
      id: "Selalu bawa minimal 1 bundel Arrows (20) untuk Bow atau Crossbow Bolts (20) untuk Crossbow.",
      en: "Always pack at least one bundle of Arrows (20) for Bows or Crossbow Bolts (20) for Crossbows.",
    },
  },
  subclass: {
    key: "subclass",
    title: { id: "Subkelas (Spesialisasi Lv 3)", en: "Subclass (Unlocks at Lv 3)" },
    summary: {
      id: "Jalur spesialisasi lanjutan class (mis. Evoker, Assassin, Battle Master) yang baru terbuka dan aktif saat karakter mencapai Level 3.",
      en: "Specialized class archetype (e.g., Evoker, Assassin, Battle Master) that unlocks once your character reaches Level 3.",
    },
  },
  expertise: {
    key: "expertise",
    title: { id: "Expertise (Keahlian Ganda ★)", en: "Expertise (Double PB ★)" },
    summary: {
      id: "Keahlian tingkat master pada sebuah skill — kamu menambahkan 2× Proficiency Bonus (bukan cuma 1×) setiap kali memakai skill tersebut!",
      en: "Master-level skill specialization that adds DOUBLE your Proficiency Bonus whenever you roll that skill.",
    },
  },

  // ── 18 D&D 5e SKILLS ───────────────────────────────────────────────────────
  acrobatics: {
    key: "acrobatics",
    title: { id: "Acrobatics (DEX)", en: "Acrobatics (DEX)" },
    summary: {
      id: "Menjaga keseimbangan di permukaan licin/sempit, salto, mendarat mulus, atau meloloskan diri dari cengkeraman musuh.",
      en: "Keeping balance on slippery or narrow surfaces, tumbling, landing safely, or slipping free of a grapple.",
    },
  },
  animal_handling: {
    key: "animal_handling",
    title: { id: "Animal Handling (WIS)", en: "Animal Handling (WIS)" },
    summary: {
      id: "Menenangkan hewan liar/tunggangan, membaca niat satwa, atau menjinakkan hewan agar menjadi Companion setia.",
      en: "Calming startled animals, reading beast intentions, controlling mounts, or befriending an animal companion.",
    },
  },
  arcana: {
    key: "arcana",
    title: { id: "Arcana (INT)", en: "Arcana (INT)" },
    summary: {
      id: "Pengetahuan tentang spell, rune sihir, artefak magis, dan makhluk dari alam mistis.",
      en: "Lore of spells, magical runes, enchanted items, eldritch symbols, and otherworldly planes.",
    },
  },
  athletics: {
    key: "athletics",
    title: { id: "Athletics (STR)", en: "Athletics (STR)" },
    summary: {
      id: "Memanjat tebing, berenang melawan arus deras, melompat jauh, serta mendorong (Shove) atau mengunci (Grapple) lawan.",
      en: "Climbing cliffs, swimming rough currents, long jumps, and grappling or shoving foes in combat.",
    },
  },
  deception: {
    key: "deception",
    title: { id: "Deception (CHA)", en: "Deception (CHA)" },
    summary: {
      id: "Berbohong meyakinkan, menggertak, menyembunyikan niat asli, atau mempertahankan penyamaran di depan NPC.",
      en: "Telling convincing lies, bluffing, disguising intent, or keeping a straight face under scrutiny.",
    },
  },
  history: {
    key: "history",
    title: { id: "History (INT)", en: "History (INT)" },
    summary: {
      id: "Mengingat sejarah kerajaan, perang kuno, silsilah bangsawan, lambang klan, dan legenda masa lampau.",
      en: "Recalling historical events, ancient kingdoms, noble lineages, heraldry, and past wars.",
    },
  },
  insight: {
    key: "insight",
    title: { id: "Insight (WIS)", en: "Insight (WIS)" },
    summary: {
      id: "Membaca bahasa tubuh dan emosi lawan bicara untuk mendeteksi apakah NPC sedang berbohong, gugup, atau menyembunyikan sesuatu.",
      en: "Reading body language and tone to sense whether someone is lying, nervous, or hiding motives.",
    },
  },
  intimidation: {
    key: "intimidation",
    title: { id: "Intimidation (CHA)", en: "Intimidation (CHA)" },
    summary: {
      id: "Menggertak, mengancam, atau menekan NPC/musuh agar menyerah, mundur, atau membocorkan informasi.",
      en: "Using threats, hostile presence, or sheer force of will to make someone back down or comply.",
    },
  },
  investigation: {
    key: "investigation",
    title: { id: "Investigation (INT)", en: "Investigation (INT)" },
    summary: {
      id: "Menganalisis petunjuk secara teliti untuk menemukan pintu rahasia, mekanisme jebakan, atau memecahkan teka-teki TKP.",
      en: "Inspecting clues closely to deduce hidden mechanisms, secret doors, traps, or logical deductions.",
    },
  },
  medicine: {
    key: "medicine",
    title: { id: "Medicine (WIS)", en: "Medicine (WIS)" },
    summary: {
      id: "Menstabilkan rekan yang sekarat (0 HP, DC 10), mendiagnosis racun/penyakit, atau memeriksa penyebab luka/kematian.",
      en: "Stabilizing a dying ally (DC 10), diagnosing poisons or illness, and examining wounds.",
    },
  },
  nature: {
    key: "nature",
    title: { id: "Nature (INT)", en: "Nature (INT)" },
    summary: {
      id: "Pengetahuan tentang flora, fauna, tanaman obat/beracun, cuaca, dan ekologi alam liar.",
      en: "Knowledge of terrain, wild plants, herbs, beasts, weather patterns, and natural cycles.",
    },
  },
  perception: {
    key: "perception",
    title: { id: "Perception (WIS)", en: "Perception (WIS)" },
    summary: {
      id: "Mengamati sekeliling dengan panca indra untuk mendeteksi musuh bersembunyi, suara mencurigakan, atau detail tersembunyi.",
      en: "Spotting hidden enemies, hearing faint sounds, or noticing subtle details using your senses.",
    },
  },
  performance: {
    key: "performance",
    title: { id: "Performance (CHA)", en: "Performance (CHA)" },
    summary: {
      id: "Menghibur atau mengalihkan perhatian kerumunan lewat musik, nyanyian, tarian, atau sandiwara.",
      en: "Delighting or distracting an audience through music, storytelling, acting, or dance.",
    },
  },
  persuasion: {
    key: "persuasion",
    title: { id: "Persuasion (CHA)", en: "Persuasion (CHA)" },
    summary: {
      id: "Bernegosiasi, menawar harga, dan meyakinkan NPC dengan diplomasi jujur atau permintaan tulus.",
      en: "Influencing NPCs through tact, diplomacy, fair negotiation, or sincere appeals.",
    },
  },
  religion: {
    key: "religion",
    title: { id: "Religion (INT)", en: "Religion (INT)" },
    summary: {
      id: "Pengetahuan tentang dewa-dewi, ritual suci, simbol sekte/kultus, serta makhluk suci & Undead.",
      en: "Lore of deities, sacred rites, cult symbols, prayers, and undead/celestial traditions.",
    },
  },
  sleight_of_hand: {
    key: "sleight_of_hand",
    title: { id: "Sleight of Hand (DEX)", en: "Sleight of Hand (DEX)" },
    summary: {
      id: "Kelincahan jari untuk mencopet, menyembunyikan benda kecil, atau menyelipkan sesuatu tanpa ketahuan.",
      en: "Manual trickery such as pickpocketing, palming small items, or planting objects unnoticed.",
    },
  },
  stealth: {
    key: "stealth",
    title: { id: "Stealth (DEX)", en: "Stealth (DEX)" },
    summary: {
      id: "Mengendap-endap tanpa suara dan bersembunyi di bayangan agar tidak terlihat atau terdengar musuh.",
      en: "Moving silently and hiding in shadows to slip past guards or ambush foes.",
    },
  },
  survival: {
    key: "survival",
    title: { id: "Survival (WIS)", en: "Survival (WIS)" },
    summary: {
      id: "Melacak jejak kaki hewan/musuh, navigasi di hutan/gua, berburu makanan, dan menghindari bahaya alam.",
      en: "Tracking footprints, navigating wilderness, foraging food, and predicting natural hazards.",
    },
  },

  // ── 15 D&D 5e CONDITIONS ───────────────────────────────────────────────────
  blinded: {
    key: "blinded",
    title: { id: "Blinded (Buta)", en: "Blinded" },
    summary: {
      id: "Tidak bisa melihat dan otomatis gagal cek penglihatan. Seranganmu kena Disadvantage, sedangkan serangan musuh padamu mendapat Advantage.",
      en: "Cannot see and auto-fails sight checks. Your attacks have Disadvantage; attacks against you have Advantage.",
    },
  },
  charmed: {
    key: "charmed",
    title: { id: "Charmed (Terpesona)", en: "Charmed" },
    summary: {
      id: "Tidak bisa menyerang atau menargetkan pemikat dengan efek berbahaya. Pemikat mendapat Advantage pada cek sosial terhadapmu.",
      en: "Cannot attack or target the charmer with harmful effects. The charmer has Advantage on social checks against you.",
    },
  },
  deafened: {
    key: "deafened",
    title: { id: "Deafened (Tuli)", en: "Deafened" },
    summary: {
      id: "Tidak bisa mendengar dan otomatis gagal pada segala cek yang membutuhkan pendengaran.",
      en: "Cannot hear and automatically fails any ability check that requires hearing.",
    },
  },
  exhaustion: {
    key: "exhaustion",
    title: { id: "Exhaustion (Kelelahan)", en: "Exhaustion" },
    summary: {
      id: "Kelelahan ekstrem akibat kurang istirahat/makan yang menurunkan performa lemparan dadu & kecepatan secara bertahap (6 level = kematian).",
      en: "Severe fatigue imposing escalating penalties on d20 rolls and speed (level 6 causes death).",
    },
  },
  frightened: {
    key: "frightened",
    title: { id: "Frightened (Ketakutan)", en: "Frightened" },
    summary: {
      id: "Disadvantage pada cek skill & serangan selama sumber ketakutan terlihat, dan tidak bisa bergerak mendekati sumber ketakutan tersebut.",
      en: "Disadvantage on ability checks and attacks while the source of fear is in sight; cannot willingly move closer to it.",
    },
  },
  grappled: {
    key: "grappled",
    title: { id: "Grappled (Dicengkeram)", en: "Grappled" },
    summary: {
      id: "Kecepatan gerak menjadi 0 (tidak bisa berpindah tempat) sampai berhasil lepas dengan Action (Athletics/Acrobatics).",
      en: "Your speed becomes 0 until you escape with an Action or the grappler is incapacitated/moved away.",
    },
  },
  incapacitated: {
    key: "incapacitated",
    title: { id: "Incapacitated (Tak Berdaya)", en: "Incapacitated" },
    summary: {
      id: "Tidak bisa mengambil Action, Bonus Action, maupun Reaction, dan Konsentrasi spell langsung terputus.",
      en: "Cannot take Actions, Bonus Actions, or Reactions, and immediately loses spell Concentration.",
    },
  },
  invisible: {
    key: "invisible",
    title: { id: "Invisible (Tak Terlihat)", en: "Invisible" },
    summary: {
      id: "Mustahil dilihat tanpa sihir khusus. Seranganmu mendapat Advantage, sedangkan serangan musuh padamu kena Disadvantage.",
      en: "Impossible to see without special senses. Your attacks have Advantage; attacks against you have Disadvantage.",
    },
  },
  paralyzed: {
    key: "paralyzed",
    title: { id: "Paralyzed (Lumpuh)", en: "Paralyzed" },
    summary: {
      id: "Tak bisa bergerak/beraksi, otomatis gagal STR & DEX Save, dan serangan jarak dekat (1 sq) yang kena otomatis menjadi Critical Hit!",
      en: "Incapacitated, auto-fails STR/DEX saves, attacks against you have Advantage, and hits within 1 sq are automatic Critical Hits!",
    },
  },
  petrified: {
    key: "petrified",
    title: { id: "Petrified (Membatu)", en: "Petrified" },
    summary: {
      id: "Berubah menjadi batu (tak berdaya, gagal STR/DEX Save), namun mendapat Resistance terhadap semua damage & kebal racun/penyakit.",
      en: "Turned to solid stone (incapacitated, fails STR/DEX saves), gains Resistance to all damage and immunity to poison/disease.",
    },
  },
  poisoned: {
    key: "poisoned",
    title: { id: "Poisoned (Keracunan)", en: "Poisoned" },
    summary: {
      id: "Tubuh melemah oleh racun: kamu terkena Disadvantage pada semua Attack Roll dan Ability Check!",
      en: "Weakened by toxin: you have Disadvantage on all Attack Rolls and Ability Checks!",
    },
  },
  prone: {
    key: "prone",
    title: { id: "Prone (Tersungkur)", en: "Prone" },
    summary: {
      id: "Jatuh telungkup: seranganmu kena Disadvantage, serangan jarak dekat musuh (1 sq) mendapat Advantage, serangan jarak jauh Disadvantage. Bangun butuh setengah Speed.",
      en: "Knocked down: your attacks have Disadvantage; melee attacks within 1 sq gain Advantage, ranged attacks have Disadvantage. Standing costs half Speed.",
    },
  },
  restrained: {
    key: "restrained",
    title: { id: "Restrained (Terikat/Tertahan)", en: "Restrained" },
    summary: {
      id: "Kecepatan jadi 0, seranganmu & DEX Save kena Disadvantage, sedangkan serangan musuh terhadapmu mendapat Advantage.",
      en: "Speed becomes 0, your attacks and DEX saves have Disadvantage, and attacks against you have Advantage.",
    },
  },
  stunned: {
    key: "stunned",
    title: { id: "Stunned (Pingsan/Linglung)", en: "Stunned" },
    summary: {
      id: "Tak bisa bergerak/beraksi (Incapacitated), otomatis gagal STR & DEX Save, dan serangan musuh terhadapmu mendapat Advantage.",
      en: "Incapacitated, auto-fails STR & DEX saves, and attack rolls against you have Advantage.",
    },
  },
  unconscious: {
    key: "unconscious",
    title: { id: "Unconscious (Tak Sadarkan Diri)", en: "Unconscious" },
    summary: {
      id: "Jatuh Prone dan tak berdaya, otomatis gagal STR/DEX Save, dan serangan jarak dekat (5 ft) yang kena langsung menjadi Critical Hit!",
      en: "Drops Prone and incapacitated, auto-fails STR/DEX saves, and hits within 5 ft are automatic Critical Hits!",
    },
  },

  // ── CLASS FEATURES & WEAPON PROPERTIES (D&D 5e 2024) ───────────────────────
  favored_enemy: {
    key: "favored_enemy",
    title: { id: "Favored Enemy (Ranger 2024)", en: "Favored Enemy" },
    summary: {
      id: "Fitur khas Ranger sejak Level 1: kamu selalu menyiapkan Hunter's Mark dan mendapat 2× cast GRATIS tanpa menghabiskan Spell Slot setiap Long Rest (naik jadi 3× di Lv 5, 4× di Lv 9).",
      en: "Signature Level 1 Ranger feature: Hunter's Mark is always prepared and you can cast it 2× for FREE without spending a Spell Slot per Long Rest (scales at Lv 5/9).",
    },
    rule: {
      id: "Target musuh dengan Hunter's Mark -> +1d6 damage tiap serangan senjata kena!",
      en: "Mark an enemy with Hunter's Mark -> +1d6 extra damage on every weapon hit!",
    },
  },
  weapon_mastery: {
    key: "weapon_mastery",
    title: { id: "Weapon Mastery (2024)", en: "Weapon Mastery" },
    summary: {
      id: "Keahlian khusus senjata martial/ranger/fighter yang membuka efek taktis gratis di setiap serangan kena — seperti Slow (-1 sq gerak), Vex (Advantage serangan berikut), atau Push.",
      en: "Class weapon mastery unlocking free tactical riders on weapon hits — such as Slow, Vex, Nick, Sap, or Push.",
    },
  },
  deft_explorer: {
    key: "deft_explorer",
    title: { id: "Deft Explorer (Ranger Lv 2)", en: "Deft Explorer" },
    summary: {
      id: "Pengalaman jelajah alam Ranger: memberikan Expertise (2× Proficiency Bonus) pada 1 skill pilihan serta 2 bahasa baru.",
      en: "Ranger exploration mastery granting Expertise (2× PB) in 1 chosen skill plus 2 extra languages.",
    },
  },
  fighting_style: {
    key: "fighting_style",
    title: { id: "Fighting Style (Gaya Bertarung)", en: "Fighting Style" },
    summary: {
      id: "Spesialisasi tempur pasif untuk Fighter, Ranger, dan Paladin — mis. Archery (+2 Attack Roll jarak jauh), Defense (+1 AC), Dueling (+2 damage senjata satu tangan).",
      en: "Passive combat specialization such as Archery (+2 ranged attack), Defense (+1 AC), or Dueling (+2 one-handed damage).",
    },
  },
  extra_attack: {
    key: "extra_attack",
    title: { id: "Extra Attack (Serangan Ganda Lv 5)", en: "Extra Attack" },
    summary: {
      id: "Setiap kali kamu mengambil aksi Attack di giliranmu, kamu bisa menyerang 2× sekaligus dalam 1 Action!",
      en: "Whenever you take the Attack action on your turn, you can make two weapon attacks instead of one!",
    },
  },
  roving: {
    key: "roving",
    title: { id: "Roving (Ranger Lv 6)", en: "Roving" },
    summary: {
      id: "Kecepatan gerakmu bertambah +1 sq (+10 ft) selama tidak memakai Heavy Armor, ditambah kecepatan memanjat dan berenang penuh.",
      en: "Increases your movement speed by +10 ft (+1 sq) while not in Heavy Armor, plus full Climb and Swim speeds.",
    },
  },
  second_wind: {
    key: "second_wind",
    title: { id: "Second Wind (Fighter)", en: "Second Wind" },
    summary: {
      id: "Gunakan Bonus Action untuk menarik napas tempur dan memulihkan 1d10 + Level Fighter HP secara instan.",
      en: "Spend a Bonus Action to regain 1d10 + Fighter Level HP instantly.",
    },
  },
  action_surge: {
    key: "action_surge",
    title: { id: "Action Surge (Fighter Lv 2)", en: "Action Surge" },
    summary: {
      id: "Dorong batas fisikmu untuk mendapatkan +1 Action penuh ekstra pada giliran ini (pulih saat Short Rest).",
      en: "Push beyond your limits to gain one extra full Action on your turn (recharges on Short Rest).",
    },
  },
  rage: {
    key: "rage",
    title: { id: "Rage (Barbarian)", en: "Rage" },
    summary: {
      id: "Aktifkan lewat Bonus Action: serangan melee dapat +2 damage ekstra dan kamu kebal ½ damage fisik (Bludgeoning, Piercing, Slashing).",
      en: "Bonus Action fury granting +2 melee damage and Resistance (half damage) to Bludgeoning, Piercing, and Slashing damage.",
    },
  },
  reckless_attack: {
    key: "reckless_attack",
    title: { id: "Reckless Attack (Barbarian Lv 2)", en: "Reckless Attack" },
    summary: {
      id: "Menyerang habis-habisan untuk mendapat Advantage pada serangan melee giliran ini, namun serangan musuh padamu juga mendapat Advantage hingga giliran berikutnya.",
      en: "Gain Advantage on melee attacks this turn, while attacks against you also gain Advantage until your next turn.",
    },
  },
  sneak_attack: {
    key: "sneak_attack",
    title: { id: "Sneak Attack (Rogue)", en: "Sneak Attack" },
    summary: {
      id: "Sekali per giliran, tambahkan +1d6 damage ekstra (naik tiap 2 level) saat menyerang dengan senjata Finesse/Ranged dan kamu punya Advantage atau ada teman di sebelah musuh.",
      en: "Once per turn deal +1d6 extra damage (scales every 2 levels) with a Finesse/Ranged weapon when you have Advantage or an ally is adjacent to the target.",
    },
  },
  cunning_action: {
    key: "cunning_action",
    title: { id: "Cunning Action (Rogue Lv 2)", en: "Cunning Action" },
    summary: {
      id: "Kelincahan khas Rogue: gunakan Dash, Disengage, atau Hide sebagai Bonus Action setiap giliran!",
      en: "Use Dash, Disengage, or Hide as a Bonus Action on every turn!",
    },
  },
  lay_on_hands: {
    key: "lay_on_hands",
    title: { id: "Lay on Hands (Paladin)", en: "Lay on Hands" },
    summary: {
      id: "Sentuhan penyembuh suci dengan total cadangan 5 × Level HP untuk memulihkan diri sendiri atau teman dalam jarak 1 sq.",
      en: "Divine healing pool equal to 5 × Paladin Level HP to heal yourself or an adjacent ally.",
    },
  },
  divine_smite: {
    key: "divine_smite",
    title: { id: "Divine Smite (Paladin Lv 2)", en: "Divine Smite" },
    summary: {
      id: "Saat serangan melee mengenai musuh, salurkan 1 Spell Slot untuk menambah +2d8 Radiant damage (+1d8 ekstra vs Undead/Fiend)!",
      en: "Spend a Spell Slot on a melee hit to add +2d8 Radiant damage (+1d8 more vs Undead/Fiends)!",
    },
  },
  channel_divinity: {
    key: "channel_divinity",
    title: { id: "Channel Divinity (Cleric / Paladin)", en: "Channel Divinity" },
    summary: {
      id: "Menyalurkan kuasa ilahi langsung dari dewa/sumpah untuk efek seperti Divine Spark (heal/damage) atau Turn Undead.",
      en: "Channel divine power directly for sacred effects such as Divine Spark or Turn Undead.",
    },
  },
  bardic_inspiration: {
    key: "bardic_inspiration",
    title: { id: "Bardic Inspiration (Bard)", en: "Bardic Inspiration" },
    summary: {
      id: "Beri 1 dadu inspirasi (d6, naik jadi d8 di Lv 5) ke seorang sekutu lewat Bonus Action untuk ditambah ke Attack, Save, atau Ability Check.",
      en: "Grant an ally an inspiration die (d6, d8 at Lv 5) as a Bonus Action to add to an attack, save, or check.",
    },
  },
  wild_shape: {
    key: "wild_shape",
    title: { id: "Wild Shape (Druid Lv 2)", en: "Wild Shape" },
    summary: {
      id: "Berubah wujud menjadi hewan (serigala, beruang, elang, dll.) lewat Bonus Action dengan tambahan Temporary HP.",
      en: "Transform into a beast as a Bonus Action while gaining Temporary HP.",
    },
  },
  martial_arts: {
    key: "martial_arts",
    title: { id: "Martial Arts (Monk)", en: "Martial Arts" },
    summary: {
      id: "Gunakan DEX untuk serangan tanpa senjata (dadu d6+) dan lakukan 1 pukulan tambahan sebagai Bonus Action gratis setiap giliran.",
      en: "Use DEX for unarmed strikes (d6+ die) and make an extra unarmed strike as a Bonus Action.",
    },
  },
  flurry_of_blows: {
    key: "flurry_of_blows",
    title: { id: "Flurry of Blows (Monk Lv 2)", en: "Flurry of Blows" },
    summary: {
      id: "Habiskan 1 Focus Point lewat Bonus Action untuk melepaskan 2 pukulan tanpa senjata bertubi-tubi!",
      en: "Spend 1 Focus Point as a Bonus Action to unleash 2 rapid unarmed strikes!",
    },
  },
  metamagic: {
    key: "metamagic",
    title: { id: "Metamagic (Sorcerer Lv 2)", en: "Metamagic" },
    summary: {
      id: "Gunakan Sorcery Points untuk memodifikasi Spell — seperti Quickened Spell (cast jadi Bonus Action) atau Careful Spell.",
      en: "Spend Sorcery Points to reshape spells (Quickened, Twinned, Careful, Distant).",
    },
  },
  eldritch_invocations: {
    key: "eldritch_invocations",
    title: { id: "Eldritch Invocations (Warlock)", en: "Eldritch Invocations" },
    summary: {
      id: "Hadiah gaib permanen dari Patron Warlock (seperti Agonizing Blast, Devil's Sight, atau Pact of the Blade).",
      en: "Permanent eldritch gifts from your Patron such as Agonizing Blast or Pact of the Blade.",
    },
  },
  arcane_recovery: {
    key: "arcane_recovery",
    title: { id: "Arcane Recovery (Wizard)", en: "Arcane Recovery" },
    summary: {
      id: "Sekali sehari saat Short Rest, pulihkan Spell Slot yang telah terpakai hingga total setengah Level Wizard (dibulatkan ke atas).",
      en: "Once per day on a Short Rest, recover spent Spell Slots up to half your Wizard level (rounded up).",
    },
  },
  finesse: {
    key: "finesse",
    title: { id: "Finesse (Sifat Senjata)", en: "Finesse Property" },
    summary: {
      id: "Senjata ini boleh memakai DEX atau STR (mana yang lebih tinggi) untuk Attack Roll maupun Damage!",
      en: "Allows using either DEX or STR (whichever is higher) for Attack and Damage rolls.",
    },
  },
  light: {
    key: "light",
    title: { id: "Light (Senjata Ringan)", en: "Light Property" },
    summary: {
      id: "Senjata ringan dan seimbang yang cocok dipakai dua tangan (Dual Wielding) untuk serangan ekstra Bonus Action.",
      en: "Small, nimble weapon ideal for two-weapon fighting (Dual Wielding).",
    },
  },
  heavy: {
    key: "heavy",
    title: { id: "Heavy (Senjata Berat)", en: "Heavy Property" },
    summary: {
      id: "Senjata berukuran besar ber-damage tinggi; butuh STR 13+ (melee) atau DEX 13+ (ranged) agar tidak terkena Disadvantage.",
      en: "Large high-damage weapon requiring STR 13+ (melee) or DEX 13+ (ranged) to avoid Disadvantage.",
    },
  },
  versatile: {
    key: "versatile",
    title: { id: "Versatile (1 atau 2 Tangan)", en: "Versatile Property" },
    summary: {
      id: "Bisa dipakai 1 tangan bersama Perisai, atau dipegang 2 tangan untuk dadu damage 1 tingkat lebih besar (mis. 1d8 → 1d10).",
      en: "Can be wielded one-handed with a shield, or two-handed for a larger damage die.",
    },
  },
  reach: {
    key: "reach",
    title: { id: "Reach (Jangkauan 2 sq)", en: "Reach Property" },
    summary: {
      id: "Menambah jangkauan serangan melee menjadi 2 sq (10 ft) sehingga kamu bisa memukul musuh tanpa menempel langsung.",
      en: "Extends melee weapon reach to 2 sq so you can strike from an extra square away.",
    },
  },
};

export function getGlossaryEntry(key: string): GlossaryEntry | null {
  return DND_GLOSSARY[key.trim().toLowerCase()] ?? null;
}

export function isGlossaryKey(key: string): boolean {
  return Boolean(getGlossaryEntry(key));
}

export function getConditionSummary(
  conditionName: string,
  locale: "id" | "en" = "id",
): string {
  const entry = getGlossaryEntry(conditionName);
  if (!entry) {
    return locale === "en"
      ? `Active status effect: ${conditionName}.`
      : `Efek status aktif: ${conditionName}.`;
  }
  return entry.summary[locale];
}
