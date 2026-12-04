import type { StoryScene } from "../story-parser";

export const MAKAM_KSATRIA_SCENES: StoryScene[] = [
  // =========================================================================
  // BABAK 1: KEDAI & PERKENALAN PARTY
  // =========================================================================
  {
    id: "makam-act-1",
    chapterKey: "act1",
    actNumber: 1,
    actTitle: { id: "Babak 1 · Kedai & Awal", en: "Act 1 · Tavern & Dawn" },
    title: {
      id: "Lonceng Tengah Malam di Kedai Lentera Abu",
      en: "Midnight Bell at the Ash Lantern Inn",
    },
    locationName: { id: "Kedai Lentera Abu · Desa Batu Kelabu", en: "Ash Lantern Inn · Greyrock Village" },
    ambientMood: "tavern",
    shopId: "kedai-batu-kelabu",
    objectives: [
      { id: "makam-1-intro", label: { id: "Perkenalkan seluruh karakter party di meja perapian", en: "Introduce every party member by the hearth" } },
      { id: "makam-1-mira", label: { id: "Terima misi dari Kepala Desa Mira & periksa Surat Segel Perak", en: "Accept Elder Mira's quest & inspect the Silver-Sealed Letter" } },
      { id: "makam-1-rumor", label: { id: "Gali rumor awal dari Meja Bar atau Pengelana Berjubah", en: "Gather early rumors from the Bar or Hooded Traveler" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Desa Batu Kelabu adalah pemukiman penambang batu dan petani gandum yang bertengger tenang di celah pegunungan utara. Dua abad lalu, desa ini nyaris rata dengan tanah oleh serbuan gerombolan orc—hingga seorang ksatria bernama Sir Aldren dari Ordo Perisai Perak menahan mereka seorang diri di puncak bukit dan dimakamkan sebagai pelindung abadi lembah. Sejak hari itu, warga percaya selama makam batu di atas bukit tetap damai, panen dan atap rumah mereka tak akan pernah jatuh.",
          en: "Greyrock Village is a quiet settlement of quarrymen and wheat farmers nestled in the northern mountain pass. Two centuries ago, orc raiders nearly burned it to ash—until Sir Aldren of the Order of the Silver Shield held the ridge alone and was entombed as the valley's eternal warden. Ever since, locals believe that so long as his hillside crypt rests in peace, their roofs and harvests will never fall.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Malam ini hujan musim gugur mengetuk jendela kayu Kedai Lentera Abu. Di dalam, api perapian meletup hangat, memantulkan cahaya keemasan pada gelas timah dan balok kayu tua. Aroma sup akar berbumbu thyme, roti gandum panggang, dan mantel wol basah memenuhi ruangan. Di dekat [[meja_bar|Meja Bar Bramwell]], beberapa penambang berbisik pelan sambil menatap keluar jendela ke arah bukit berkabut, sementara kalian duduk melingkari meja sudut—para petualang yang dipertemukan hujan malam dan kabar kerja lepas di perbatasan.",
          en: "Tonight autumn rain taps the timber panes of the Ash Lantern Inn. Inside, hearthfire crackles warmly across tin tankards and darkened rafters. The scents of thyme root stew, toasted barley bread, and damp wool fill the taproom. Near [[meja_bar|Bramwell's Bar Counter]], quarrymen murmur nervously while glancing out toward the misty ridge, as you gather around a corner table—adventurers brought together by the storm and rumors of frontier coin.",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "MOMEN PERKENALAN PARTY (5–10 menit): Minta tiap pemain menggambarkan penampilan karakter, alasan singgah di Desa Batu Kelabu, dan bagaimana mereka saling mengenal. Tawarkan tombol 'Buka Menu Kedai / Toko' bila mereka ingin memesan ale hangat atau membeli obor sebelum konflik dimulai.",
          en: "PARTY INTRO (5–10 min): Invite each player to describe their look, why they stopped in Greyrock, and how they know one another. Offer the 'Open Tavern / Village Shop' modal if they want warm ale or torches before trouble bursts in.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Tepat saat cangkir hangat menyentuh meja, pintu kayu kedai mendadak terhempas terbuka bersama angin dingin. Seorang wanita berambut perak dengan hiasan bunga emas di rambutnya—[[kepala_desa|Kepala Desa Mira]]—melangkah masuk dengan napas memburu, tangannya menggenggam erat [[surat_segel|Surat Bersegel Perak Retak]]. “Kalian para petualang yang baru tiba hari ini, bukan?” suaranya bergetar namun penuh wibawa. “Tengah malam tadi lonceng kapel berdentang sendiri tanpa penarik tali, gerbang Makam Sir Aldren terbuka, dan Toby si Penggali Kubur belum pulang sejak senja! Dua ratus keping emas menanti siapa pun yang menyingkap kebenarannya sebelum fajar!”",
          en: "Just as warm mugs touch the table, the oak tavern door bursts open on an icy gust. A silver-haired woman with a golden blossom tucked beside her braid—[[kepala_desa|Village Elder Mira]]—steps inside breathless, clutching a [[surat_segel|Cracked Silver-Sealed Letter]]. “You're the adventurers who rode in today, aren't you?” her voice trembles yet holds quiet authority. “At midnight the chapel bell tolled by itself, Sir Aldren's tomb unsealed, and Toby the Gravedigger never returned from dusk chores! Two hundred gold coins await whoever uncovers the truth before dawn!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Di pojok belakang kedai yang remang, seorang [[pemabuk_kedai|Pengelana Berjubah Basah]] mendadak menundukkan tudungnya saat Mira menyebut nama Sir Aldren—sepatunya berlumur lumpur merah bukit dan lilin ungu.",
          en: "In the shadowed rear booth, a [[pemabuk_kedai|Sodden Hooded Traveler]] quietly pulls his cowl lower when Mira mentions Sir Aldren—his boots carry red hill mud and flecks of purple wax.",
        },
      },
    ],
    dmTips: [
      { id: "Biarkan pemain mengobrol santai & belanja perbekalan dulu agar dunia desa terasa hidup.", en: "Let players roleplay and buy supplies first so Greyrock feels alive." },
      { id: "Bila ada Bard di party, dorong mereka menyanyikan balada di kedai untuk memancing gosip warga tanpa risiko tinggi.", en: "If a Bard is present, encourage a tavern ballad to loosen local tongues." },
    ],
    triggers: [
      {
        id: "meja_bar",
        phrase: { id: "Meja Bar Bramwell", en: "Bramwell's Bar Counter" },
        category: "npc",
        npcQuote: {
          id: "“Sup hangat 3 perak, ale 4 tembaga—dan kalau mau cerita hantu bukit makam, gratis!”",
          en: "“Hot stew's 3 silver, ale's 4 copper—and ghost stories from Barrow Hill are on the house!”",
        },
        contextHint: {
          id: "Bramwell tahu semua gosip desa; memesan minuman tidak perlu roll, tapi memancing info rahasia butuh pendekatan.",
          en: "Bramwell knows village gossip; buying a drink needs no roll, while drawing out deeper secrets takes tact.",
        },
        actions: [
          {
            id: "bar-pesan-minum",
            label: { id: "Pesan Ale Hangat & Ngobrol Santai", en: "Order Warm Ale & Chat Casually" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Bramwell menuangkan minuman hangat dan bercerita bahwa cahaya ungu aneh terlihat berkedip di bukit makam sejak dua malam lalu.",
              en: "Bramwell pours warm mugs and mentions eerie purple glimmers spotted up on Barrow Hill two nights running.",
            },
            onFailure: {
              id: "Bramwell tetap ramah melayani pesanan kalian.",
              en: "Bramwell cheerfully serves your order.",
            },
          },
          {
            id: "bar-bard-balada",
            label: { id: "Mainkan Balada Sir Aldren untuk Meluluhkan Kedai", en: "Perform a Ballad of Sir Aldren" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "performance",
            skillLabel: { id: "Performance", en: "Performance" },
            dc: 11,
            classTags: ["Bard"],
            onSuccess: {
              id: "Seluruh kedai bersorak—Bramwell mentraktir 1 ronde minuman gratis dan membisikkan bahwa tiga orang asing bermantel hitam membeli minyak lentera sore tadi.",
              en: "The taproom cheers—Bramwell buys a free round and whispers that three cloaked strangers bought lantern oil before dusk.",
            },
            onFailure: {
              id: "Lagu tetap menghangatkan suasana, meski warga masih terlalu tegang untuk berbagi nama.",
              en: "The tune lifts spirits, though patrons stay too tense to share specifics.",
            },
          },
        ],
      },
      {
        id: "kepala_desa",
        phrase: { id: "Kepala Desa Mira", en: "Village Elder Mira" },
        category: "npc",
        npcQuote: {
          id: "“Sir Aldren gugur demi lembah ini dua abad lalu—tak mungkin arwahnya murka tanpa ada tangan lancang yang mengusiknya!”",
          en: "“Sir Aldren gave his life for this valley two centuries ago—his spirit would never rise in anger unless someone profaned his rest!”",
        },
        contextHint: {
          id: "Pemimpin desa berambut perak yang cemas namun bijak; bisa dinegosiasi untuk uang muka.",
          en: "Anxious yet dignified silver-haired elder; can be persuaded for upfront aid.",
        },
        actions: [
          {
            id: "mira-bujuk",
            label: { id: "Minta Uang Muka & Ramuan Desa", en: "Request Advance Coin & Potions" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 11,
            onSuccess: {
              id: "Mira langsung menyerahkan 25 GP uang muka dan 2 Potion of Healing dari kas kapel desa.",
              en: "Mira hands over 25 GP upfront and 2 Potions of Healing from the chapel reserve.",
            },
            onFailure: {
              id: "Mira menggeleng sopan—kas desa menipis, ia hanya bisa membayar penuh 200 GP setelah makam tenang.",
              en: "Mira shakes her head gently—village funds are tight, promising the full 200 GP once the crypt rests.",
            },
          },
          {
            id: "mira-gelagat",
            label: { id: "Baca Kekhawatiran Tersembunyi Mira", en: "Read Mira's Hidden Worry" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "insight",
            skillLabel: { id: "Insight", en: "Insight" },
            dc: 10,
            onSuccess: {
              id: "Kalian sadar Mira takut Cawan Sumpah Sir Aldren di ruang dalam telah dicuri—pusaka yang menjaga sumpah damai sang ksatria.",
              en: "You realize Mira fears Sir Aldren's Oath Chalice was stolen—the relic binding his peaceful oath.",
            },
            onFailure: {
              id: "Mira tampak sungguh-sungguh cemas demi keselamatan Toby dan seluruh desa.",
              en: "Mira simply appears deeply worried for Toby and her villagers.",
            },
          },
          {
            id: "mira-cleric-sumpah",
            label: { id: "Ucapkan Doa Ordo Perisai Perak", en: "Speak a Blessing of the Silver Shield" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "religion",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            classTags: ["Cleric", "Paladin"],
            onSuccess: {
              id: "Mata Mira berkaca-kaca lega; ia langsung memberi kalian 1 botol Air Suci (Holy Water) peninggalan pendeta kapel tanpa perlu roll.",
              en: "Mira's eyes glisten with relief; she immediately gifts you 1 flask of Chapel Holy Water without a roll.",
            },
            onFailure: {
              id: "Mira menghargai niat suci kalian.",
              en: "Mira appreciates your sacred vow.",
            },
          },
        ],
      },
      {
        id: "surat_segel",
        phrase: { id: "Surat Bersegel Perak Retak", en: "Cracked Silver-Sealed Letter" },
        category: "object",
        contextHint: {
          id: "Dokumen tua kapel berisi riwayat Sir Aldren; segel lilin peraknya terbelah tak wajar.",
          en: "Old chapel parchment chronicling Sir Aldren; its silver wax seal fractured unnaturally.",
        },
        actions: [
          {
            id: "surat-sejarah",
            label: { id: "Telaah Lambang Ordo Perisai Perak", en: "Study the Silver Shield Crest" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "history",
            skillLabel: { id: "History", en: "History" },
            dc: 11,
            onSuccess: {
              id: "Ordo Perisai Perak menjunjung kehormatan—arwah ksatrianya selalu menghormati pihak yang mengembalikan pusakanya secara jujur.",
              en: "The Silver Shield prized honor above all—its spirits always respect those who return relics truthfully.",
            },
            onFailure: {
              id: "Tinta sejarahnya pudar; hanya nama 'Sir Aldren, Penjaga Lembah' yang jelas terbaca.",
              en: "The old ink has faded; only 'Sir Aldren, Warden of the Vale' remains legible.",
            },
          },
          {
            id: "surat-wizard-arcana",
            label: { id: "Bedah Residu Sihir pada Segel Retak", en: "Analyze Residual Magic on the Wax" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 10,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Kalian mengenali benang Necromancy pasar gelap—mantra pemecah segel ini pasti dirapal oleh pencuri makam yang membawa lilin ritual ungu.",
              en: "You recognize black-market Necromancy—this ward-breaker was cast by looters using purple ritual candles.",
            },
            onFailure: {
              id: "Sisa sihirnya terlalu lemah, hanya terasa dingin menggigit di ujung jari.",
              en: "The arcane trace is too faint, leaving only a cold tingle on your fingertips.",
            },
          },
        ],
      },
      {
        id: "pemabuk_kedai",
        phrase: { id: "Pengelana Berjubah Basah", en: "Sodden Hooded Traveler" },
        category: "clue",
        npcQuote: {
          id: "“Aku cuma pedagang garam yang kehujanan... jangan ikut campur urusan orang!”",
          en: "“I'm just a salt peddler caught in the rain... mind your own business!”",
        },
        contextHint: {
          id: "Pramuka bayaran komplotan Vexen yang tertinggal di desa untuk memantau reaksi warga.",
          en: "A nervous lookout left behind by Vexen's looter crew to watch village reaction.",
        },
        actions: [
          {
            id: "pengelana-intimidasi",
            label: { id: "Desak & Periksa Tas Berlumur Lilin Ungu", en: "Press Him About the Purple Wax" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "intimidation",
            skillLabel: { id: "Intimidation", en: "Intimidation" },
            dc: 12,
            onSuccess: {
              id: "Ia pucat lalu mengaku bosnya, Vexen, menyelinap ke makam lewat parit selatan untuk mencuri Cawan Sumpah—dan membuang Toby ke lorong dalam.",
              en: "He pales and confesses his boss Vexen slipped in through the south trench for the Oath Chalice—and tossed Toby into the inner hall.",
            },
            onFailure: {
              id: "Ia menjatuhkan gelas lalu kabur lewat pintu dapur ke tengah hujan, meninggalkan sepotong lilin ungu.",
              en: "He knocks over his mug and bolts out the kitchen door, dropping a stub of purple wax.",
            },
          },
          {
            id: "pengelana-rogue-sandi",
            label: { id: "Ajak Bicara dengan Sandi Pencuri (Thieves' Cant)", en: "Drop a Thieves' Cant Code Phrase" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "deception",
            skillLabel: { id: "Deception", en: "Deception" },
            dc: 10,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Mengira kalian sesama sindikat, ia santai membocorkan bahwa pintu besi makam berjebakan jarum beracun—lubang kuncinya aman bila ditekan ke kiri dulu.",
              en: "Assuming you're syndicate peers, he casually reveals the crypt's iron door has a poison-needle trap bypassed by pressing the keyhole left first.",
            },
            onFailure: {
              id: "Ia curiga logat sandi kalian berbeda, lalu buru-buru membayar minuman dan pergi.",
              en: "He senses your cant dialect is off, tosses copper on the table, and leaves fast.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 2: INVESTIGASI DESA & RUMOR WARGA
  // =========================================================================
  {
    id: "makam-act-2",
    chapterKey: "act2",
    actNumber: 2,
    actTitle: { id: "Babak 2 · Investigasi Desa", en: "Act 2 · Village Clues" },
    title: {
      id: "Jejak Hujan di Kapel Tua & Pondok Toby",
      en: "Rain Trails at the Old Chapel & Toby's Cottage",
    },
    locationName: { id: "Desa Batu Kelabu · Tengah Malam", en: "Greyrock Village · Midnight" },
    ambientMood: "village_rain",
    shopId: "kedai-batu-kelabu",
    objectives: [
      { id: "makam-2-kapel", label: { id: "Periksa menara lonceng Kapel Desa Batu Kelabu", en: "Inspect the Greyrock Chapel bell tower" } },
      { id: "makam-2-pondok", label: { id: "Telusuri Pondok Toby & temukan arah kepergiannya", en: "Search Toby's cottage for his trail" } },
      { id: "makam-2-pandai", label: { id: "Bicaralah dengan warga / pandai besi desa untuk perbekalan", en: "Speak with villagers or the smith for intel & gear" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Keluar dari kehangatan kedai, Desa Batu Kelabu diselimuti gerimis dingin dan kabut tipis yang merayap turun dari puncak bukit. Lentera-lentera minyak bergoyang pelan di serambi rumah kayu yang jendelanya rapat dikunci warga. Di ujung alun-alun batu, menara [[kapel_lonceng|Kapel Tua Perisai Perak]] menjulang gelap—suara dengung logam sisa dentangan tengah malam tadi masih terasa menggetarkan udara basah.",
          en: "Stepping out from the warm inn, Greyrock Village lies veiled in cold drizzle and mist creeping down from the ridge. Oil lanterns sway softly along shuttered timber porches. At the far end of the cobblestone square rises the [[kapel_lonceng|Old Chapel of the Silver Shield]]—the faint metallic hum of its midnight bell still lingering in the damp air.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Tak jauh dari pagar pemakaman desa berdiri [[pondok_toby|Pondok Kecil Toby si Penggali Kubur]]. Pintunya sedikit terbuka, diterangi lampu meja yang sumbunya hampir habis. Di samping bengkel pandai besi yang baranya masih merah menyala, [[pandai_besi|Dorn si Pandai Besi]] tengah mengasah kapak dengan wajah muram sementara dua anjing penjaganya terus menggonggong gelisah ke arah jalan setapak menuju bukit.",
          en: "Just beyond the churchyard fence stands [[pondok_toby|Toby the Gravedigger's Small Cottage]]. Its door sits ajar, lit by a dying desk lamp. Beside the nearby smithy whose coals still glow crimson, [[pandai_besi|Dorn the Blacksmith]] grimly whets a handaxe while his two hounds bark restlessly toward the muddy hill path.",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Fase Investigasi Bebas (15–20 menit): Biarkan pemain memilih urutan eksplorasi desa sebelum mendaki bukit. Setiap petunjuk yang ditemukan di sini memberi keuntungan taktis nyata di Babak 3–5 (jejak lentera hijau Toby, info kelemahan Undead, atau senjata perak darurat).",
          en: "Free Investigation Phase (15–20 min): Let players explore the village in any order before ascending the hill. Every clue found here grants tangible tactical benefits in Acts 3–5 (Toby's green lantern trail, undead lore, or silvered gear).",
        },
      },
    ],
    dmTips: [
      { id: "Bila pemain merasa bingung harus ke mana, arahkan mereka lewat gonggongan anjing Dorn yang mengendus bau lilin ungu di jalan bukit.", en: "If players hesitate, use Dorn's barking hounds sniffing purple candle wax along the hill road." },
      { id: "Gunakan momen ini agar pemain bisa membuka Menu Toko Desa sekali lagi sebelum meninggalkan pemukiman.", en: "Remind players they can open the Village Shop one last time before leaving town." },
    ],
    triggers: [
      {
        id: "kapel_lonceng",
        phrase: { id: "Kapel Tua Perisai Perak", en: "Old Chapel of the Silver Shield" },
        category: "clue",
        contextHint: {
          id: "Lonceng perunggu kapel berbunyi sendiri saat segel makam Sir Aldren di atas bukit dirusak.",
          en: "The bronze chapel bell tolled on its own the moment Sir Aldren's tomb ward broke.",
        },
        actions: [
          {
            id: "kapel-periksa",
            label: { id: "Periksa Tali Lonceng & Prasasti Altar", en: "Inspect the Bell Rope & Altar" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 11,
            onSuccess: {
              id: "Tali lonceng benar-benar kering tak tersentuh, namun di bawah altar terukir kalimat sumpah Sir Aldren: 'Bila Cawan kembali ke Batu, pedang akan tertidur.'",
              en: "The bell rope is untouched and dry, while beneath the altar is carved Aldren's oath: 'When the Chalice returns to Stone, the blade shall sleep.'",
            },
            onFailure: {
              id: "Lonceng memang bergetar oleh kekuatan gaib, tapi teks tua di altar terlalu tertutup lilin tua.",
              en: "The bell clearly rang supernaturally, though old wax obscures the altar engraving.",
            },
          },
          {
            id: "kapel-cleric-doa",
            label: { id: "Rasakan Aura Suci Lonceng Kapel", en: "Attune to the Chapel's Sacred Ward" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "religion",
            skillLabel: { id: "Religion", en: "Religion" },
            dc: 10,
            classTags: ["Cleric", "Paladin"],
            onSuccess: {
              id: "Kalian menangkap gema niat Sir Aldren: ia bukan membenci warga, melainkan memanggil bantuan agar pusakanya tidak jatuh ke tangan jahat—party mendapat +1 Inspiration!",
              en: "You sense Aldren's true intent: he isn't attacking the village, he's calling for champions to stop looters—the party gains Inspiration!",
            },
            onFailure: {
              id: "Aura suci dan nekromansi saling bertabrakan sehingga sulit dipilah.",
              en: "Sacred and necrotic echoes clash too loudly to separate clearly.",
            },
          },
        ],
      },
      {
        id: "pondok_toby",
        phrase: { id: "Pondok Kecil Toby si Penggali Kubur", en: "Toby the Gravedigger's Small Cottage" },
        category: "clue",
        contextHint: {
          id: "Meja Toby penuh catatan perawatan makam dan sketsa jalan pintas parit.",
          en: "Toby's desk holds crypt maintenance notes and a sketch of the drainage ditch.",
        },
        actions: [
          {
            id: "toby-geledah",
            label: { id: "Teliti Buku Catatan & Perlengkapan Toby", en: "Search Toby's Ledger & Gear" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 11,
            onSuccess: {
              id: "Kalian menemukan catatan bahwa Toby membawa lentera berkaca hijau dan menggambar celah parit selatan yang tembus ke samping gerbang makam.",
              en: "You find Toby's note confirming he carried a green-glass lantern and sketched a south drainage crack beside the tomb gate.",
            },
            onFailure: {
              id: "Kalian hanya tahu Toby pergi tergesa-gesa membawa sekop dan mantel hujan.",
              en: "You only confirm Toby rushed out carrying a shovel and rain cloak.",
            },
          },
          {
            id: "toby-ranger-jejak",
            label: { id: "Lacak Jejak Sepatu Toby di Lumpur Halaman", en: "Track Toby's Bootprints in the Mud" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "survival",
            skillLabel: { id: "Survival", en: "Survival" },
            dc: 10,
            classTags: ["Druid", "Ranger"],
            onSuccess: {
              id: "Kalian langsung membedakan jejak sepatu Toby yang diseret paksa dan melacak bau serigala liar yang berkumpul di lereng hutan.",
              en: "You cleanly spot where Toby was dragged off-trail and catch the scent of hungry wolves gathering along the wooded slope.",
            },
            onFailure: {
              id: "Hujan deras telah mengaburkan sebagian besar tapak di luar pagar pondok.",
              en: "Heavy rain has blurred most footprints past the cottage fence.",
            },
          },
        ],
      },
      {
        id: "pandai_besi",
        phrase: { id: "Dorn si Pandai Besi", en: "Dorn the Blacksmith" },
        category: "npc",
        npcQuote: {
          id: "“Baja biasa kadang cuma menggores tulang kering arwah tua—kalau kalian serius naik ke sana, dengarkan aku dulu.”",
          en: "“Plain iron barely scratches old restless bones—if you're serious about climbing up there, hear me out.”",
        },
        contextHint: {
          id: "Pandai besi tangguh yang menghormati petarung sejati; bisa meminjamkan minyak perak darurat.",
          en: "Gruff smith who respects true fighters; can lend temporary silver-dust oil.",
        },
        actions: [
          {
            id: "dorn-sapa",
            label: { id: "Tanyakan Kondisi Jalan Bukit & Cuaca", en: "Ask About the Hill Road" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Dorn memperingatkan bahwa lereng tengah licin berlumpur dan kawanan serigala gunung sering turun saat hujan deras.",
              en: "Dorn warns the mid-slope turns slick with mud and mountain wolves prowl down whenever storms hit.",
            },
            onFailure: {
              id: "Dorn memberi peringatan singkat soal jalur licin.",
              en: "Dorn gives a brief warning about the slick slope.",
            },
          },
          {
            id: "dorn-martial-minyak",
            label: { id: "Uji Bilah & Minta Minyak Pelapis Perak", en: "Talk Steel & Ask for Silver Sheen Oil" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 11,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Terkesan oleh kuda-kuda dan pegangan senjata kalian, Dorn memberikan 1 botol Minyak Debu Perak gratis (1 senjata jadi Silvered selama 1 jam).",
              en: "Impressed by your stance and grip, Dorn gifts 1 vial of Silver-Dust Oil free (silvers 1 weapon for 1 hour).",
            },
            onFailure: {
              id: "Dorn tertawa pelan namun tetap menjualnya dengan harga 10 GP jika kalian mau.",
              en: "Dorn chuckles gruffly and offers to sell the vial for 10 GP instead.",
            },
          },
          {
            id: "dorn-bujuk",
            label: { id: "Bujuk Dorn Meminjamkan Perlengkapan", en: "Persuade Dorn to Lend Gear" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 13,
            onSuccess: {
              id: "Dorn menghela napas lalu meminjamkan 2 obor tahan hujan dan 1 linggis besi untuk kalian pakai di makam.",
              en: "Dorn sighs and lends 2 stormproof torches and an iron crowbar for the crypt.",
            },
            onFailure: {
              id: "Dorn menolak meminjamkan alat bengkelnya secara cuma-cuma.",
              en: "Dorn refuses to part with his forge tools for free.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 3: PERJALANAN & RINTANGAN ALAM / SATWA
  // =========================================================================
  {
    id: "makam-act-3",
    chapterKey: "act3",
    actNumber: 3,
    actTitle: { id: "Babak 3 · Perjalanan Bukit", en: "Act 3 · Hill Ascent" },
    title: {
      id: "Jalur Kabut Pinus & Kawanan Serigala Kelabu",
      en: "Misty Pine Trail & the Greyrock Wolf Pack",
    },
    locationName: { id: "Lereng Hutan Pinus Bukit Makam", en: "Barrow Hill Pine Slope" },
    ambientMood: "wilderness_night",
    objectives: [
      { id: "makam-3-lereng", label: { id: "Lewati tanah longsor berlumpur di jalur pendakian", en: "Cross the rain-slicked mudslide slope" } },
      { id: "makam-3-serigala", label: { id: "Atasi kawanan Serigala Bukit (tenangkan, hindari, atau hadapi)", en: "Handle the Barrow Wolves (calm, bypass, or fight)" } },
      { id: "makam-3-lentera", label: { id: "Temukan pecahan kaca hijau lentera Toby di semak", en: "Recover Toby's green lantern glass in the brush" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Jalan setapak batu tua berkelok naik menembus hutan pinus hitam yang batangnya basah berkilau diterpa hujan. Angin pegunungan menderu di antara cabang-cabang tinggi, membawa bau tanah basah, getah pinus, dan aroma tajam ozon dari arah puncak. Di separuh pendakian, arus hujan telah melongsorkan sebagian jalan menjadi [[lereng_longsor|Tebing Lumpur Licin]] di tepi jurang sempit setinggi tiga puluh kaki.",
          en: "The old stone footpath winds upward through black pines glistening in the rain. Mountain wind howls through high boughs, carrying the smell of wet loam, pine resin, and a faint ozone chill from the crest. Halfway up, storm runoff has washed away part of the road into a [[lereng_longsor|Slick Mudslide Ledge]] skirting a thirty-foot ravine.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Tepat di balik tikungan batu berlumut setelah longsoran, cahaya obor kalian memantul pada tiga pasang mata kuning keemasan. [[serigala_bukit|Tiga Serigala Gunung Kelabu]] merendahkan tubuh di tengah jalan dengan bulu tengkuk tegak—bukan sekadar lapar, melainkan gelisah dan terpojok oleh aura dingin tak wajar yang mengalir turun dari puncak makam. Di antara semak pakis di dekat cakar mereka, berkilau sebuah [[pecahan_lentera|Pecahan Kaca Hijau & Tali Sekop]].",
          en: "Just beyond the mossy bend past the slide, your torchlight catches three pairs of amber eyes. [[serigala_bukit|Three Grey Mountain Wolves]] crouch across the trail with hackles raised—not merely hungry, but spooked and cornered by the unnatural cold spilling down from the tomb crest. Nestled in the ferns beside their paws glints a [[pecahan_lentera|Shard of Green Lantern Glass & Shovel Strap]].",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Elemen satwa liar & rintangan alam ini selalu ada apa pun komposisi party. Party tanpa Druid/Ranger tetap bisa menakuti, melempar rations, menyelinap, atau bertarung (3× Wolf). Jika ada Druid/Ranger, mereka bisa menenangkan alfa serigala dan bahkan membiarkannya memandu jalan pintas!",
          en: "This wildlife & terrain beat always occurs regardless of party makeup. Parties without a Druid/Ranger can intimidate, toss rations, sneak, or fight (3× Wolf). A Druid/Ranger can calm the pack alpha and earn a safe ridge shortcut!",
        },
      },
    ],
    dmTips: [
      { id: "Bila pemain melempar Rations (dari Toko Desa!), beri mereka Advantage pada cek Animal Handling atau lewati serigala tanpa pertarungan!", en: "If players toss Rations bought at the Village Shop, grant Advantage on Animal Handling or let them bypass peacefully!" },
    ],
    triggers: [
      {
        id: "lereng_longsor",
        phrase: { id: "Tebing Lumpur Licin", en: "Slick Mudslide Ledge" },
        category: "obstacle",
        contextHint: {
          id: "Jalur sempit licin berlumpur; tali rami membantu pengamanan party.",
          en: "Narrow muddy slide; hempen rope helps secure the party.",
        },
        actions: [
          {
            id: "lereng-panjat",
            label: { id: "Ikat Tali & Melintas Hati-Hati", en: "Rig Rope & Cross Carefully" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "acrobatics",
            skillLabel: { id: "Acrobatics", en: "Acrobatics" },
            dc: 11,
            onSuccess: {
              id: "Seluruh party menyeberangi lumpur licin tanpa tergelincir dan tetap menjaga obor menyala.",
              en: "The entire party crosses the slick mud without slipping and keeps torches lit.",
            },
            onFailure: {
              id: "Satu karakter tergelincir ke tebing bawah (1d4 bludgeoning damage) sebelum berhasil ditarik rekan lain.",
              en: "One hero slides down the bank (1d4 bludgeoning damage) before allies haul them back up.",
            },
          },
          {
            id: "lereng-martial-tahan",
            label: { id: "Tancapkan Pijakan & Angkat Rekan Satu per Satu", en: "Brace Footholds & Haul Allies Across" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 10,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Dengan tumpuan kaki kokoh, kalian menjadi jangkar hidup sehingga seluruh party melintas aman tanpa perlu roll tambahan.",
              en: "Planting a rock-solid stance, you anchor the whole party safely across with no extra rolls needed.",
            },
            onFailure: {
              id: "Lumpur sedikit amblas; kalian tetap menyeberang namun baju basah kuyup dan suara batu jatuh menarik perhatian serigala.",
              en: "The bank shifts; everyone crosses safely, but falling stones alert the wolves ahead.",
            },
          },
        ],
      },
      {
        id: "serigala_bukit",
        phrase: { id: "Tiga Serigala Gunung Kelabu", en: "Three Grey Mountain Wolves" },
        category: "obstacle",
        contextHint: {
          id: "Satwa liar yang panik oleh aura makam—bisa ditenangkan, diusir api/suara, atau dilawan.",
          en: "Wild beasts rattled by crypt chill—can be calmed, driven off with fire, or fought.",
        },
        actions: [
          {
            id: "serigala-usir",
            label: { id: "Ayunkan Obor & Gertak Kawanan Serigala", en: "Brandish Fire & Intimidate the Pack" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "intimidation",
            skillLabel: { id: "Intimidation", en: "Intimidation" },
            dc: 12,
            onSuccess: {
              id: "Alfa serigala mendengking mundur ke semak pinus, membuka jalan tanpa setetes darah pun.",
              en: "The alpha yelps and retreats into the pines, clearing the trail without bloodshed.",
            },
            onFailure: {
              id: "Serigala merasa terpojok dan menerjang! (Mulai pertempuran cepat melawan 3× Wolf atau lempar daging untuk mengalihkan).",
              en: "Cornered, the wolves lunge! (Start a quick skirmish vs 3× Wolf or toss rations to distract them).",
            },
          },
          {
            id: "serigala-hewan",
            label: { id: "Tenangkan dengan Rations / Gerakan Pelan", en: "Calm Them Slowly with Food" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "animal_handling",
            skillLabel: { id: "Animal Handling", en: "Animal Handling" },
            dc: 12,
            onSuccess: {
              id: "Serigala menerima potongan daging kering lalu menyingkir tenang ke sisi hutan.",
              en: "The wolves accept the dried meat and pad quietly off into the treeline.",
            },
            onFailure: {
              id: "Alfa serigala tetap menggeram curiga dan memaksa kalian mencari jalan memutar atau bertarung.",
              en: "The alpha keeps snarling suspiciously, forcing a detour or fight.",
            },
          },
          {
            id: "serigala-druid-bicara",
            label: { id: "Tenangkan Roh Alam & Baca Ketakutan Alfa", en: "Soothe the Pack Alpha's Fear" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "animal_handling",
            skillLabel: { id: "Animal Handling", en: "Animal Handling" },
            dc: 9,
            classTags: ["Druid", "Ranger"],
            onSuccess: {
              id: "Alfa serigala langsung menunduk tenang dan menuntun kalian lewat celah batu kering bebas kabut langsung menuju Gerbang Makam (tanpa kehujanan & langsung tiba dengan posisi unggul!).",
              en: "The alpha bows calmly and leads you along a dry hidden ridge path right above the Barrow Gate (arriving with high ground!).",
            },
            onFailure: {
              id: "Aura makam terlalu dingin; serigala tidak menyerang namun berlari kabur menuruni bukit.",
              en: "The crypt's chill rattles them too deeply; they won't attack, but bolt downhill.",
            },
          },
        ],
      },
      {
        id: "pecahan_lentera",
        phrase: { id: "Pecahan Kaca Hijau & Tali Sekop", en: "Shard of Green Lantern Glass & Shovel Strap" },
        category: "clue",
        contextHint: {
          id: "Bukti sahih bahwa Toby disergap di jalur ini sebelum diseret masuk ke makam.",
          en: "Proof Toby was ambushed here before being dragged toward the crypt.",
        },
        actions: [
          {
            id: "lentera-teliti",
            label: { id: "Periksa Bekas Seretan & Sisa Minyak", en: "Inspect Drag Marks & Oil Drops" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "survival",
            skillLabel: { id: "Survival", en: "Survival" },
            dc: 11,
            onSuccess: {
              id: "Toby masih hidup saat diseret! Dua pasang sepatu berat membawanya ke gerbang utama, sementara satu orang lain memanjat celah parit.",
              en: "Toby was alive when dragged! Two heavy-booted men hauled him to the main gate while a third slipped through the drain.",
            },
            onFailure: {
              id: "Kaca hijau jelas milik Toby, mengarah lurus naik menuju puncak bukit.",
              en: "The green glass is clearly Toby's, pointing straight up to the hilltop.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 4: GERBANG MAKAM & TEKA-TEKI PRASASTI (KNIGHT PENJAGA GARAN)
  // =========================================================================
  {
    id: "makam-act-4",
    chapterKey: "act4",
    actNumber: 4,
    actTitle: { id: "Babak 4 · Gerbang Makam", en: "Act 4 · Barrow Gate" },
    title: {
      id: "Penjaga Bertopeng Baja & Prasasti Perisai Perak",
      en: "The Masked Gate Warden & Silver Shield Riddle",
    },
    locationName: { id: "Gerbang Makam Lembah Kelabu", en: "Greyrock Barrow Gate" },
    ambientMood: "crypt_cavern",
    objectives: [
      { id: "makam-4-garan", label: { id: "Temui Garan si Ksatria Penjaga Gerbang & dapatkan kunci lorong", en: "Speak with Masked Watchman Garan & obtain the passage key" } },
      { id: "makam-4-prasasti", label: { id: "Pecahkan Prasasti Perisai Retak untuk membuka kunci sihir luar", en: "Solve the Cracked Shield Inscription to unseal the outer ward" } },
      { id: "makam-4-jejak", label: { id: "Tentukan jalur masuk (gerbang utama atau celah parit selatan)", en: "Choose your entry route (main gate or south drain)" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Puncak bukit membuka pemandangan sebuah gapura batu kuno yang dilingkupi lumut perak dan akar pohon ek tua. Dua pilar granit raksasa menopang pahatan pedang patah yang di bawahnya terukir [[prasasti_perisai|Prasasti Perisai Retak]]. Kabut biru dingin mengalir perlahan keluar dari celah pintu batu yang terbuka setengah, membawa bau tanah makam dan sedikit harum kemenyan ungu.",
          en: "The hilltop opens onto an ancient stone archway draped in silver moss and gnarled oak roots. Twin granite pillars frame a carved broken sword above the [[prasasti_perisai|Cracked Shield Inscription]]. Chill pale-blue mist seeps from the half-open tomb doors, carrying grave loam and a faint whiff of violet incense.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Di samping obor penjaga yang nyaris padam, berdiri sesosok prajurit veteran berjubah kuning keemasan mengenakan topeng helm baja berhias perak-hijau—[[penjaga_gerbang|Garan si Ksatria Penjaga Gerbang]]. Tombak besinya terangkat sigap saat kalian mendekat, mata hijaunya berkilat tajam dari balik celah visor. “Berhenti di garis batu!” suaranya menggema berat dari balik topeng baja. “Adikku Toby hilang di dalam sana dan gerbang ini berbau sihir busuk! Buktikan kalian datang bukan untuk menjarah tulang Sir Aldren!”",
          en: "Beside a sputtering braziers stands a veteran sentinel in an amber-gold cloak wearing a forged steel knight visor trimmed in teal and gold—[[penjaga_gerbang|Garan the Masked Gate Knight]]. His iron halberd snaps up as you approach, one sharp green eye gleaming behind the slit. “Halt at the boundary stone!” his voice booms through the steel mask. “My brother Toby vanished inside and foul magic reeks from that hall! Prove you aren't here to loot Sir Aldren's bones!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Garan adalah kakak kandung Toby sekaligus penjaga turun-temurun gerbang makam. Tunjukkan Surat Segel Mira atau pecahan kaca lentera Toby untuk langsung meluluhkan curiganya. Di tangga batu di belakangnya tampak [[jejak_lumpur|Jejak Lilin Ungu & Celah Parit Selatan]].",
          en: "Garan is Toby's older brother and sworn gate warden. Showing Mira's letter or Toby's green lantern glass melts his suspicion instantly. On the flagstones behind him lie [[jejak_lumpur|Purple Wax Footprints & the South Drain Crack]].",
        },
      },
    ],
    dmTips: [
      { id: "Garan tidak ingin bertarung dengan petualang baik—bila pemain menunjukkan bukti dari Mira/Toby, berikan kunci lorong dan informasi denah makam.", en: "Garan doesn't want to fight good heroes—if they show Mira's letter or Toby's shard, he hands over the key and crypt layout." },
    ],
    triggers: [
      {
        id: "penjaga_gerbang",
        phrase: { id: "Garan si Ksatria Penjaga Gerbang", en: "Garan the Masked Gate Knight" },
        category: "npc",
        npcQuote: {
          id: "“Demi sumpah topeng bajaku—bawa pulang Toby hidup-hidup, dan seluruh isi gudang penjaga boleh kalian pakai!”",
          en: "“By my iron mask's oath—bring Toby back alive, and every supply in my watch-chest is yours!”",
        },
        contextHint: {
          id: "Ksatria veteran bertopeng baja; sangat protektif terhadap adiknya Toby.",
          en: "Masked steel veteran guard; fiercely protective of his brother Toby.",
        },
        actions: [
          {
            id: "garan-tunjuk-surat",
            label: { id: "Tunjukkan Surat Mira & Pecahan Lentera Toby", en: "Show Mira's Letter & Toby's Shard" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Garan langsung menurunkan tombaknya, menyerahkan Kunci Besi Gerbang Luar, dan menjelaskan bahwa ruang dalam punya dua jalur: lorong relik & kapel bawah.",
              en: "Garan immediately lowers his halberd, hands over the Outer Iron Key, and explains the crypt splits into the reliquary and lower chapel.",
            },
            onFailure: {
              id: "Garan tetap membuka jalan dengan pengawasan ketat.",
              en: "Garan lets you pass while watching closely.",
            },
          },
          {
            id: "garan-persuasi",
            label: { id: "Yakinkan Garan untuk Memberi Perbekalan Cadangan", en: "Persuade Garan for Reserve Gear" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 12,
            onSuccess: {
              id: "Garan membuka peti penjaganya dan menyerahkan 1 Potion of Healing serta 3 obor cadangan untuk menyelamatkan Toby.",
              en: "Garan unlocks his watch-chest and hands you 1 Potion of Healing and 3 spare torches to save Toby.",
            },
            onFailure: {
              id: "Garan hanya memberi Kunci Besi dan berjanji menjaga pintu belakang agar pencuri tak bisa kabur.",
              en: "Garan gives only the Iron Key and vows to guard the exit so no looter escapes.",
            },
          },
          {
            id: "garan-martial-salam",
            label: { id: "Berikan Hormat Prajurit & Evaluasi Luka Pertarungan", en: "Give a Soldier's Salute & Assess the Skirmish" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "insight",
            skillLabel: { id: "Insight", en: "Insight" },
            dc: 10,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Garan menghormati disiplin kalian dan membocorkan pola gerakan Skeleton penjaga di lorong pertama—party mendapat Advantage pada Initiative di Babak 5!",
              en: "Garan respects your martial discipline and details how the sentry skeletons patrol ahead—party gains Advantage on Initiative in Act 5!",
            },
            onFailure: {
              id: "Garan mengangguk hormat namun mengaku hanya sempat melihat bayangan mereka sebentar.",
              en: "Garan nods respectfully but admits he only glimpsed them briefly in the fog.",
            },
          },
        ],
      },
      {
        id: "prasasti_perisai",
        phrase: { id: "Prasasti Perisai Retak", en: "Cracked Shield Inscription" },
        category: "object",
        contextHint: {
          id: "Teka-teki rune Ordo Perisai Perak yang mengendalikan jebakan lantai di ambang pintu.",
          en: "Silver Shield rune riddle controlling a floor-dart ward inside the threshold.",
        },
        actions: [
          {
            id: "prasasti-pecahkan",
            label: { id: "Terjemahkan Teka-Teki Pedang & Perisai", en: "Solve the Sword & Shield Riddle" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 12,
            onSuccess: {
              id: "Menekan ukiran perisai sebelum pedang mematikan jebakan anak panah di lorong masuk dengan bunyi klik lembut!",
              en: "Pressing the shield relief before the sword disarms the entryway dart ward with a soft stone click!",
            },
            onFailure: {
              id: "Rune berkedip merah sebentar—jebakan di ambang pintu tetap aktif (DEX Save DC 12 atau 1d6 piercing saat melangkah masuk).",
              en: "The runes flash dull red—the threshold ward stays armed (DEX Save DC 12 or 1d6 piercing upon entering).",
            },
          },
          {
            id: "prasasti-arcane-dispell",
            label: { id: "Putus Aliran Sihir Prasasti Secara Presisi", en: "Unweave the Ward's Arcane Thread" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 10,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Kalian menonaktifkan jebakan sekaligus menyerap gema pelindung kuno—1 karakter pilihan mendapat +5 Temporary HP!",
              en: "You cleanly disarm the trap and siphon the ancient ward's blessing—1 chosen ally gains +5 Temporary HP!",
            },
            onFailure: {
              id: "Benang sihir terputus kasar; jebakan padam tapi suara dentang keras menggema ke dalam lorong.",
              en: "The weave snaps loudly; the trap dies, but an echo warns foes deeper inside.",
            },
          },
        ],
      },
      {
        id: "jejak_lumpur",
        phrase: { id: "Jejak Lilin Ungu & Celah Parit Selatan", en: "Purple Wax Footprints & the South Drain Crack" },
        category: "clue",
        contextHint: {
          id: "Jalur sempit samping yang dipakai Vexen untuk menyelinap melewati kunci luar.",
          en: "Narrow side passage Vexen used to bypass the outer lock.",
        },
        actions: [
          {
            id: "jejak-selidik",
            label: { id: "Lacak Jumlah Penyusup di Tangga", en: "Count the Intruders' Footprints" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "survival",
            skillLabel: { id: "Survival", en: "Survival" },
            dc: 11,
            onSuccess: {
              id: "Tiga orang masuk lebih dulu: satu pemimpin bertubuh ramping (Vexen) dan dua bandit bersenjata belati—salah satunya membawa karung berat.",
              en: "Three entered ahead: one slender leader (Vexen) and two dagger-armed thugs—one lugging a heavy sack.",
            },
            onFailure: {
              id: "Hanya terlihat beberapa pasang sepatu berlumpur mengarah turun ke kegelapan.",
              en: "Only a muddle of muddy bootprints leads down into the dark.",
            },
          },
          {
            id: "jejak-rogue-parit",
            label: { id: "Intai Lewat Celah Parit Selatan Secara Senyap", en: "Scout Silently Through the South Drain" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "stealth",
            skillLabel: { id: "Stealth", en: "Stealth" },
            dc: 11,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Kalian mengintip langsung ke Kapel Bawah dan melihat posisi Vexen serta tempat Toby diikat—party mendapat Surprise Round di Babak 5!",
              en: "You peek directly into the Lower Chapel, spotting Vexen and tied-up Toby—granting a Surprise Round in Act 5!",
            },
            onFailure: {
              id: "Kerikil parit bergulir jatuh—kalian sempat mundur sebelum terlihat, namun Vexen menjadi lebih waspada.",
              en: "Loose gravel clatters down—you pull back unseen, though Vexen grows alert.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 5: LORONG RELIK, LORE MONSTER & MINI-BOSS VEXEN
  // =========================================================================
  {
    id: "makam-act-5",
    chapterKey: "act5",
    actNumber: 5,
    actTitle: { id: "Babak 5 · Lorong & Vexen", en: "Act 5 · Reliquary & Vexen" },
    title: {
      id: "Lorong Relik Terkutuk & Komplotan Lilin Ungu",
      en: "The Cursed Reliquary & the Purple Wax Crew",
    },
    locationName: { id: "Lorong Relik & Kapel Bawah Tanah", en: "Sunken Reliquary & Lower Chapel" },
    ambientMood: "crypt_cavern",
    linkedEncounterName: {
      id: "Kapel Bawah: Vexen & Komplotan Pencuri Makam",
      en: "Lower Chapel: Vexen & the Tomb Raiders",
    },
    objectives: [
      { id: "makam-5-pintu", label: { id: "Buka Pintu Besi Berjebakan menuju Kapel Bawah", en: "Open the trapped Iron Door to the Lower Chapel" } },
      { id: "makam-5-altar", label: { id: "Periksa Altar Terkutuk & pelajari asal-usul bangkitnya Undead", en: "Inspect the Cursed Altar & learn why the Undead rose" } },
      { id: "makam-5-vexen", label: { id: "Hadapi Vexen, selamatkan Toby, & rebut Cawan Sumpah", en: "Confront Vexen, rescue Toby, & reclaim the Oath Chalice" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Udara di dalam Lorong Relik terasa sedingin ruang es. Dinding batu kapur berjajar relung-relung kecil berisi perisai tua berkarat milik para pengawal Sir Aldren—sebagian tulang mereka kini berserakan aneh seolah baru saja bangkit dan bergerak. Di ujung koridor berdiri [[pintu_besi|Pintu Besi Berukir Tombak]] yang terkunci rapat, sementara di sisi kanan sebuah [[altar_terkutuk|Altar Batu Berlumur Lilin Ungu]] mendesis pelan mengeluarkan asap gelap.",
          en: "The Sunken Reliquary feels as cold as an ice cellar. Limestone walls hold rusted shields of Sir Aldren's fallen squires—several bone piles scattered oddly as though recently animated. At corridor's end stands a locked [[pintu_besi|Spear-Etched Iron Door]], while to the right a [[altar_terkutuk|Purple-Waxed Cursed Altar]] hisses faintly with dark smoke.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Di balik pintu besi terhampar Kapel Bawah Tanah yang diterangi belasan lilin ungu. Di dekat pilar batu, Toby si Penggali Kubur duduk terikat tali rami dengan kening memar namun masih sadar. Berdiri di depan peti terbuka adalah [[vexen_pencuri|Vexen si Pencuri Makam]], pria kurus bermantel kulit hitam dengan belati melengkung dan seringai licik. Di tangannya berkilau [[cawan_sumpah|Cawan Sumpah Perak Sir Aldren]] yang menyala biru pucat—sementara dua tengkorak penjaga gemetar bangkit dari bayangan akibat ritual sembarangannya!",
          en: "Beyond the iron door opens the Lower Chapel, lit by a dozen purple candles. Against a stone pillar sits Toby the Gravedigger, bound with hemp rope and bruised yet awake. Standing before an open reliquary stands [[vexen_pencuri|Vexen the Tomb Raider]], a wiry man in black leather with a curved dagger and slick grin. In his hand gleams [[cawan_sumpah|Sir Aldren's Silver Oath Chalice]] glowing pale blue—while two skeletal wardens rattle awake from the shadows, stirred by his reckless ritual!",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "LORE MONSTER: Skeleton di sini bukan bawahan Vexen—mereka adalah pengawal Ordo Perisai Perak yang bangkit otomatis karena Cawan Sumpah dicabut paksa dari altar. Bila party merebut Cawan atau mengalahkan Vexen, Toby langsung berteriak bahwa ruang terdalam (Sarkofagus Sir Aldren) sudah terbuka!",
          en: "MONSTER LORE: The skeletons aren't loyal to Vexen—they are Silver Shield squires roused automatically when the Oath Chalice was torn off its dais. Once Vexen falls or yields, Toby warns that Sir Aldren's inner Sarcophagus Vault has already unsealed!",
        },
      },
    ],
    dmTips: [
      { id: "Buka halaman /combat untuk menjalankan encounter Vexen + 2 Bandit/Skeleton. Setelah menang, sarankan DM klik 'Short Rest' sebelum masuk Ruang Boss!", en: "Open /combat for Vexen + 2 Bandits/Skeletons. Afterward, offer a quick 1-click Short Rest before the Boss Vault!" },
    ],
    triggers: [
      {
        id: "pintu_besi",
        phrase: { id: "Pintu Besi Berukir Tombak", en: "Spear-Etched Iron Door" },
        category: "obstacle",
        contextHint: {
          id: "Terkunci dari dalam dengan jarum beracun kecil di lubang kunci.",
          en: "Locked from inside with a tiny poison needle rigged inside the keyhole.",
        },
        actions: [
          {
            id: "pintu-dobrak",
            label: { id: "Dobrak Pintu Besi dengan Tenaga Penuh", en: "Force Open the Iron Door" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 13,
            onSuccess: {
              id: "Engsel berkarat pecah terbuka; jarum jebakan terpental hancur, meski suara keras membuat Vexen menoleh.",
              en: "Rusted hinges snap open and ruin the needle trap, though the bang alerts Vexen.",
            },
            onFailure: {
              id: "Pintu bergeming dan pegas jarum menyambar tangan (CON Save DC 11 atau 1d4 poison damage).",
              en: "The door holds firm and the needle springs (CON Save DC 11 or 1d4 poison damage).",
            },
          },
          {
            id: "pintu-rogue-bobol",
            label: { id: "Jinakkan Jarum & Bobol Kunci Tanpa Suara", en: "Disarm Needle & Pick Lock Silently" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "sleight_of_hand",
            skillLabel: { id: "Sleight of Hand", en: "Sleight of Hand" },
            dc: 11,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Kunci terbuka mulus tanpa bunyi—kalian mengamankan 1 botol racun lemah dari jarumnya dan masuk tanpa ketahuan Vexen!",
              en: "The lock clicks open silently—you even harvest 1 vial of weak poison and slip inside unnoticed!",
            },
            onFailure: {
              id: "Kait sedikit meleset dan jarum menyengat jari (1d4 poison), namun kunci tetap terbuka.",
              en: "The pick slips and the needle nicks you (1d4 poison), though the lock still gives way.",
            },
          },
        ],
      },
      {
        id: "altar_terkutuk",
        phrase: { id: "Altar Batu Berlumur Lilin Ungu", en: "Purple-Waxed Cursed Altar" },
        category: "object",
        contextHint: {
          id: "Lilin ritual Vexen memancarkan energi nekromansi yang membuat Undead di sekitar lebih kuat (+2 serangan).",
          en: "Vexen's purple candles radiate necrotic mist empowering nearby Undead (+2 to hit).",
        },
        actions: [
          {
            id: "altar-padamkan",
            label: { id: "Sapu Lilin & Hancurkan Lingkaran Garam", en: "Sweep Candles & Break the Salt Circle" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 12,
            onSuccess: {
              id: "Asap ungu buyar seketika; seluruh Skeleton kehilangan bonus nekromansi mereka!",
              en: "Violet smoke dissipates instantly; all skeletons lose their necrotic empowerment!",
            },
            onFailure: {
              id: "Ledakan energi gelap kecil menyambar (1d4 necrotic), meski lilin akhirnya padam.",
              en: "A small dark backlash stings you (1d4 necrotic), though the candles still go out.",
            },
          },
          {
            id: "altar-cleric-sucikan",
            label: { id: "Sucikan Altar dengan Doa Pemurnian", en: "Purify the Altar with Sacred Prayer" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "religion",
            skillLabel: { id: "Religion", en: "Religion" },
            dc: 10,
            classTags: ["Cleric", "Paladin"],
            onSuccess: {
              id: "Cahaya emas membasuh altar; seluruh Skeleton di Kapel Bawah langsung lemah (Disadvantage serangan pada ronde 1) dan party pulih +3 HP!",
              en: "Golden light washes the altar; skeletons suffer Disadvantage on Round 1 attacks and the party heals +3 HP!",
            },
            onFailure: {
              id: "Doa tetap memadamkan lilin ungu tanpa menimbulkan ledakan balik.",
              en: "Your prayer safely snuffs the purple candles with no backlash.",
            },
          },
        ],
      },
      {
        id: "vexen_pencuri",
        phrase: { id: "Vexen si Pencuri Makam", en: "Vexen the Tomb Raider" },
        category: "boss",
        npcQuote: {
          id: "“Tenang dulu, pahlawan! Cawan ini bernilai lima ratus emas di pasar gelap—bagaimana kalau kita bagi dua dan lupakan ksatria mati itu?”",
          en: "“Easy there, heroes! This goblet fetches five hundred gold on the black market—split it with me and let the dead knight rot?”",
        },
        contextHint: {
          id: "MINI-BOSS licik yang lebih suka menipu atau kabur daripada mati konyol.",
          en: "Sly MINI-BOSS who prefers bluffing or fleeing over dying.",
        },
        actions: [
          {
            id: "vexen-gertak",
            label: { id: "Gertak Vexen Agar Menyerahkan Cawan & Toby", en: "Intimidate Vexen to Drop the Chalice" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "intimidation",
            skillLabel: { id: "Intimidation", en: "Intimidation" },
            dc: 13,
            onSuccess: {
              id: "Nyali Vexen ciut melihat Skeleton mulai mengepungnya; ia melempar Cawan Sumpah ke lantai dan kabur atau menyerah tanpa duel!",
              en: "Vexen loses his nerve as skeletons close in; he drops the Oath Chalice and surrenders without bloodshed!",
            },
            onFailure: {
              id: "Vexen menyeringai dan menghunus belati beracun—pertarungan MINI-BOSS dimulai di /combat!",
              en: "Vexen smirks and draws his poisoned dagger—MINI-BOSS combat begins in /combat!",
            },
          },
          {
            id: "vexen-bard-adu-domba",
            label: { id: "Provokasi Anak Buah Vexen Soal Pembagian Harta", en: "Sow Doubt Among Vexen's Thugs" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "deception",
            skillLabel: { id: "Deception", en: "Deception" },
            dc: 11,
            classTags: ["Bard"],
            onSuccess: {
              id: "Satu anak buah Vexen sadar bosnya berniat lari membawa Cawan sendirian lalu langsung kabur keluar kapel—mengurangi musuh di combat!",
              en: "One of Vexen's thugs realizes his boss plans to bolt alone and flees the chapel—thinning the encounter!",
            },
            onFailure: {
              id: "Vexen tertawa mengejek dan memerintahkan serangan serentak!",
              en: "Vexen laughs off the bluff and orders an immediate attack!",
            },
          },
        ],
      },
      {
        id: "cawan_sumpah",
        phrase: { id: "Cawan Sumpah Perak Sir Aldren", en: "Sir Aldren's Silver Oath Chalice" },
        category: "object",
        contextHint: {
          id: "Artefak kunci! Mengembalikannya ke Altar Perisai di Babak 6 adalah kunci perdamaian Sir Aldren.",
          en: "Key artifact! Returning it to the Shield Altar in Act 6 calms Sir Aldren.",
        },
        actions: [
          {
            id: "cawan-ambil",
            label: { id: "Amankan Cawan Sumpah & Bebaskan Toby", en: "Secure the Oath Chalice & Free Toby" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Toby terbebas dan membisikkan bahwa Cawan terasa hangat seperti jantung berdetak—arahkannya ke Altar Perisai di ruang sarkofagus.",
              en: "Toby is freed and whispers the Chalice hums like a living heartbeat—place it upon the Shield Altar in the vault.",
            },
            onFailure: {
              id: "Cawan aman di tangan party.",
              en: "The Chalice is safely in party hands.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 6: KLIMAKS BOSS SIR ALDREN & EPILOG FAJAR
  // =========================================================================
  {
    id: "makam-act-6",
    chapterKey: "act6",
    actNumber: 6,
    actTitle: { id: "Babak 6 · Boss & Epilog", en: "Act 6 · Boss & Epilogue" },
    title: {
      id: "Sarkofagus Ksatria Hampa & Fajar Batu Kelabu",
      en: "Vault of the Hollow Knight & Greyrock Dawn",
    },
    locationName: { id: "Ruang Sarkofagus Sir Aldren", en: "Sarcophagus Vault of Sir Aldren" },
    ambientMood: "volcano_boss",
    linkedEncounterName: {
      id: "BOSS: Sir Aldren, Ksatria Hampa",
      en: "BOSS: Hollow Knight Sir Aldren",
    },
    objectives: [
      { id: "makam-6-boss", label: { id: "Hadapi atau damaikan arwah BOSS Sir Aldren di Ruang Sarkofagus", en: "Fight or appease BOSS Sir Aldren in the Sarcophagus Vault" } },
      { id: "makam-6-altar", label: { id: "Letakkan Cawan Sumpah di Altar Perisai Kosong", en: "Return the Oath Chalice to the Empty Shield Altar" } },
      { id: "makam-6-epilog", label: { id: "Terima Pedang +1 'Cahaya Lembah', 200 GP, & dengar kabar Tanjung Kelabu", en: "Claim +1 'Vale's Light', 200 GP, & hear news from Greycape" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Pintu ganda marmer di belakang kapel bergeser terbuka dengan geraman batu yang menggetarkan lantai. Kalian melangkah masuk ke kubah bundar megah yang diterangi cahaya biru spektral dari puncak langit-langit. Di tengah ruangan, tutup sarkofagus batu telah tergeser—dan di sampingnya berdiri tegak [[ksatria_hampa|Sir Aldren, Ksatria Hampa]] dalam zirah baja berkilau kabut biru, pedang panjang cahayanya terhunus menunjuk lurus ke arah kalian. Di sisi kanan ruangan terlihat [[altar_perisai|Altar Perisai Kosong]] yang permukaannya berlekuk pas seukuran Cawan Sumpah.",
          en: "Twin marble doors behind the chapel grind open, shaking dust from the arches. You step into a grand domed vault bathed in pale blue spectral light. At center, a stone sarcophagus lid lies pushed aside—and beside it towers [[ksatria_hampa|Sir Aldren, the Hollow Knight]] in mist-wreathed plate armor, his radiant longsword leveled straight at you. To the right stands an [[altar_perisai|Empty Shield Altar]] recessed to fit the Oath Chalice.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Suara Sir Aldren menggema dingin bagai angin musim salju di besi: “Pencuri datang membawa api ungu, mematahkan segel perakku... Jika kalian pewaris kehormatan, kembalikan sumpahku—atau uji baja kalian di hadapan penjaga lembah!”",
          en: "Sir Aldren's voice rings like winter wind across steel: “Thieves came bearing violet flame and shattered my silver seal... If you walk in honor, restore my oath—or test your steel against the valley's warden!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "KLIMAKS DUA JALUR: Party bisa mengalahkan Sir Aldren di /combat ATAU meletakkan Cawan Sumpah ke Altar Perisai sambil berdiplomasi (bila Cawan diletakkan saat combat, Sir Aldren langsung berhenti menyerang dan berlutut penuh hormat!).",
          en: "DUAL-PATH CLIMAX: Party can defeat Sir Aldren in /combat OR place the Oath Chalice on the Shield Altar while parleying (placing the Chalice mid-battle immediately ends hostilities as Aldren kneels in honor!).",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Saat kedamaian kembali ke kubah makam, cahaya biru dingin berubah menjadi sinar fajar keemasan yang hangat. Sir Aldren berlutut, meletakkan [[pedang_cahaya|Pedang +1 'Cahaya Lembah']] di pangkuan kalian sebelum tubuh zirahnya larut menjadi butiran cahaya perak. Ketika kalian menuruni bukit bersama Toby dan Garan, fajar menyingsing di atas Desa Batu Kelabu—Kepala Desa Mira menyambut dengan pesta syukur dan 200 GP, tepat saat seorang [[hook_mercusuar|Kurir Berkuda dari Tanjung Kelabu]] datang membawa surat darurat tentang kabut ungu di pelabuhan pesisir!",
          en: "As peace returns to the vault, icy blue mist shifts into warm golden dawn. Sir Aldren kneels, offering [[pedang_cahaya|+1 Longsword 'Vale's Light']] before his armored form dissolves into silver motes. Descending the hill with Toby and Garan, sunrise breaks over Greyrock—Elder Mira greets you with a village feast and 200 GP, just as a [[hook_mercusuar|Rider Courier from Greycape Harbor]] arrives with urgent word of a violet fog choking the coast!",
        },
      },
    ],
    dmTips: [
      { id: "Jangan lupa klik 'Tampilkan ke Pemain' pada kartu Pedang +1 'Cahaya Lembah' saat Sir Aldren menghadiahkannya!", en: "Remember to click 'Show to Players' on the +1 'Vale's Light' item card when Sir Aldren gifts it!" },
      { id: "Setelah pesta desa, gunakan tombol 1-Klik 'Long Rest' dan naikkan party ke Level 3 jika ingin lanjut ke Mercusuar Kabut Kelam.", en: "After the feast, trigger a 1-Click Long Rest and level the party to Level 3 to continue into Mist of the Dark Lighthouse." },
    ],
    triggers: [
      {
        id: "ksatria_hampa",
        phrase: { id: "Sir Aldren, Ksatria Hampa", en: "Sir Aldren, the Hollow Knight" },
        category: "boss",
        npcQuote: {
          id: "“Dua abad aku berjaga agar lembah ini tidur nyenyak... tunjukkan bahwa kehormatan belum mati di dunia orang hidup!”",
          en: "“Two centuries I stood watch so this valley could sleep... show me honor has not died among the living!”",
        },
        contextHint: {
          id: "BOSS kehormatan—bisa dihadapi secara ksatria di /combat atau ditenangkan dengan mengembalikan Cawan Sumpah.",
          en: "Honorable BOSS—can be fought cleanly in /combat or pacified by restoring the Oath Chalice.",
        },
        actions: [
          {
            id: "aldren-diplomasi",
            label: { id: "Berlutut & Serahkan Cawan Sumpah dengan Hormat", en: "Kneel & Offer the Oath Chalice Honorably" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 13,
            onSuccess: {
              id: "Sir Aldren menundukkan pedangnya; kemurkaan arwah lenyap seketika tanpa perlu duel mematikan!",
              en: "Sir Aldren lowers his blade; spectral wrath fades instantly without a deadly duel!",
            },
            onFailure: {
              id: "Aldren menuntut ujian keberanian terlebih dahulu—pertarungan BOSS dimulai di /combat (berhenti begitu Cawan diletakkan atau HP-nya habis)!",
              en: "Aldren demands a trial of mettle first—BOSS combat starts in /combat (ends once the Chalice is placed or he falls)!",
            },
          },
          {
            id: "aldren-paladin-sumpah",
            label: { id: "Ucapkan Sumpah Ksatria Ordo Perisai Perak", en: "Recite the Silver Shield Knight's Vow" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "religion",
            skillLabel: { id: "Religion", en: "Religion" },
            dc: 10,
            classTags: ["Cleric", "Paladin"],
            onSuccess: {
              id: "Sir Aldren mengenali aura sumpah sejati dan langsung memberikan restunya (tanpa combat, plus +1d6 Radiant ekstra pada serangan pertama Pedang Cahaya Lembah!).",
              en: "Sir Aldren recognizes a true oath-bearer and immediately grants peace (skipping combat, plus blessing Vale's Light!).",
            },
            onFailure: {
              id: "Sir Aldren tetap menguji keteguhan kalian selama 1 ronde sebelum bersedia berdialog.",
              en: "Sir Aldren still tests your resolve for 1 round before standing down.",
            },
          },
        ],
      },
      {
        id: "altar_perisai",
        phrase: { id: "Altar Perisai Kosong", en: "Empty Shield Altar" },
        category: "object",
        contextHint: {
          id: "Mekanik arena Boss: meletakkan Cawan Sumpah di sini meredakan seluruh aura nekromansi ruangan.",
          en: "Boss arena mechanic: placing the Oath Chalice here calms all spectral hostility.",
        },
        actions: [
          {
            id: "altar-letakkan-cawan",
            label: { id: "Terobos Arena & Letakkan Cawan di Altar", en: "Dash & Set the Chalice on the Altar" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "acrobatics",
            skillLabel: { id: "Acrobatics", en: "Acrobatics" },
            dc: 12,
            onSuccess: {
              id: "Cawan terkunci dengan kilau emas—Sir Aldren berhenti menyerang dan berlutut mengakui kemenangan kalian!",
              en: "The Chalice locks in golden light—Sir Aldren halts his blade and kneels in respect!",
            },
            onFailure: {
              id: "Gelombang dingin mendorong kalian mundur 10 kaki; kalian harus mencoba lagi di giliran berikutnya.",
              en: "A spectral shockwave shoves you back 10 feet; try again next turn.",
            },
          },
        ],
      },
      {
        id: "pedang_cahaya",
        phrase: { id: "Pedang +1 'Cahaya Lembah'", en: "+1 Longsword 'Vale's Light'" },
        category: "object",
        contextHint: {
          id: "Hadiah pusaka utama: Longsword +1 yang dapat menyala terang 15 kaki seperti obor saat dihunus.",
          en: "Signature reward: +1 Longsword shedding 15 ft bright warm light on command.",
        },
        actions: [
          {
            id: "pedang-terima",
            label: { id: "Terima Pusaka & 200 GP Hadiah Desa", en: "Claim the Relic & 200 GP Village Reward" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "history",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Party menerima 200 GP dari Kepala Desa Mira, Pedang +1 'Cahaya Lembah', serta gelar 'Pelindung Lembah Kelabu' (penginapan gratis selamanya).",
              en: "Party receives 200 GP from Elder Mira, +1 Longsword 'Vale's Light', and the title 'Wardens of Greyrock' (free lodging forever).",
            },
            onFailure: {
              id: "Hadiah tetap diberikan penuh kepada party.",
              en: "Rewards are granted in full.",
            },
          },
        ],
      },
      {
        id: "hook_mercusuar",
        phrase: { id: "Kurir Berkuda dari Tanjung Kelabu", en: "Rider Courier from Greycape Harbor" },
        category: "clue",
        npcQuote: {
          id: "“Kapal dagang pulang tanpa awak dan api mercusuar berubah ungu—Kapten Bram memohon bantuan petualang!”",
          en: "“Merchant ships drift home empty and the lighthouse burns violet—Captain Bram begs for heroes!”",
        },
        contextHint: {
          id: "Jembatan cerita mulus menuju Paket 2: Mercusuar Kabut Kelam (Level 3–4).",
          en: "Seamless campaign bridge to Pack 2: Mist of the Dark Lighthouse (Level 3–4).",
        },
        actions: [
          {
            id: "hook-terima",
            label: { id: "Baca Surat Kapten Bram & Siapkan Pelayaran", en: "Read Captain Bram's Letter" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Surat itu menyebut aroma garam dan cahaya ungu yang mirip sekali dengan lilin Vexen—tanda kultus lebih besar menanti di pesisir!",
              en: "The letter describes violet flame eerily similar to Vexen's candles—hinting at a larger cult along the coast!",
            },
            onFailure: {
              id: "Surat tetap mengarahkan party ke Pelabuhan Tanjung Kelabu.",
              en: "The letter points the party straight to Greycape Harbor.",
            },
          },
        ],
      },
    ],
  },
];
