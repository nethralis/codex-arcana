import type { StoryScene } from "../story-parser";

export const MERCUSUAR_KABUT_SCENES: StoryScene[] = [
  // =========================================================================
  // BABAK 1: KEDAI SAUH PATAH & PERKENALAN DI DERMAGA
  // =========================================================================
  {
    id: "mercusuar-act-1",
    chapterKey: "act1",
    actNumber: 1,
    actTitle: { id: "Babak 1 · Kedai Dermaga", en: "Act 1 · Harbor Tavern" },
    title: {
      id: "Kabut Ungu di Kedai Sauh Patah & Tanjung Kelabu",
      en: "Violet Fog at the Broken Anchor & Greycape Pier",
    },
    locationName: { id: "Kedai Sauh Patah · Tanjung Kelabu", en: "Broken Anchor Tavern · Greycape" },
    ambientMood: "tavern",
    shopId: "toko-tanjung-kelabu",
    objectives: [
      { id: "merc-1-intro", label: { id: "Perkenalkan party di Kedai Sauh Patah & pesan perbekalan laut", en: "Introduce the party at the Broken Anchor & buy coastal gear" } },
      { id: "merc-1-bram", label: { id: "Temui Kapten Dermaga Bram & terima kontrak penyelamatan awak", en: "Meet Harbormaster Bram & accept the sailor rescue contract" } },
      { id: "merc-1-nelayan", label: { id: "Dengar rumor pelaut soal api ungu Mercusuar Menara Karang", en: "Hear sailors' rumors of the violet lighthouse beacon" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Pelabuhan Tanjung Kelabu biasanya riuh oleh teriakan kuli panggul, derit tali layar, dan bau ikan bakar segar. Namun senja ini seluruh teluk membeku di bawah tirai kabut garam berwarna abu-ungu yang dingin. Di dalam [[kedai_sauh|Kedai Sauh Patah]], lentera minyak bergoyang lesu mengikuti embusan angin laut; aroma sup ikan jahe, kayu basah, dan rum rempah bercampur dengan bisik-bisik cemas para nelayan yang sejak tiga hari lalu menolak melaut.",
          en: "Greycape Harbor normally rings with dockhands shouting, riggings creaking, and fresh grilled fish. Yet tonight the entire bay lies hushed beneath a cold violet-grey sea mist. Inside the [[kedai_sauh|Broken Anchor Tavern]], oil lamps sway lazily in coastal drafts; ginger fish chowder, damp timber, and spiced rum mingle with hushed murmurs of fishermen who have refused to sail for three days.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Di luar jendela kaca yang berembun, lonceng dermaga mendadak berbunyi pelan—satu dentang muram. Seorang pria berkumis tebal dalam mantel pelaut kulit tua—[[kapten_bram|Kapten Dermaga Bram]]—menarik kursi di sebelah meja kalian, matanya lelah namun tegas. “Tiga puluh menit lalu kapal dagang Bintang Utara merapat sendiri dari tengah kabut... tidak ada satu pun dari delapan awaknya di geladak, padahal teh di meja kaptennya masih hangat,” ujarnya pelan sambil menunjuk menara jauh di tanjung karang yang berkedip ungu. “Tiga ratus lima puluh emas dari Dewan Dagang bila kalian temukan awak kami hidup-hidup dan padamkan api terkutuk itu!”",
          en: "Outside the misted panes, the pier bell tolls once—a hollow iron chime. A thick-mustached man in weathered oilskin—[[kapten_bram|Harbormaster Captain Bram]]—pulls up a chair beside your table, eyes weary yet resolute. “Thirty minutes ago the merchant sloop Northstar drifted home out of the fog... not one of its eight sailors aboard, though tea in the captain's cabin was still warm,” he says low, pointing toward a distant reef tower blinking violet. “Three hundred fifty gold from the Trade Council if you bring our crew home alive and snuff that cursed flame!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "MOMEN PERKENALAN & BELANJA: Beri waktu pemain saling menyapa di kedai dan membuka 'Menu Kedai / Toko' (Lentera Bertudung & Antitoxin sangat berguna di petualangan ini). Di sudut ruangan, seorang [[nelayan_tua|Nelayan Tua Bermata Satu]] menggenggam jimat kerang sambil terus menatap keluar ke arah gua pantai.",
          en: "INTRO & SHOPPING: Give players space to banter and open the Harbor Shop (Hooded Lanterns & Antitoxin shine here). In the corner, a [[nelayan_tua|One-Eyed Old Fisherman]] clutches a shell charm while staring uneasily toward the coastal caves.",
        },
      },
    ],
    dmTips: [
      { id: "Bangun suasana misteri detektif maritim—biarkan pemain merasa seperti menyelidiki kapal hantu sungguhan.", en: "Lean into maritime mystery vibes—let players feel like they're probing a genuine ghost ship." },
    ],
    triggers: [
      {
        id: "kedai_sauh",
        phrase: { id: "Kedai Sauh Patah", en: "Broken Anchor Tavern" },
        category: "npc",
        npcQuote: {
          id: "“Sup ikan jahe bikin badan hangat, tapi jangan harap aku ikut naik perahu ke menara karang itu!”",
          en: "“Ginger chowder warms the bones, but don't expect me rowing out to that reef tower!”",
        },
        contextHint: {
          id: "Tempat berkumpul pelaut dan pedagang; pesan makanan tidak perlu roll.",
          en: "Sailor hangout; ordering food needs no roll.",
        },
        actions: [
          {
            id: "sauh-pesan",
            label: { id: "Pesan Sup Ikan & Dengar Obrolan Pelaut", en: "Order Fish Chowder & Listen In" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "perception",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Para pelaut bercerita bahwa penjaga mercusuar baru bernama Pendeta Malrik datang sebulan lalu membawa peti-peti garam ungu misterius.",
              en: "Sailors chat about a new keeper named Priest Malrik who arrived a month ago hauling crates of strange violet salt.",
            },
            onFailure: {
              id: "Kalian menikmati makanan hangat sebelum menyelidiki dermaga.",
              en: "You enjoy a hot meal before inspecting the pier.",
            },
          },
          {
            id: "sauh-bard-lagu",
            label: { id: "Nyanyikan Lagu Pelaut (Sea Shanty) Pemecah Ketegangan", en: "Lead a Sea Shanty to Lift Spirits" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "performance",
            skillLabel: { id: "Performance", en: "Performance" },
            dc: 12,
            classTags: ["Bard"],
            onSuccess: {
              id: "Pelaut serempak menepuk meja; salah satu kelasi diam-diam memberi kalian peta sketsa jam surut laut dan lokasi rahasia Gua Penyelundup Raka!",
              en: "Sailors stomp along; a deckhand quietly slips you a tide-table sketch marking Raka's hidden Smuggler Cave!",
            },
            onFailure: {
              id: "Suasana kedai mencair sebentar meski para pelaut masih enggan menyebut nama penyelundup.",
              en: "Mood lifts briefly, though sailors remain tight-lipped about smugglers.",
            },
          },
        ],
      },
      {
        id: "kapten_bram",
        phrase: { id: "Kapten Dermaga Bram", en: "Harbormaster Captain Bram" },
        category: "npc",
        npcQuote: {
          id: "“Delapan awak itu punya keluarga di sini—bawa mereka pulang, dan kapal apa pun di teluk ini berutang pelayaran gratis pada kalian!”",
          en: "“Those eight sailors have families waiting—bring them back and every ship in this bay owes you free passage!”",
        },
        contextHint: {
          id: "Pemimpin pelabuhan jujur; bisa dimintai perahu dayung dan surat izin memeriksa Bintang Utara.",
          en: "Honest harbormaster; provides a rowboat and permission to board the Northstar.",
        },
        actions: [
          {
            id: "bram-minta-perbekalan",
            label: { id: "Negosiasi Perahu & Uang Muka Dewan Dagang", en: "Negotiate Rowboat & Trade Advance" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 12,
            onSuccess: {
              id: "Bram menyerahkan 50 GP uang muka, kunci dermaga perahu dayung, dan 2 Lentera Bertudung pinjaman pelabuhan.",
              en: "Bram provides 50 GP upfront, rowboat keys, and 2 harbor Hooded Lanterns.",
            },
            onFailure: {
              id: "Bram menyediakan perahu dayung gratis, tapi uang 350 GP baru bisa dicairkan setelah awak kapal kembali.",
              en: "Bram lends a rowboat free, though the 350 GP awaits the sailors' safe return.",
            },
          },
          {
            id: "bram-insight",
            label: { id: "Cek Siapa yang Mengangkat Pendeta Malrik", en: "Probe Who Hired Priest Malrik" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "insight",
            skillLabel: { id: "Insight", en: "Insight" },
            dc: 12,
            onSuccess: {
              id: "Bram tampak gelisah: ternyata seorang anggota Dewan Dagang yang korup menyetujui pengangkatan Malrik secara terburu-buru demi suap penyelundupan.",
              en: "Bram looks uneasy—a corrupt Trade Councilor rushed Malrik's appointment in exchange for smuggler bribes.",
            },
            onFailure: {
              id: "Bram hanya mengangkat bahu; menurutnya Malrik awalnya tampak seperti pelayan mercusuar biasa.",
              en: "Bram shrugs; Malrik initially seemed like an ordinary lighthouse keeper.",
            },
          },
        ],
      },
      {
        id: "nelayan_tua",
        phrase: { id: "Nelayan Tua Bermata Satu", en: "One-Eyed Old Fisherman" },
        category: "clue",
        npcQuote: {
          id: "“Waktu air surut tengah malam, ada terowongan karang di bawah mercusuar—tapi Raka si Penyelundup yang pegang gerbangnya...”",
          en: "“At midnight low tide, a sea-tunnel opens under the tower—but Raka the Smuggler controls the gate...”",
        },
        contextHint: {
          id: "Saksi kunci yang tahu jalan masuk alternatif di bawah tebing.",
          en: "Key witness who knows the hidden low-tide entrance beneath the cliff.",
        },
        actions: [
          {
            id: "nelayan-tanya",
            label: { id: "Traktir Minum & Korek Info Jalan Rahasia", en: "Buy Him a Drink & Ask About the Tunnel" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 11,
            onSuccess: {
              id: "Ia menggambar tanda salib di peta: Gua Pantai Air Surut terletak tepat di bawah hutan pinus barat dan selalu kering selama 3 jam saat surut.",
              en: "He marks Low-Tide Cave below the west pine bluff—dry for 3 hours each ebb tide.",
            },
            onFailure: {
              id: "Ia terlalu takut menyebut lokasi pasti, hanya menyarankan kalian menemui Tabib Elowen di dermaga.",
              en: "Too scared to give exact bearings, he urges you to consult Healer Elowen on the pier.",
            },
          },
          {
            id: "nelayan-rogue-kode",
            label: { id: "Tunjukkan Isyarat Jaringan Penyelundup", en: "Flash a Smuggler Network Sign" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "deception",
            skillLabel: { id: "Deception", en: "Deception" },
            dc: 10,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Ia langsung membisikkan kata sandi Raka ('Garam Putih, Angin Utara') sehingga kalian bisa masuk Gua Air Surut tanpa disergap penjaga Raka!",
              en: "He whispers Raka's password ('White Salt, North Wind'), letting you enter Low-Tide Cave without ambush!",
            },
            onFailure: {
              id: "Ia menggeleng pelan dan pura-pura tidur di atas mejanya.",
              en: "He shakes his head and pretends to doze off over his mug.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 2: INVESTIGASI KAPAL KOSONG BINTANG UTARA & TABIB ELOWEN
  // =========================================================================
  {
    id: "mercusuar-act-2",
    chapterKey: "act2",
    actNumber: 2,
    actTitle: { id: "Babak 2 · Kapal Hantu", en: "Act 2 · Ghost Ship" },
    title: {
      id: "Geladak Sunyi Bintang Utara & Ramuan Tabib Elowen",
      en: "Silent Deck of the Northstar & Healer Elowen",
    },
    locationName: { id: "Dermaga Tanjung Kelabu", en: "Greycape Pier" },
    ambientMood: "coastal_waves",
    shopId: "toko-tanjung-kelabu",
    objectives: [
      { id: "merc-2-kapal", label: { id: "Periksa geladak & buku log Kapal Kosong 'Bintang Utara'", en: "Inspect the deck & logbook of the empty ship 'Northstar'" } },
      { id: "merc-2-elowen", label: { id: "Temui Tabib Elowen untuk analisis garam ungu & sejarah menara", en: "Consult Healer Elowen on violet salt & tower lore" } },
      { id: "merc-2-rute", label: { id: "Putuskan jalur menuju Mercusuar (tebing pinus atau perahu)", en: "Choose your route to the Lighthouse (pine cliff or boat)" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Ombak dingin berdebur pelan menghantam tiang-tiang kayu dermaga. Terikat erat oleh tali basah, [[kapal_karam|Kapal Dagang 'Bintang Utara']] berayun tanpa suara—layarnya masih setengah terkembang, piring makan siang tergeletak utuh di meja geladak, dan sebaris jejak kaki basah bercampur kristal garam ungu berjejer rapi menuju bibir palka. Tidak ada darah, tidak ada bekas perkelahian—seolah delapan pelaut berjalan sukarela ke dalam kabut sambil terhipnotis.",
          en: "Cold swells slap gently against the pier pilings. Moored by slick lines, the [[kapal_karam|Merchant Sloop 'Northstar']] rocks in silence—half-furled sails, untouched lunch bowls on deck, and neat rows of wet bootprints dusted with violet salt leading straight to the gunwale. No blood, no struggle—as though all eight sailors marched willingly into the fog in a trance.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Di ujung dermaga, cahaya hangat memancar dari pondok herbal milik [[tabib_elowen|Tabib Elowen]], seorang wanita berambut gelap dengan jubah hijau lumut yang sedang menggerus daun mint laut. “Jangan sentuh kristal ungu itu dengan tangan kosong!” serunya ramah namun sigap begitu melihat kalian mengamati kapal. “Dua puluh tahun lalu menara karang itu dibangun di atas makam pelaut karam—jika seseorang memanggil arwah mereka dengan garam mantra, kabut ini akan menyedot kesadaran siapa saja yang menatap apinya!”",
          en: "At pier's end, warm light spills from the apothecary shack of [[tabib_elowen|Healer Elowen]], a dark-haired herbalist in moss-green robes grinding sea-mint. “Don't touch those violet crystals bare-handed!” she calls briskly as she spots you inspecting the hull. “Twenty years ago that reef tower was raised over a sunken sailors' graveyard—if someone is binding those spirits with spell-salt, the fog will drain the wits of anyone who stares into its lantern!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Di dalam kabin kapten Bintang Utara, ada [[peti_logbook|Buku Log Kapten & Kompas Berputar Liar]] yang menunjuk ke arah gua bawah tebing. Setelah investigasi dermaga selesai, party berangkat menuju Jalur Tebing Pinus & Pesisir di Babak 3.",
          en: "Inside the Northstar's cabin lies the [[peti_logbook|Captain's Logbook & Wildly Spinning Compass]] pointing toward the sea-cliff caves. Once pier investigation wraps up, the party sets off along the Pine Bluff in Act 3.",
        },
      },
    ],
    dmTips: [
      { id: "Pastikan pemain tahu bahwa awak kapal masih hidup (ditawan sebagai sumber energi ritual), bukan mati—ini menjaga urgensi misi!", en: "Make sure players realize the crew is alive (held as ritual fuel), keeping rescue urgency high!" },
    ],
    triggers: [
      {
        id: "kapal_karam",
        phrase: { id: "Kapal Dagang 'Bintang Utara'", en: "Merchant Sloop 'Northstar'" },
        category: "clue",
        contextHint: {
          id: "Kapal kosong berbekas garam ungu; menyimpan petunjuk kuat soal hipnotis kabut.",
          en: "Empty ship dusted with violet salt; holds strong clues about the fog trance.",
        },
        actions: [
          {
            id: "kapal-cek",
            label: { id: "Periksa Geladak & Residu Garam Ungu", en: "Examine Deck & Violet Salt Residue" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 12,
            onSuccess: {
              id: "Jejak sepatu menunjukkan para pelaut diturunkan ke perahu kecil yang dikemudikan orang berkaki pincang menuju tebing barat—semua masih hidup!",
              en: "Bootprints show the crew stepped onto a skiff rowed by a limping figure toward the west cliffs—all alive!",
            },
            onFailure: {
              id: "Kalian memastikan tidak ada darah di kapal, namun arah perahu penjemput tersapu air laut.",
              en: "You confirm no blood was spilled, though seawater washed away the skiff's direction.",
            },
          },
          {
            id: "kapal-wizard-garam",
            label: { id: "Analisis Formula Sihir Garam Ungu", en: "Analyze the Violet Salt Formula" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 11,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Garam ini adalah katalis Necromancy-Enchantment yang hanya bekerja bila Lentera Arwah di puncak tetap utuh—memecahkan kacanya akan memutus hipnotis seketika!",
              en: "This salt is a Necromancy-Enchantment catalyst tied to the summit Soul Lantern—shattering its glass breaks the trance immediately!",
            },
            onFailure: {
              id: "Garam terasa dingin bergetar, jelas bahan ritual gelap, tapi mekanisme pemutusnya belum jelas.",
              en: "The salt hums darkly with occult magic, though its exact counter remains unclear.",
            },
          },
        ],
      },
      {
        id: "tabib_elowen",
        phrase: { id: "Tabib Elowen", en: "Healer Elowen" },
        category: "npc",
        npcQuote: {
          id: "“Bawa daun mint laut ini di dekat hidung bila kabut mulai berbisik—jangan pernah menjawab suara yang memanggil nama kalian!”",
          en: "“Hold sea-mint beneath your nose if the fog whispers—never answer a voice calling your name!”",
        },
        contextHint: {
          id: "Herbalis bijak yang bisa meracik jimat penangkal kabut bagi party.",
          en: "Wise herbalist who can brew anti-fog charms for the party.",
        },
        actions: [
          {
            id: "elowen-minta-herbal",
            label: { id: "Minta Ramuan Penahan Kabut & Cerita Sejarah", en: "Ask for Fog-Ward Herbs & Lore" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "medicine",
            skillLabel: { id: "Medicine", en: "Medicine" },
            dc: 11,
            onSuccess: {
              id: "Elowen senang melihat pengetahuan kalian lalu memberikan 4 kantong Mint Laut (Advantage pada WIS Save melawan bisikan kabut di Babak 3–6!).",
              en: "Pleased by your care, Elowen gifts 4 Sea-Mint sachets (Advantage on WIS saves vs fog whispers in Acts 3–6!).",
            },
            onFailure: {
              id: "Elowen tetap memberi 1 ramuan dasar dan berpesan agar kalian menutup telinga bila mendengar lonceng bawah air.",
              en: "Elowen still shares basic salve and warns you to plug your ears against underwater bells.",
            },
          },
          {
            id: "elowen-druid-racik",
            label: { id: "Bantu Elowen Meracik Ekstrak Alam Murni", en: "Assist Elowen Brewing Pure Natural Extract" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "nature",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            classTags: ["Druid", "Ranger"],
            onSuccess: {
              id: "Dengan sentuhan alam kalian, Elowen langsung membagikan kantong Mint Laut plus 1 Potion of Healing gratis tanpa perlu roll!",
              en: "With your herbal mastery, Elowen immediately hands out Sea-Mint wards plus 1 free Potion of Healing—no roll needed!",
            },
            onFailure: {
              id: "Racikan tetap berhasil.",
              en: "The brew succeeds cleanly.",
            },
          },
        ],
      },
      {
        id: "peti_logbook",
        phrase: { id: "Buku Log Kapten & Kompas Berputar Liar", en: "Captain's Logbook & Wildly Spinning Compass" },
        category: "object",
        contextHint: {
          id: "Entri terakhir kapal mencatat nyanyian dari balik kabut dan lampu hijau dari bawah karang.",
          en: "Final ship entry records singing in the fog and green light beneath the reef.",
        },
        actions: [
          {
            id: "logbook-baca",
            label: { id: "Baca Entri Terakhir & Amati Arah Kompas", en: "Read Final Entry & Track Compass Pull" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 11,
            onSuccess: {
              id: "Jarum kompas tertarik oleh sihir kuat tepat ke dasar menara—dan di halaman terakhir tertulis: 'Kami mendengar suara Kapten Vane yang sudah tenggelam sepuluh tahun lalu...'",
              en: "The needle locks onto the lighthouse base—the last line reads: 'We heard Captain Vane calling, ten years drowned...'",
            },
            onFailure: {
              id: "Tinta basah sebagian, hanya menyisakan peringatan tentang 'nyanyian dari bawah tebing'.",
              en: "Smudged ink leaves only a warning of 'singing beneath the cliff'.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 3: JALUR TEBING PINUS & RINTANGAN ALAM / SATWA PESISIR
  // =========================================================================
  {
    id: "mercusuar-act-3",
    chapterKey: "act3",
    actNumber: 3,
    actTitle: { id: "Babak 3 · Tebing Pesisir", en: "Act 3 · Coastal Bluff" },
    title: {
      id: "Tebing Pinus Berbadai & Kepiting Karang Raksasa",
      en: "Storm-Swept Pine Bluff & Giant Reef Crabs",
    },
    locationName: { id: "Tebing Hutan Pinus & Pantai Karang", en: "Pine Woods Bluff & Reef Shore" },
    ambientMood: "wilderness_night",
    objectives: [
      { id: "merc-3-tebing", label: { id: "Turuni tebing karang licin di tengah hujan angin", en: "Descend the rain-slicked reef bluff safely" } },
      { id: "merc-3-satwa", label: { id: "Lewati atau hadapi kawanan Kepiting Karang Raksasa di pantai", en: "Bypass or defeat the Giant Reef Crabs on the shore" } },
      { id: "merc-3-tanda", label: { id: "Temukan tanda rahasia menuju Gua Air Surut", en: "Locate the hidden trail marker to Low-Tide Cave" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Jalan setapak menuju tanjung menjalar di tepi tebing batu kapur yang diterpa angin laut kencang. Pohon-pohon pinus pesisir meliuk rendah sambil berderit, dan di bawah sana ombak gelap menghantam karang tajam dengan buih putih menyala. Kabut ungu mulai melingkari mata kaki kalian—sesekali terdengar [[bisikan_kabut|Bisikan Halus dari Arah Laut]] yang menirukan suara orang terdekat kalian agar menoleh ke jurang.",
          en: "The headland trail clings to wind-lashed limestone cliffs. Coastal pines bend low with groaning boughs while dark breakers explode in white foam across razor reefs below. Violet fog curls around your ankles—now and then [[bisikan_kabut|Soft Whispers from the Sea]] mimic familiar voices urging you to look over the drop.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Menuruni tangga batu alami ke pantai kerikil di kaki tebing, kalian melihat bangkai perahu nelayan terbalik—dan di antara genangan pasang, [[kepiting_karang|Dua Kepiting Karang Raksasa]] bercangkang biru kehijauan mengangkat capit besar mereka secara defensif untuk melindungi sarang telur di dekat [[tanda_penyelundup|Pilar Batu Bertanda Jangkar Patah]].",
          en: "Descending natural stone steps to the shingle beach below, you spot an overturned skiff—and amid tide pools, [[kepiting_karang|Two Giant Reef Crabs]] with blue-green carapaces raise massive pincers defensively to guard a clutch near a [[tanda_penyelundup|Stone Pillar Carved with a Broken Anchor]].",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Perjalanan alam pesisir ini selalu hadir untuk semua party. Tanpa Druid/Ranger, party bisa memanjat lewat karang atas, mengalihkan perhatian kepiting dengan makanan, atau bertarung cepat (2× Giant Crab). Dengan Druid/Ranger, mereka bisa menenangkan naluri penjaga sarang sehingga kepiting mundur damai!",
          en: "This coastal wildlife beat occurs for every party. Without a Druid/Ranger, heroes can skirt upper ledges, distract the crabs with bait, or skirmish (2× Giant Crab). A Druid/Ranger can soothe their nesting instinct to pass peacefully!",
        },
      },
    ],
    dmTips: [
      { id: "Bila pemain sudah membawa kantong Mint Laut dari Elowen, berikan Advantage pada Saving Throw melawan Bisikan Kabut!", en: "If players got Sea-Mint from Elowen, grant Advantage on saves against the Fog Whispers!" },
    ],
    triggers: [
      {
        id: "bisikan_kabut",
        phrase: { id: "Bisikan Halus dari Arah Laut", en: "Soft Whispers from the Sea" },
        category: "obstacle",
        contextHint: {
          id: "Gema sihir Lentera Arwah yang mencoba membuat petualang terpeleset di tebing.",
          en: "Echoes of the Soul Lantern trying to lure travelers off-balance.",
        },
        actions: [
          {
            id: "bisikan-tahan",
            label: { id: "Tahan Fokus & Abaikan Bisikan Kabut", en: "Steel Your Mind Against the Whispers" },
            rollMode: "check",
            checkType: "saving_throw",
            skillKey: "wis",
            skillLabel: { id: "WIS Save", en: "WIS Save" },
            dc: 12,
            onSuccess: {
              id: "Kalian menepis ilusi suara itu dengan teguh dan menemukan pijakan batu paling aman menuruni tebing.",
              en: "You shrug off the phantom whispers cleanly and spot the safest handholds down the cliff.",
            },
            onFailure: {
              id: "Kepala terasa pening sesaat (1d4 psychic damage) dan satu karakter nyaris terpeleset sebelum ditahan rekannya.",
              en: "Vertigo strikes briefly (1d4 psychic damage) as one hero nearly slips before allies steady them.",
            },
          },
          {
            id: "bisikan-cleric-usir",
            label: { id: "Panjatkan Doa Penolak Roh Laut", en: "Chant a Ward Against Sea Spirits" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "religion",
            skillLabel: { id: "Religion", en: "Religion" },
            dc: 10,
            classTags: ["Cleric", "Paladin"],
            onSuccess: {
              id: "Kabut ungu menyingkir sejauh 30 kaki di sekeliling party—seluruh anggota melintasi tebing tanpa perlu WIS Save!",
              en: "Violet fog recoils 30 feet around the party—everyone descends safely with no WIS saves required!",
            },
            onFailure: {
              id: "Doa meredakan bisikan hanya untuk diri sendiri; anggota lain tetap perlu waspada.",
              en: "The prayer shields only you; the rest of the party stays on guard.",
            },
          },
        ],
      },
      {
        id: "kepiting_karang",
        phrase: { id: "Dua Kepiting Karang Raksasa", en: "Two Giant Reef Crabs" },
        category: "obstacle",
        contextHint: {
          id: "Satwa pesisir teritorial yang menjaga sarang—tidak agresif bila tidak didekati sembarangan.",
          en: "Territorial shore beasts guarding a nest—peaceful if given respect.",
        },
        actions: [
          {
            id: "kepiting-lewat",
            label: { id: "Menyelinap Lewat Karang Atas Tanpa Mengganggu Sarang", en: "Skirt the Upper Rocks Quietly" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "stealth",
            skillLabel: { id: "Stealth", en: "Stealth" },
            dc: 12,
            onSuccess: {
              id: "Kalian melintas mulus di atas batu basah sementara kedua kepiting tetap tenang menjaga telurnya.",
              en: "You slip cleanly across upper boulders while both crabs stay calm by their clutch.",
            },
            onFailure: {
              id: "Batu bergulir jatuh dan kedua kepiting maju menjepit—pertempuran cepat melawan 2× Giant Crab!",
              en: "Loose rocks clatter down and both crabs rush forward—quick skirmish vs 2× Giant Crab!",
            },
          },
          {
            id: "kepiting-druid-tenang",
            label: { id: "Tunjukkan Niat Damai & Beri Jarak Alami", en: "Signal Peaceful Passage to the Beasts" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "animal_handling",
            skillLabel: { id: "Animal Handling", en: "Animal Handling" },
            dc: 10,
            classTags: ["Druid", "Ranger"],
            onSuccess: {
              id: "Kedua kepiting menurunkan capitnya dan bahkan mundur membuka celah kering tempat terselip 1 mutiara laut (25 GP)!",
              en: "Both crabs lower their claws and shuffle aside, revealing a dry ledge holding a 25 GP sea pearl!",
            },
            onFailure: {
              id: "Mereka tetap waspada dan mendesis, memaksa kalian mengambil jalur memutar.",
              en: "They remain tense and hissing, forcing a wider detour.",
            },
          },
        ],
      },
      {
        id: "tanda_penyelundup",
        phrase: { id: "Pilar Batu Bertanda Jangkar Patah", en: "Stone Pillar Carved with a Broken Anchor" },
        category: "clue",
        contextHint: {
          id: "Penanda rahasia jalur masuk Gua Pantai Air Surut milik Raka.",
          en: "Secret trail sign marking Raka's Low-Tide Cave entrance.",
        },
        actions: [
          {
            id: "tanda-periksa",
            label: { id: "Periksa Pahat Jangkar & Arah Arus Air", en: "Inspect the Anchor Carving & Tide Marks" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "survival",
            skillLabel: { id: "Survival", en: "Survival" },
            dc: 11,
            onSuccess: {
              id: "Kalian memastikan air masih surut 2 jam lagi dan menemukan pijakan rahasia di balik tirai rumput laut menuju Gua Air Surut!",
              en: "You confirm 2 hours remain before high tide and spot the hidden footholds behind sea-kelp into Low-Tide Cave!",
            },
            onFailure: {
              id: "Pintu gua tetap terlihat di balik karang, meski kalian sedikit basah oleh debur ombak.",
              en: "The cave mouth still shows past the rocks, though surf splashes your boots.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 4: GUA AIR SURUT & PINTU MASUK RAHASIA MERCUSUAR
  // =========================================================================
  {
    id: "mercusuar-act-4",
    chapterKey: "act4",
    actNumber: 4,
    actTitle: { id: "Babak 4 · Gua Air Surut", en: "Act 4 · Tide Cave" },
    title: {
      id: "Gudang Penyelundup Raka & Katrol Pintu Air",
      en: "Raka's Smuggler Den & the Floodgate Pulley",
    },
    locationName: { id: "Gua Pantai Air Surut", en: "Low-Tide Shipwreck Cave" },
    ambientMood: "coastal_waves",
    objectives: [
      { id: "merc-4-raka", label: { id: "Berunding atau tangani Raka si Penyelundup di gua pantai", en: "Parley with or outsmart Raka the Smuggler" } },
      { id: "merc-4-katrol", label: { id: "Pecahkan mekanisme Katrol Gerbang Air menuju dasar mercusuar", en: "Unlock the Floodgate Pulley mechanism to the lighthouse cellar" } },
      { id: "merc-4-masuk", label: { id: "Masuk ke ruang bawah tanah mercusuar sebelum pasang naik", en: "Enter the lighthouse cellar before the tide rises" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Di balik tirai karang basah terbentang gua laut luas tempat bangkai perahu tua bersandar di samping tumpukan tong anggur, peti rempah, dan lentera redup. Bau garam bercampur ter kayu mengisi udara. Di atas peti tinggi duduk seorang pria bertubuh gesit dengan syal merah lusuh dan panah kecil di pangkuannya—[[raka_penyelundup|Raka si Penyelundup]]. “Wah, tamu tak diundang di jam surut!” serunya setengah menyeringai, setengah cemas. “Kalau kalian anak buah Pendeta Gila di atas sana, bilang padanya aku berhenti mengantar peti garam berhantu itu!”",
          en: "Behind the wet kelp curtain opens a wide sea-cavern where a wrecked hull leans beside wine casks, spice crates, and dim lanterns. Brine and pine tar hang in the air. Perched atop a tall crate sits a wiry man in a faded red scarf with a hand crossbow across his lap—[[raka_penyelundup|Raka the Smuggler]]. “Well, uninvited guests at low tide!” he calls, half smirking, half nervous. “If you work for that Mad Priest upstairs, tell him I'm done hauling his haunted salt crates!”",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Di sisi belakang gua, sebuah terowongan batu sempit mengarah naik menembus pondasi mercusuar—namun mulutnya ditutup oleh [[gerbang_air|Gerbang Besi Katrol Pasang Surut]] yang rantai tuasnya berkarat dan terkunci gembok rantai ganda. Di lantai batu dekat dermaga kecil Raka, masih tersisa [[peti_garam|Peti Garam Ungu yang Retak]] dan secarik surat pengiriman bersegel lambang Dewan Dagang.",
          en: "At the cavern's rear, a carved stone tunnel climbs straight into the lighthouse foundation—sealed by a [[gerbang_air|Tidal Pulley Iron Gate]] with rusted chains and a double padlock. On the stone ledge beside Raka's dock sits a [[peti_garam|Cracked Crate of Violet Salt]] bearing a shipping manifest stamped with the Trade Council seal.",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "Raka bukan musuh jahat—ia penyelundup yang ketakutan setelah melihat Malrik membawa pelaut hidup-hidup ke ruang sel. Party bisa bernegosiasi agar Raka membuka kunci gerbang, ATAU membongkar sendiri katrolnya.",
          en: "Raka isn't evil—he's a terrified smuggler who saw Malrik drag living sailors into the cellar. Party can cut a deal for his key OR crack the pulley gate themselves.",
        },
      },
    ],
    dmTips: [
      { id: "Surat pengiriman di Peti Garam adalah bukti korupsi anggota Dewan Dagang yang bisa diserahkan ke Kapten Bram di akhir cerita untuk bonus 100 GP!", en: "The shipping manifest in the Salt Crate proves Trade Council corruption—worth a +100 GP bonus from Bram in Act 6!" },
    ],
    triggers: [
      {
        id: "raka_penyelundup",
        phrase: { id: "Raka si Penyelundup", en: "Raka the Smuggler" },
        category: "npc",
        npcQuote: {
          id: "“Aku cuma selundupkan anggur dan sutra—aku nggak pernah setuju ikut penculikan pelaut! Kalian urus Malrik, aku bukakan pintu belakangnya!”",
          en: "“I smuggle wine and silk—I never signed up for kidnapping sailors! You deal with Malrik, I'll open the back door!”",
        },
        contextHint: {
          id: "Penyelundup oportunis yang bisa jadi sekutu instan bila diyakinkan.",
          en: "Opportunistic smuggler who becomes an instant ally if reasoned with.",
        },
        actions: [
          {
            id: "raka-deal",
            label: { id: "Tawarkan Amnesti Kecil sebagai Imbalan Kunci & Info", en: "Offer Quiet Immunity for Key & Intel" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "persuasion",
            skillLabel: { id: "Persuasion", en: "Persuasion" },
            dc: 12,
            onSuccess: {
              id: "Raka langsung melempar Kunci Gerbang Air dan membocorkan bahwa ruang sel dijaga mayat hidup bekas bajak laut bernama Kapten Vane!",
              en: "Raka tosses you the Floodgate Key and warns that an undead pirate named Captain Vane patrols the cellar!",
            },
            onFailure: {
              id: "Raka meminta 20 GP uang tutup mulut dulu sebelum menyerahkan kunci gerbang.",
              en: "Raka demands 20 GP hush money before handing over the gate key.",
            },
          },
          {
            id: "raka-rogue-sandi",
            label: { id: "Ucapkan Sandi 'Garam Putih, Angin Utara'", en: "Speak Code 'White Salt, North Wind'" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "deception",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Raka tertawa kagum, langsung menyerahkan Kunci Gerbang Air gratis PLUS 2 botol minyak pelumas agar katrol terbuka tanpa suara berisik!",
              en: "Raka laughs impressed, handing over the Floodgate Key free PLUS oil to silence the pulley chains!",
            },
            onFailure: {
              id: "Raka tetap menghormati sesama jaringan bayangan.",
              en: "Raka respects a fellow shadow-network peer.",
            },
          },
        ],
      },
      {
        id: "gerbang_air",
        phrase: { id: "Gerbang Besi Katrol Pasang Surut", en: "Tidal Pulley Iron Gate" },
        category: "obstacle",
        contextHint: {
          id: "Mekanisme katrol berkarat yang menghubungkan gua laut ke tangga dasar mercusuar.",
          en: "Rusted pulley mechanism linking the sea cave to the lighthouse cellar stairs.",
        },
        actions: [
          {
            id: "gerbang-angkat",
            label: { id: "Putar Roda Katrol & Tahan Rantai Besi", en: "Crank the Pulley & Hold the Heavy Chain" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 13,
            onSuccess: {
              id: "Gerbang besi terangkat penuh dan terkunci kaitnya—jalan naik ke dasar mercusuar terbuka lebar.",
              en: "The iron gate rises fully and latches open—the cellar stair stands clear.",
            },
            onFailure: {
              id: "Rantai berderit keras sekali sebelum gerbang akhirnya terangkat—penjaga di ruang sel atas mungkin mendengarnya.",
              en: "Chains shriek loudly before locking open—guards in the cellar above grow alert.",
            },
          },
          {
            id: "gerbang-martial-angkat",
            label: { id: "Angkat Kisi Besi Langsung Tanpa Menggerakkan Katrol Berisik", en: "Heave the Iron Grate Silently by Hand" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 11,
            classTags: ["Barbarian", "Fighter", "Monk"],
            onSuccess: {
              id: "Dengan tenaga luar biasa, kalian mengangkat kisi besi pelan-pelan tanpa suara derit rantai sehingga party menyelinap mulus ke Babak 5!",
              en: "With sheer power you lift the grate silently without rattling the chains, letting the party slip unseen into Act 5!",
            },
            onFailure: {
              id: "Kisi terlalu licin oleh lumut; kalian tetap perlu memakai roda katrol.",
              en: "Wet kelp makes the bars too slick; you still must crank the pulley.",
            },
          },
        ],
      },
      {
        id: "peti_garam",
        phrase: { id: "Peti Garam Ungu yang Retak", en: "Cracked Crate of Violet Salt" },
        category: "clue",
        contextHint: {
          id: "Memuat dokumen pengiriman dari Dewan Dagang Tanjung Kelabu.",
          en: "Contains a shipping ledger stamped by a corrupt Greycape Trade Councilor.",
        },
        actions: [
          {
            id: "peti-periksa",
            label: { id: "Ambil Dokumen Pengiriman & Cek Tanda Tangan", en: "Inspect Shipping Manifest & Signature" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Investigation", en: "Investigation" },
            dc: 11,
            onSuccess: {
              id: "Bukti sahih! Anggota Dewan Dagang bernama Lord Corvin mendanai peti garam Malrik—menyerahkan dokumen ini ke Kapten Bram memberi bonus +100 GP!",
              en: "Smoking gun! Councilor Corvin funded Malrik's violet salt—delivering this to Captain Bram earns a +100 GP bonus!",
            },
            onFailure: {
              id: "Kalian tetap mengambil kertas basah itu, namun nama pengirimnya baru terbaca jelas bila dikeringkan nanti.",
              en: "You pocket the damp ledger, though the sender's name will need drying to read.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 5: SEL DASAR MERCUSUAR, LORE KULTUS & MINI-BOSS KAPTEN VANE
  // =========================================================================
  {
    id: "mercusuar-act-5",
    chapterKey: "act5",
    actNumber: 5,
    actTitle: { id: "Babak 5 · Sel & Vane", en: "Act 5 · Cellar & Vane" },
    title: {
      id: "Ruang Sel Tenggelam & Jurnal Pendeta Malrik",
      en: "The Sunken Cellar & Priest Malrik's Journal",
    },
    locationName: { id: "Ruang Sel Dasar Mercusuar", en: "Lighthouse Sunken Cellar" },
    ambientMood: "crypt_cavern",
    linkedEncounterName: {
      id: "Sel Dasar: Kapten Tenggelam Vane & Pelaut Terkutuk",
      en: "Cellar: Drowned Captain Vane & Cursed Sailors",
    },
    objectives: [
      { id: "merc-5-vane", label: { id: "Kalahkan MINI-BOSS Kapten Tenggelam Vane & rebut kunci sel", en: "Defeat MINI-BOSS Drowned Captain Vane & take cell keys" } },
      { id: "merc-5-awak", label: { id: "Bebaskan kedelapan awak Kapal 'Bintang Utara' dari jeruji", en: "Free all eight 'Northstar' sailors from the iron cells" } },
      { id: "merc-5-jurnal", label: { id: "Baca Jurnal Malrik untuk mengetahui cara menghancurkan Lentera Arwah", en: "Read Malrik's Journal to learn how to break the Soul Lantern" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Tangga batu berlumut membawa kalian ke ruang bawah tanah melingkar di perut mercusuar. Air laut merembes di sela lantai batu, memantulkan cahaya hijau pucat dari dua anglo garam yang berasap dingin. Di sisi kiri, di balik [[jeruji_sel|Jeruji Besi Berkarat]], kedelapan awak kapal Bintang Utara terduduk lemas dengan tatapan kosong—masih bernapas, namun energi mereka perlahan tersedot oleh saluran kabut hijau yang naik ke langit-langit menara.",
          en: "Mossy stone stairs lead into a circular cellar inside the lighthouse belly. Seawater pools across flagstones, mirroring cold green light from two smoking salt braziers. To the left behind [[jeruji_sel|Rusted Iron Cell Bars]], all eight Northstar sailors sit dazed yet breathing—thin tendrils of pale green mist siphoning their strength upward through a ceiling grate.",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Berdiri menjaga pintu tangga spiral di tengah ruangan adalah sosok mengerikan bermantel kapten basah yang terus meneteskan air laut—[[kapten_tenggelam|Kapten Tenggelam Vane]], bajak laut yang kapalnya karam sepuluh tahun lalu di karang ini dan kini dihidupkan kembali oleh garam terkutuk Malrik. Pedang lengkung karatan di tangannya menyala hijau, sementara di sudut kanan ruangan tergeletak terbuka [[meja_jurnal|Jurnal Kulit Basah Pendeta Malrik]].",
          en: "Guarding the spiral stairwell at center stands a dread figure in a dripping captain's coat trailing seawater—[[kapten_tenggelam|Drowned Captain Vane]], a pirate wrecked on this reef ten years ago and raised by Malrik's cursed salt. His rusted cutlass glows sickly green, while on a corner desk lies open [[meja_jurnal|Priest Malrik's Salt-Crusted Journal]].",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "LORE MONSTER: Vane dulu adalah musuh pelabuhan yang berjanji tak akan pernah meninggalkan teluk ini. Malrik memanfaatkan rasa dendamnya untuk menjaga sel. Setelah Vane kalah, pemain bisa membuka sel agar awak kapal melarikan diri lewat Gua Air Surut (bersama Raka!) lalu membaca Jurnal Malrik sebelum naik ke puncak. Tampilkan handout Jurnal Malrik ke layar pemain!",
          en: "MONSTER LORE: Vane was a pirate who swore never to leave Greycape Bay; Malrik bound his grudge to guard the cells. After defeating Vane, heroes free the sailors to evacuate via Low-Tide Cave (with Raka!) and read Malrik's Journal before climbing to the summit. Project the Journal handout to players!",
        },
      },
    ],
    dmTips: [
      { id: "Gunakan tombol 1-Klik 'Short Rest' setelah mengalahkan Vane bila HP party menipis sebelum duel puncak melawan Malrik!", en: "Use the 1-Click Short Rest button after defeating Vane if party HP is low before the summit Boss fight!" },
    ],
    triggers: [
      {
        id: "kapten_tenggelam",
        phrase: { id: "Kapten Tenggelam Vane", en: "Drowned Captain Vane" },
        category: "boss",
        npcQuote: {
          id: "“Laut mengambil kapalku sepuluh tahun lalu... tapi Pendeta Garam memberiku awak baru! Kalian mau ikut bergabung di dek terkutuk?”",
          en: "“The sea took my ship ten years back... but the Salt Priest gave me fresh hands! Care to join my drowned crew?”",
        },
        contextHint: {
          id: "MINI-BOSS Undead maritim yang memegang kunci sel di ikat pinggangnya.",
          en: "Maritime Undead MINI-BOSS wearing the cell keys on his belt.",
        },
        actions: [
          {
            id: "vane-hadapi",
            label: { id: "Tantang Vane & Rebut Kunci Sel (Combat / Taktik)", en: "Engage Vane & Claim Cell Keys" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "intimidation",
            skillLabel: { id: "Intimidation", en: "Intimidation" },
            dc: 14,
            onSuccess: {
              id: "Teriakan lantang kalian menggoyahkan kendali mantra garam di tubuh Vane—ia memulai pertempuran di /combat dalam keadaan ragu (Disadvantage inisiatif)!",
              en: "Your bold challenge rattles the salt-spell binding Vane—he starts /combat with Disadvantage on Initiative!",
            },
            onFailure: {
              id: "Vane tertawa dingin dan menghunus pedang karatan—mulai pertempuran MINI-BOSS di /combat!",
              en: "Vane laughs coldly and raises his rusted cutlass—launch MINI-BOSS combat in /combat!",
            },
          },
          {
            id: "vane-cleric-usir",
            label: { id: "Panggil Cahaya Suci untuk Memutus Rantai Garam Vane", en: "Invoke Sacred Light to Shatter Vane's Salt Binding" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "religion",
            skillLabel: { id: "Religion", en: "Religion" },
            dc: 12,
            classTags: ["Cleric", "Paladin"],
            onSuccess: {
              id: "Sinar suci membakar garam ungu di zirah Vane—ia langsung menerima 2d6 Radiant damage sebelum ronde 1 dimulai!",
              en: "Radiant light sears the violet salt off Vane's coat—he immediately takes 2d6 Radiant damage before Round 1!",
            },
            onFailure: {
              id: "Cahaya membutakan Vane sesaat tanpa memberi damage, lalu pertarungan dimulai.",
              en: "Light blinds Vane momentarily without damage as combat begins.",
            },
          },
        ],
      },
      {
        id: "jeruji_sel",
        phrase: { id: "Jeruji Besi Berkarat", en: "Rusted Iron Cell Bars" },
        category: "object",
        contextHint: {
          id: "Menahan 8 awak Bintang Utara; bisa dibuka dengan kunci Vane atau dibobol.",
          en: "Holds 8 Northstar sailors; opens with Vane's key or lockpicking.",
        },
        actions: [
          {
            id: "sel-buka-kunci",
            label: { id: "Buka Sel dengan Kunci Vane & Evakuasi Awak", en: "Unlock Cells with Vane's Key & Evacuate Crew" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "investigation",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Kedelapan pelaut tersadar perlahan dan langsung berlari menuju perahu Raka—Misi Penyelamatan Awak berhasil!",
              en: "All eight sailors blink awake and hustle toward Raka's boat—Crew Rescue objective complete!",
            },
            onFailure: {
              id: "Sel terbuka dengan aman.",
              en: "The cells open safely.",
            },
          },
          {
            id: "sel-rogue-bobol",
            label: { id: "Bobol Gembok Sel Secara Diam-Diam Saat Pertarungan", en: "Pick the Cell Lock Mid-Fight" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "sleight_of_hand",
            skillLabel: { id: "Sleight of Hand", en: "Sleight of Hand" },
            dc: 12,
            classTags: ["Rogue"],
            onSuccess: {
              id: "Gembok terbuka dalam 1 aksi! Kapten kapal Bintang Utara langsung membantu melempar lentera minyak ke Vane (memberi Advantage serangan berikutnya)!",
              en: "The lock pops in 1 action! The Northstar's captain hurls an oil flask at Vane, granting Advantage on the next attack!",
            },
            onFailure: {
              id: "Karat di gembok macet; perlu 1 giliran lagi atau ambil kunci dari Vane.",
              en: "Salt rust jams the tumbler; try again next turn or take Vane's key.",
            },
          },
        ],
      },
      {
        id: "meja_jurnal",
        phrase: { id: "Jurnal Kulit Basah Pendeta Malrik", en: "Priest Malrik's Salt-Crusted Journal" },
        category: "object",
        contextHint: {
          id: "Berisi rahasia mekanik Boss di puncak: Lentera Arwah hijau adalah sumber perisai kebal Malrik!",
          en: "Reveals the summit Boss mechanic: the green Soul Lantern fuels Malrik's shield!",
        },
        actions: [
          {
            id: "jurnal-telaah",
            label: { id: "Pelajari Diagram Lentera Arwah di Jurnal", en: "Study the Soul Lantern Diagram" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 11,
            onSuccess: {
              id: "Terbongkar! Selama Lentera Arwah menyala hijau, Malrik kebal setengah damage—menghancurkan kacanya (AC 12, HP 20) atau membalik tuas cerminnya akan langsung mematahkan perisainya!",
              en: "Cracked! While the Soul Lantern glows green, Malrik resists half damage—shattering its glass (AC 12, 20 HP) or flipping the mirror lever breaks his shield!",
            },
            onFailure: {
              id: "Kalian hanya menangkap bahwa Lentera di puncak adalah sumber kekuatan utama Malrik dan harus dimatikan.",
              en: "You gather only that the summit lantern powers Malrik and must be shut down.",
            },
          },
          {
            id: "jurnal-wizard-mantra",
            label: { id: "Hafalkan Kata Pembalik Segel Lentera Malrik", en: "Memorize Malrik's Reverse-Seal Incantation" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 10,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Kalian menghafal kata pembaliknya—di Babak 6 kalian bisa memurnikan Lentera Arwah dari jarak 30 kaki hanya dengan 1 Action tanpa merusak artefaknya!",
              en: "You memorize the counter-chant—in Act 6 you can purify the Soul Lantern from 30 ft away with 1 Action without breaking it!",
            },
            onFailure: {
              id: "Halaman kata pembaliknya sobek terkena air garam; kalian tetap tahu cara menghancurkan kacanya.",
              en: "The counter-chant page is water-ruined, though you still know to break its glass.",
            },
          },
        ],
      },
    ],
  },

  // =========================================================================
  // BABAK 6: PUNCAK LENTERA ARWAH, KLIMAKS MALRIK & EPILOG TELUK CERAH
  // =========================================================================
  {
    id: "mercusuar-act-6",
    chapterKey: "act6",
    actNumber: 6,
    actTitle: { id: "Babak 6 · Boss & Epilog", en: "Act 6 · Boss & Epilogue" },
    title: {
      id: "Badai di Ruang Lentera & Fajar Tanjung Kelabu",
      en: "Storm in the Lantern Room & Clear Skies Over Greycape",
    },
    locationName: { id: "Ruang Lentera Puncak Mercusuar", en: "Lighthouse Summit Lantern Room" },
    ambientMood: "volcano_boss",
    linkedEncounterName: {
      id: "BOSS: Pendeta Kabut Malrik & Lentera Arwah",
      en: "BOSS: Mist Priest Malrik & the Soul Lantern",
    },
    objectives: [
      { id: "merc-6-lentera", label: { id: "Matikan atau murnikan Lentera Arwah Hijau di tengah menara", en: "Disable or purify the Green Soul Lantern at center" } },
      { id: "merc-6-boss", label: { id: "Kalahkan BOSS Pendeta Kabut Malrik di puncak mercusuar", en: "Defeat BOSS Mist Priest Malrik at the summit" } },
      { id: "merc-6-epilog", label: { id: "Terima Lentera Penyingkap, 350 GP, & dengar kabar Naga Puncak Bara", en: "Claim Lantern of Revealing, 350 GP, & hear Ember Peak dragon news" } },
    ],
    blocks: [
      {
        kind: "read_aloud",
        text: {
          id: "Tangga spiral besi berakhir di puncak menara kaca yang diterpa angin badai dan petir jauh. Di tengah ruangan berputar perlahan [[lentera_arwah|Lentera Arwah Hijau]]—sumber kabut terkutuk yang memancarkan sinar zamrud pekat menembus malam laut. Di samping tuas cermin berdiri [[pendeta_malrik|Pendeta Kabut Malrik]] dalam jubah basah berjahit simbol garam, tongkat besinya berderak memancarkan energi gelap, dijaga oleh seorang [[penjaga_kubur|Penjaga Kubur Berzirah Basah]].",
          en: "The iron spiral stair opens into the storm-lashed glass summit. At center slowly revolves the [[lentera_arwah|Green Soul Lantern]]—beaming thick emerald fog out across the dark sea. Beside the mirror lever stands [[pendeta_malrik|Mist Priest Malrik]] in salt-stitched vestments, his iron staff crackling with dark mist, flanked by an [[penjaga_kubur|Armored Sea-Tomb Guard]].",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Malrik menoleh dengan senyum dingin yang nyaris tak terdengar di tengah gemuruh angin: “Lembah batu atau pelabuhan megah, semuanya akan tenggelam dalam kabut garam! Kalian datang terlalu lambat—jiwa teluk ini sudah milik Lentera!”",
          en: "Malrik turns with a chill smile cutting through the gale: “Stone valleys or proud harbors, all shall sink beneath the salt mist! You are too late—this bay's soul belongs to the Lantern!”",
        },
      },
      {
        kind: "dm_note",
        text: {
          id: "KLIMAKS BOSS: Jalankan pertarungan di /combat. Ingatkan pemain soal mekanik Lentera Arwah—begitu dimatikan atau dimurnikan, perisai damage resistance Malrik runtuh dan Penjaga Kubur kehilangan setengah tenaganya!",
          en: "BOSS CLIMAX: Run combat in /combat. Remind players of the Soul Lantern mechanic—once broken or purified, Malrik loses damage resistance and his guard weakens!",
        },
      },
      {
        kind: "read_aloud",
        text: {
          id: "Begitu Malrik tumbang dan api hijau berubah menjadi cahaya keemasan jernih, seluruh kabut ungu di Teluk Tanjung Kelabu pecah diterpa sinar matahari pagi. Lentera kuningan di tangan kalian kini murni menjadi [[lentera_penyingkap|Lentera Penyingkap (Lantern of Revealing)]]. Di dermaga, Kapten Bram dan keluarga pelaut menyambut dengan sorak haru serta 350 GP (+100 GP bila bukti Lord Corvin diserahkan)—tepat ketika sebuah [[hook_naga|Tongkang Kurcaci Berasap dari Puncak Bara]] berlabuh membawa utusan terluka yang memohon bantuan melawan seekor Naga Merah!",
          en: "As Malrik falls and emerald fire purifies into clear golden light, violet mist shatters across Greycape Bay under morning sun. The brass lamp cools into a purified [[lentera_penyingkap|Lantern of Revealing]]. At the pier, Captain Bram and reunited families cheer with 350 GP (+100 GP if Corvin's ledger was delivered)—just as a [[hook_naga|Scorched Dwarven Barge from Ember Peak]] docks carrying a wounded envoy begging for heroes to face a Red Dragon!",
        },
      },
    ],
    dmTips: [
      { id: "Proyeksikan gambar Lentera Arwah saat mulai pertarungan, lalu proyeksikan Lentera Penyingkap emas setelah menang!", en: "Project the Soul Lantern handout at battle start, then the golden Lantern of Revealing after victory!" },
    ],
    triggers: [
      {
        id: "lentera_arwah",
        phrase: { id: "Lentera Arwah Hijau", en: "Green Soul Lantern" },
        category: "object",
        contextHint: {
          id: "Mekanik kunci arena Boss: AC 12, HP 20, atau bisa dimatikan lewat tuas cermin / mantra pembalik.",
          en: "Key Boss arena mechanic: AC 12, 20 HP, or disable via mirror lever / reverse incantation.",
        },
        actions: [
          {
            id: "lentera-matikan",
            label: { id: "Tarik Tuas Cermin / Hancurkan Kaca Lentera", en: "Jam the Mirror Lever or Smash the Glass" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "sleight_of_hand",
            skillLabel: { id: "Sleight of Hand / Attack", en: "Sleight of Hand / Attack" },
            dc: 13,
            onSuccess: {
              id: "Kaca hijau retak dan kabut buyar—perisai Malrik runtuh total dan ia langsung Stunned sampai akhir giliran berikutnya!",
              en: "Green glass shatters and mist disperses—Malrik's shield collapses and he is Stunned until end of his next turn!",
            },
            onFailure: {
              id: "Tuas macet sebagian; Lentera masih menyala namun retak (serangan berikutnya otomatis memecahkannya).",
              en: "The lever jams halfway; the lantern cracks (the next strike automatically shatters it).",
            },
          },
          {
            id: "lentera-arcane-murni",
            label: { id: "Ucapkan Mantra Pembalik dari Jurnal Malrik", en: "Cast the Reverse-Seal Chant from Malrik's Journal" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "arcana",
            skillLabel: { id: "Arcana", en: "Arcana" },
            dc: 12,
            classTags: ["Wizard", "Sorcerer", "Warlock"],
            onSuccess: {
              id: "Api hijau berubah emas seketika—Malrik terkena 3d6 Radiant backlash dan Lentera Penyingkap tetap utuh sempurna!",
              en: "Green fire flashes gold instantly—Malrik eats 3d6 Radiant backlash and the Lantern of Revealing survives intact!",
            },
            onFailure: {
              id: "Mantra melemahkan sinarnya setengah kekuatan, mengurangi aura kabut di arena.",
              en: "The chant dims the beam by half, weakening the arena mist.",
            },
          },
        ],
      },
      {
        id: "pendeta_malrik",
        phrase: { id: "Pendeta Kabut Malrik", en: "Mist Priest Malrik" },
        category: "boss",
        npcQuote: {
          id: "“Kultus Lentera Garam tidak akan berakhir di menara ini—tapi kalian tidak akan hidup untuk melihatnya!”",
          en: "“The Salt Lantern Cult does not end in this tower—but you won't live to see what comes next!”",
        },
        contextHint: {
          id: "BOSS perapal mantra Necromancy; lemah bila didekati petarung jarak dekat setelah Lentera padam.",
          en: "Necromancer BOSS; vulnerable in melee once the Soul Lantern is disabled.",
        },
        actions: [
          {
            id: "malrik-duel",
            label: { id: "Buka Konfrontasi BOSS di Combat Tracker", en: "Start BOSS Confrontation in Combat" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "insight",
            skillLabel: { id: "Insight", en: "Insight" },
            dc: 13,
            onSuccess: {
              id: "Kalian membaca gerakan tangan Malrik sebelum ia merapal kabut—party mendapat Advantage pada Saving Throw pertama di duel ini!",
              en: "You read Malrik's somatic cues early—the party gains Advantage on its first Saving Throw this fight!",
            },
            onFailure: {
              id: "Malrik melancarkan gelombang dingin pembuka—pertarungan BOSS dimulai di /combat!",
              en: "Malrik unleashes an opening chill wave—BOSS combat begins in /combat!",
            },
          },
        ],
      },
      {
        id: "penjaga_kubur",
        phrase: { id: "Penjaga Kubur Berzirah Basah", en: "Armored Sea-Tomb Guard" },
        category: "obstacle",
        contextHint: {
          id: "Ksatria undead berat pelindung Malrik; bergerak lambat di lantai kaca licin.",
          en: "Heavy undead bodyguard protecting Malrik; slow on wet glass floors.",
        },
        actions: [
          {
            id: "penjaga-dorong",
            label: { id: "Jatuhkan Penjaga Zirah ke Lantai Basah", en: "Shove the Armored Guard on the Slick Floor" },
            rollMode: "check",
            checkType: "skill",
            skillKey: "athletics",
            skillLabel: { id: "Athletics", en: "Athletics" },
            dc: 13,
            onSuccess: {
              id: "Zirah beratnya terpeleset jatuh Prone, membuka jalur lurus menuju Malrik dan Lentera!",
              en: "His heavy armor skids Prone, opening a clear lane straight to Malrik and the Lantern!",
            },
            onFailure: {
              id: "Penjaga bertahan kokoh dengan perisai besinya dan menghalangi jalan.",
              en: "The guard braces behind his iron shield and holds the line.",
            },
          },
        ],
      },
      {
        id: "lentera_penyingkap",
        phrase: { id: "Lentera Penyingkap (Lantern of Revealing)", en: "Lantern of Revealing" },
        category: "object",
        contextHint: {
          id: "Magic item Uncommon: mengungkap makhluk/objek tak kasatmata (Invisible) dalam radius 30 kaki.",
          en: "Uncommon magic item: reveals invisible creatures and objects within 30 feet.",
        },
        actions: [
          {
            id: "penyingkap-terima",
            label: { id: "Klaim Lentera Penyingkap & Hadiah 350 GP Kapten Bram", en: "Claim Lantern of Revealing & 350 GP Reward" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "history",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Party membawa pulang Lentera Penyingkap, 350 GP (+100 GP bonus bukti Corvin), dan hak pelayaran gratis di Tanjung Kelabu!",
              en: "Party claims the Lantern of Revealing, 350 GP (+100 GP Corvin bonus), and free sea passage from Greycape!",
            },
            onFailure: {
              id: "Hadiah tetap diterima penuh.",
              en: "Rewards granted in full.",
            },
          },
        ],
      },
      {
        id: "hook_naga",
        phrase: { id: "Tongkang Kurcaci Berasap dari Puncak Bara", en: "Scorched Dwarven Barge from Ember Peak" },
        category: "clue",
        npcQuote: {
          id: "“Raja Thorgar memanggil pahlawan! Naga Merah Ignisrax merebut Tambang Mithral dan Putri Valka hilang di lereng gunung!”",
          en: "“King Thorgar calls for heroes! Red Dragon Ignisrax seized the Mithral Mine and Princess Valka is missing on the slope!”",
        },
        contextHint: {
          id: "Jembatan epik menuju Paket 3: Benteng Bara Sang Naga (Level 5–6).",
          en: "Epic bridge to Pack 3: Ember Keep of the Dragon (Level 5–6).",
        },
        actions: [
          {
            id: "hook-naga-terima",
            label: { id: "Terima Undangan Raja Thorgar ke Khaz-Raka", en: "Accept King Thorgar's Summons to Khaz-Raka" },
            rollMode: "auto",
            checkType: "skill",
            skillKey: "history",
            skillLabel: { id: "Otomatis", en: "Automatic" },
            dc: 0,
            onSuccess: {
              id: "Utusan kurcaci langsung menyiapkan tumpangan menuju Benteng Khaz-Raka di kaki Pegunungan Puncak Bara!",
              en: "The dwarven envoy arranges immediate passage toward Khaz-Raka Citadel beneath Ember Peak!",
            },
            onFailure: {
              id: "Undangan tetap tersimpan untuk sesi berikutnya.",
              en: "The summons remains ready for next session.",
            },
          },
        ],
      },
    ],
  },
];
