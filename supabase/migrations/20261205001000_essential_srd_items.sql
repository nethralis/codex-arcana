-- Seed complete essential SRD 5.2 adventuring gear, ammunition, tools, consumables, and packs
-- Idempotent: safely skips any slug that already exists for the ruleset.

INSERT INTO public.items (
  ruleset_id,
  slug,
  name,
  category,
  rarity,
  cost_gp,
  weight,
  properties,
  description,
  source_id
)
VALUES
  ('dnd5e-2024', 'arrows-20', 'Arrows (20)', 'gear', 'common', 1, 1, ARRAY['Ammunition', 'Shortbow & Longbow'], '20 anak panah untuk Shortbow atau Longbow. Setengah anak panah yang terpakai dapat dipungut kembali seusai pertarungan.', 'srd-5.2'),
  ('dnd5e-2024', 'crossbow-bolts-20', 'Crossbow Bolts (20)', 'gear', 'common', 1, 1.5, ARRAY['Ammunition', 'Light & Heavy Crossbow'], '20 baut panah besi untuk Light Crossbow atau Heavy Crossbow. Setengah baut yang ditembakkan dapat dipungut kembali seusai pertarungan.', 'srd-5.2'),
  ('dnd5e-2024', 'torch', 'Torch', 'gear', 'common', 0.01, 1, ARRAY['Light (20/40 ft)', '1 Hour'], 'Obor kayu: menerangi 20 ft cahaya terang + 20 ft remang selama 1 jam. Dapat dipakai menyerang darurat (1 Fire damage).', 'srd-5.2'),
  ('dnd5e-2024', 'rations-1-day', 'Rations (1 day)', 'consumable', 'common', 0.5, 2, ARRAY['Food', '1 Day Supply'], 'Bekal makanan perjalanan kering tahan lama untuk kebutuhan makan 1 hari penuh.', 'srd-5.2'),
  ('dnd5e-2024', 'hempen-rope-50-ft', 'Hempen Rope (50 ft)', 'gear', 'common', 1, 10, ARRAY['50 Feet', 'Utility'], 'Tali rami kuat 50 kaki (≈15 meter) untuk memanjat tebing, turun ke ruang bawah tanah, atau mengikat tawanan.', 'srd-5.2'),
  ('dnd5e-2024', 'waterskin', 'Waterskin', 'gear', 'common', 0.2, 5, ARRAY['4 Pints', 'Survival'], 'Kantung kulit berisi hingga 4 pint air minum untuk mencegah Exhaustion selama perjalanan jauh.', 'srd-5.2'),
  ('dnd5e-2024', 'bedroll', 'Bedroll', 'gear', 'common', 1, 7, ARRAY['Camp Gear'], 'Alas tidur gulung untuk berkemah dengan nyaman saat Long Rest.', 'srd-5.2'),
  ('dnd5e-2024', 'tinderbox', 'Tinderbox', 'gear', 'common', 0.5, 1, ARRAY['Fire Starter', '1 Action'], 'Kotak batu api, baja, dan rabuk kering untuk menyalakan Obor atau api unggun dalam 1 Action.', 'srd-5.2'),
  ('dnd5e-2024', 'thieves-tools', 'Thieves'' Tools', 'tool', 'common', 25, 1, ARRAY['DEX Check', 'Lockpick & Traps'], 'Peralatan pembobol kunci dan penjinak perangkap. Menambah Proficiency Bonus saat membongkar kunci atau jebakan.', 'srd-5.2'),
  ('dnd5e-2024', 'potion-of-healing', 'Potion of Healing', 'consumable', 'common', 50, 0.5, ARRAY['Healing 2d4+2 HP'], 'Ramuan merah berkilau yang memulihkan 2d4 + 2 Hit Points seketika saat diminum.', 'srd-5.2'),
  ('dnd5e-2024', 'explorers-pack', 'Explorer''s Pack', 'gear', 'common', 10, 59, ARRAY['Pack'], 'Paket penjelajah berisi Backpack, Bedroll, Mess Kit, Tinderbox, 10x Torch, 10x Rations, Waterskin, dan Hempen Rope 50 ft.', 'srd-5.2'),
  ('dnd5e-2024', 'dungeoneers-pack', 'Dungeoneer''s Pack', 'gear', 'common', 12, 61.5, ARRAY['Pack'], 'Paket dungeon berisi Backpack, Crowbar, Hammer, 10x Piton, 10x Torch, Tinderbox, 10x Rations, Waterskin, dan Hempen Rope 50 ft.', 'srd-5.2'),
  ('dnd5e-2024', 'burglars-pack', 'Burglar''s Pack', 'gear', 'common', 16, 44.5, ARRAY['Pack'], 'Paket penyusup berisi Backpack, Ball Bearings, String, Bell, 5x Candle, Crowbar, Hammer, 10x Piton, Hooded Lantern, 2x Oil, 5x Rations, Tinderbox, Waterskin, dan Rope 50 ft.', 'srd-5.2'),
  ('dnd5e-2024', 'priests-pack', 'Priest''s Pack', 'gear', 'common', 19, 24, ARRAY['Pack'], 'Paket rohaniwan berisi Backpack, Blanket, 10x Candle, Tinderbox, Alms Box, 2x Incense, Censer, Vestments, 2x Rations, dan Waterskin.', 'srd-5.2'),
  ('dnd5e-2024', 'scholars-pack', 'Scholar''s Pack', 'gear', 'common', 40, 10, ARRAY['Pack'], 'Paket cendekiawan berisi Backpack, Book of Lore, Ink, Ink Pen, 10x Parchment, Little Bag of Sand, dan Small Knife.', 'srd-5.2')
ON CONFLICT (ruleset_id, slug) DO NOTHING;
