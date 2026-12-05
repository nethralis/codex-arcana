export type Locale = "en" | "id";

export interface TranslationDict {
  nav: {
    dashboard: string;
    campaigns: string;
    characters: string;
    party: string;
    dice: string;
    world: string;
    combat: string;
    compendium: string;
    journal: string;
    homebrew: string;
    printables: string;
    settings: string;
  };
  topbar: {
    noActiveCampaign: string;
    yourCampaigns: string;
    noCampaignsYet: string;
    createNewCampaign: string;
    joinWithCode: string;
    searchPlaceholder: string;
    searchShort: string;
    roll: string;
    notificationsTitle: string;
    markRead: string;
    noDispatches: string;
    profileSettings: string;
    signOut: string;
    ruleset: string;
    dungeonMaster: string;
    player: string;
  };
  dashboard: {
    sanctumLabel: string;
    welcomeBack: string;
    seatedAt: string;
    asRole: string;
    emptyWelcome: string;
    createCampaign: string;
    createCharacter: string;
    joinCampaign: string;
    startEncounter: string;
    rollDice: string;
    activeCampaign: string;
    allCampaigns: string;
    noActiveSelected: string;
    foundCampaign: string;
    enterInviteCode: string;
    upcomingSession: string;
    noUpcomingSession: string;
    scheduleSession: string;
    recentCampaigns: string;
    switchBtn: string;
    yourCharacters: string;
    manage: string;
    noCharacters: string;
    partyRoster: string;
    partyView: string;
    recentJournal: string;
    openJournal: string;
    recentActivity: string;
    quickDiceRoller: string;
    openDiceHall: string;
  };
  dice: {
    hallEyebrow: string;
    hallTitle: string;
    hallSubtitle: string;
    diceCount: string;
    modifier: string;
    normal: string;
    advantage: string;
    disadvantage: string;
    partyRoll: string;
    dmOnlyRoll: string;
    privateRoll: string;
    rollAction: string;
    rolling: string;
    criticalHit: string;
    naturalOne: string;
    recentRolls: string;
    recorded: string;
    emptyHistory: string;
    trayReady: string;
    presetsTitle: string;
  };
  builder: {
    backToRoster: string;
    title: string;
    previous: string;
    continue: string;
    createCharacter: string;
    creating: string;
    stepPrefix: string;
    appearanceTitle: string;
    appearanceSubtitle: string;
    randomizeAppearance: string;
    unnamedHero: string;
    previewRaceLabel: string;
    allRaces: string;
    portraitModelsLabel: string;
    facialExpressionLabel: string;
    expressions: [string, string, string, string];
    genderPresentation: string;
    genderMale: string;
    genderFemale: string;
    genderCustom: string;
    genderCustomPlaceholder: string;
    portraitStyleLabel: string;
    step2Title: string;
    step2RaceNote: string;
    step3ClassNote: string;
    hpFull: string;
    mpReady: string;
    // Step 1
    step1Title: string;
    step1Subtitle: string;
    characterName: string;
    startingLevel: string;
    genderOptional: string;
    alignmentOptional: string;
    ageOptional: string;
    portraitUrlUpload: string;
    upload: string;
    assignCampaign: string;
    standaloneUnassigned: string;
    appearanceNotes: string;
    personalityTraits: string;
    backstory: string;
    // Step 2
    step2Subtitle: string;
    traitsLabel: string;
    languagesLabel: string;
    // Step 3
    step3Title: string;
    step3Subtitle: string;
    primaryLabel: string;
    savesLabel: string;
    overviewLabel: string;
    weaponsLabel: string;
    armorLabel: string;
    subclassLabel: string;
    unlocksLv3: string;
    chooseAtLv3: string;
    selectSubclass: string;
    // Step 4
    step4Title: string;
    step4Subtitle: string;
    skillsLabel: string;
    featureLabel: string;
    toolsLabel: string;
    kitItemsLabel: string;
    // Step 5
    step5Title: string;
    step5Subtitle: string;
    standardArray: string;
    pointBuy: string;
    manual: string;
    pointBuyBudget: string;
    spentLabel: string;
    remainingLabel: string;
    // Step 6
    step6Title: string;
    passivePerception: string;
    savingThrows: string;
    toolProficiencies: string;
    none: string;
    // Step 7
    step7Title: string;
    step7Subtitle: string;
    resetPack: string;
    goldGp: string;
    searchEquipment: string;
    initialSpells: string;
    selectedCount: string;
    swapSpellsHint: string;
    // Step 8
    step8Title: string;
    step8Subtitle: string;
    validatedBadge: string;
    maxHitPoints: string;
    armorClass: string;
    proficientSkills: string;
    startingItems: string;
    startingGold: string;
    steps: [string, string, string, string, string, string, string, string];
    // Additional wizard labels, placeholders & manual portrait creator
    namePlaceholder: string;
    genderPlaceholder: string;
    agePlaceholder: string;
    bonusLanguagePlaceholder: string;
    bonusLanguageChoice: string;
    levelLabel: string;
    cantripLabel: string;
    feetUnit: string;
    alignments: Record<string, string>;
    sizes: Record<string, string>;
    abilityNames: Record<"str" | "dex" | "con" | "int" | "wis" | "cha", string>;
    itemCategories: Record<string, string>;
    customPortraitTitle: string;
    customPortraitDesc: string;
    openSdvCreatorBtn: string;
    uploadPngBtn: string;
    uploadingBtn: string;
    customPortraitActiveBadge: string;
    useDefaultPresetBtn: string;
    toastPortraitTooLarge: string;
    toastPortraitUploaded: string;
    toastEnterNameStep1: string;
    toastEnterNameMin2: string;
    toastFixAbilities: string;
    toastInvalidAbilities: string;
    toastClassSkillLimit: string;
    toastExpertiseLimit: string;
    toastCreateFailed: string;
    toastCreatedSuccess: string;
  };
  world: {
    eyebrow: string;
    titleFallback: string;
    dmSubtitle: string;
    playerSubtitle: string;
    dmMode: string;
    playerView: string;
    searchPlaceholder: string;
    locations: string;
    npcs: string;
    activeQuests: string;
    factions: string;
    atlasTab: string;
    npcsTab: string;
    questsTab: string;
    factionsTab: string;
    dmToolsTab: string;
    newLocation: string;
    newNpc: string;
    newQuest: string;
    newFaction: string;
    placePin: string;
    selectCampaignFirst: string;
    goToCampaigns: string;
  };
  homebrew: {
    eyebrow: string;
    title: string;
    subtitle: string;
    forgeBtn: string;
    searchPlaceholder: string;
    allCategories: string;
    allVisible: string;
    createdByMe: string;
    privateVis: string;
    campaignVis: string;
    sharedVis: string;
    emptyTitle: string;
    emptySubtitle: string;
    createFirst: string;
  };
  campaigns: {
    eyebrow: string;
    title: string;
    subtitle: string;
    allCampaignsBack: string;
    openWorkspace: string;
    setActive: string;
    activeBadge: string;
    membersTab: string;
    notesTab: string;
    timelineTab: string;
    sessionsTab: string;
    analyticsTab: string;
    settingsTab: string;
    dmOnlyBadge: string;
    partyVisibleBadge: string;
    inviteCodeLabel: string;
    copyInvite: string;
    regenerateInvite: string;
    partyMembersStat: string;
    avgPartyLevelStat: string;
    avgPartyAcStat: string;
    combinedHpStat: string;
    linkCharacterTitle: string;
    linkCharacterSubtitle: string;
    noCharacterLinked: string;
    newSession: string;
    addNote: string;
    addTimelineEvent: string;
    saveSettings: string;
    deleteCampaign: string;
  };
  analytics: {
    totalRolls: string;
    avgPrefix: string;
    natural20s: string;
    critRate: string;
    natural1s: string;
    fumbleTracker: string;
    questProgress: string;
    completedLabel: string;
    diceDistributionTitle: string;
    campaignRollsLabel: string;
    emptyDiceHint: string;
    partyHpTitle: string;
    currentVsMaxHp: string;
    emptyPartyHint: string;
    questBreakdownTitle: string;
    emptyQuestsHint: string;
    worldFootprintTitle: string;
    sessionsLabel: string;
    locationsLabel: string;
    npcsLabel: string;
    factionsLabel: string;
    rlsFootnote: string;
  };
  combat: {
    eyebrow: string;
    title: string;
    subtitle: string;
    newEncounter: string;
    deleteEncounter: string;
    startCombat: string;
    endCombat: string;
    prevTurn: string;
    nextTurn: string;
    roundLabel: string;
    liveSync: string;
    noCampaignTitle: string;
    noEncountersTitle: string;
    dmOnlySetup: string;
    damageBtn: string;
    healBtn: string;
  };
  compendium: {
    eyebrow: string;
    title: string;
    subtitlePrefix: string;
    spellsTab: string;
    monstersTab: string;
    equipmentTab: string;
    rulesTab: string;
    coreSkillsTitle: string;
    advancementTitle: string;
    levelCol: string;
    xpCol: string;
    profCol: string;
    sourcesTitle: string;
  };
  spells: {
    eyebrow: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    favoritesBtn: string;
    assignToLabel: string;
    allClasses: string;
    allLevels: string;
    cantripOption: string;
    levelPrefix: string;
    allSchools: string;
    anyCastingTime: string;
    actionTime: string;
    bonusActionTime: string;
    reactionTime: string;
    concentrationAny: string;
    concentrationYes: string;
    concentrationNo: string;
    showingPrefix: string;
    showingSuffix: string;
    sourceLabel: string;
    emptyState: string;
    detailsBtn: string;
    knownBtn: string;
    addBtn: string;
    castingTimeLabel: string;
    rangeLabel: string;
    componentsLabel: string;
    durationLabel: string;
    concentrationPrefix: string;
    higherLevelLabel: string;
    classesLabel: string;
    cantripBadge: string;
    ritualTag: string;
    schools: Record<string, string>;
    toastFavFailed: string;
    toastNeedChar: string;
    toastAddedPrefix: string;
    toastAddFailed: string;
  };
  monsters: {
    eyebrow: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    encounterLabel: string;
    customMonsterBtn: string;
    allCr: string;
    allTypes: string;
    allSizes: string;
    allEnvironments: string;
    showingPrefix: string;
    showingSuffix: string;
    sourceBadge: string;
    emptyState: string;
    viewStatblockBtn: string;
    addToEncounterBtn: string;
    armorClassLabel: string;
    hitPointsLabel: string;
    speedLabel: string;
    savingThrowsLabel: string;
    skillsLabel: string;
    resistancesLabel: string;
    immunitiesLabel: string;
    vulnerabilitiesLabel: string;
    sensesLabel: string;
    languagesLabel: string;
    traitsHeading: string;
    actionsHeading: string;
    bonusActionsHeading: string;
    reactionsHeading: string;
    legendaryActionsHeading: string;
    sourcePrefix: string;
    createModalTitle: string;
    createModalDesc: string;
    nameLabel: string;
    namePlaceholder: string;
    creatureTypeLabel: string;
    sizeLabel: string;
    hitDiceLabel: string;
    xpValueLabel: string;
    signatureActionLabel: string;
    actionDetailsLabel: string;
    loreDescLabel: string;
    saveMonsterBtn: string;
    toastNeedEncounter: string;
    toastAddedPrefix: string;
    toastAddFailed: string;
    toastCreateFailed: string;
    toastCreatedPrefix: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    validatedBadge: string;
    placeholder: string;
    runTool: string;
    saveNpcBtn: string;
    postQuestBtn: string;
    uploadMap: string;
    replaceMap: string;
    useGrid: string;
  };
  characters: {
    eyebrow: string;
    title: string;
    subtitle: string;
    createBtn: string;
    emptyTitle: string;
    emptySubtitle: string;
    openSheet: string;
  };
  party: {
    eyebrow: string;
    title: string;
    subtitle: string;
    yourAvailability: string;
    available: string;
    tentative: string;
    unavailable: string;
    noCampaignTitle: string;
  };
  journal: {
    eyebrow: string;
    title: string;
    subtitle: string;
    newSession: string;
    emptyTitle: string;
  };
  common: {
    cancel: string;
    save: string;
    saved: string;
    delete: string;
    edit: string;
    loading: string;
    language: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  en: {
    nav: {
      dashboard: "Dashboard",
      campaigns: "Campaigns",
      characters: "Characters",
      party: "Party",
      dice: "Dice Hall",
      world: "World",
      combat: "Combat",
      compendium: "Compendium",
      journal: "Journal",
      homebrew: "Homebrew",
      printables: "Print & Assets",
      settings: "Settings",
    },
    topbar: {
      noActiveCampaign: "No Active Campaign",
      yourCampaigns: "Your Campaigns",
      noCampaignsYet: "You have not joined or created a campaign yet.",
      createNewCampaign: "Create New Campaign",
      joinWithCode: "Join with Invite Code",
      searchPlaceholder: "Search campaigns, characters, or jump to a module…",
      searchShort: "Search…",
      roll: "Roll",
      notificationsTitle: "Chronicle Dispatches",
      markRead: "Mark read",
      noDispatches: "No campaign dispatches yet.",
      profileSettings: "Profile & Settings",
      signOut: "Sign Out",
      ruleset: "Ruleset",
      dungeonMaster: "Dungeon Master",
      player: "Player",
    },
    dashboard: {
      sanctumLabel: "Adventurer's Sanctum",
      welcomeBack: "Welcome back",
      seatedAt: "Currently seated at",
      asRole: "as",
      emptyWelcome:
        "Create a campaign as Dungeon Master, join an existing table with a party code, or forge a character.",
      createCampaign: "Create Campaign",
      createCharacter: "Create Character",
      joinCampaign: "Join Campaign",
      startEncounter: "Start Encounter",
      rollDice: "Roll Dice",
      activeCampaign: "Active Campaign",
      allCampaigns: "All campaigns",
      noActiveSelected: "No active campaign selected yet.",
      foundCampaign: "Found a Campaign",
      enterInviteCode: "Enter Invite Code",
      upcomingSession: "Upcoming Session",
      noUpcomingSession: "No upcoming session scheduled yet.",
      scheduleSession: "Schedule Session",
      recentCampaigns: "Recently Accessed Campaigns",
      switchBtn: "Switch",
      yourCharacters: "Your Characters",
      manage: "Manage",
      noCharacters: "No adventurers on your roster yet.",
      partyRoster: "Party Roster",
      partyView: "Party view",
      recentJournal: "Recent Journal Entries",
      openJournal: "Open journal",
      recentActivity: "Recent Activity",
      quickDiceRoller: "Quick Dice Roller",
      openDiceHall: "Open Dice Hall",
    },
    dice: {
      hallEyebrow: "Polyhedral Arena",
      hallTitle: "Dice Hall",
      hallSubtitle:
        "Cast animated polyhedral dice with advantage, keep/drop formulas, and server-verified rolls.",
      diceCount: "Dice",
      modifier: "Mod",
      normal: "Normal",
      advantage: "Adv",
      disadvantage: "Dis",
      partyRoll: "Party Roll",
      dmOnlyRoll: "To DM Only",
      privateRoll: "Private",
      rollAction: "Roll Dice",
      rolling: "Rolling…",
      criticalHit: "Critical Hit!",
      naturalOne: "Natural 1",
      recentRolls: "Recent Rolls",
      recorded: "recorded",
      emptyHistory:
        "No dice cast yet. Pick a polyhedral die or enter notation like 2d6+3.",
      trayReady: "Ready to roll",
      presetsTitle: "Quick RPG Presets",
    },
    builder: {
      backToRoster: "Back to Character Roster",
      title: "Character Builder",
      previous: "Previous",
      continue: "Continue",
      createCharacter: "Create Character",
      creating: "Inscribing…",
      stepPrefix: "Step",
      appearanceTitle: "RPG Pixel-Art Portrait Studio",
      appearanceSubtitle:
        "Choose your race gender (Male / Female), portrait style, and facial expression.",
      randomizeAppearance: "Randomize Look",
      unnamedHero: "Unnamed Hero",
      previewRaceLabel: "Preview Race / Species in Studio",
      allRaces: "All Races",
      portraitModelsLabel: "Pixel-Art Portrait Models",
      facialExpressionLabel: "Facial Expression",
      expressions: ["Neutral", "Battle", "Focused", "Emotive"],
      genderPresentation: "Gender",
      genderMale: "Male",
      genderFemale: "Female",
      genderCustom: "Custom",
      genderCustomPlaceholder: "Enter custom gender…",
      portraitStyleLabel: "Portrait Style",
      step2Title: "Species & Portrait",
      step2RaceNote:
        "Species defines your ancestry, traits, speed, and base appearance — Class (your profession & combat role) is chosen separately in Step 3.",
      step3ClassNote:
        "Class is your adventuring profession & combat style — freely combine any Class with any Species!",
      hpFull: "Full",
      mpReady: "Ready",
      step1Title: "Identity & Chronicle",
      step1Subtitle:
        "Establish your adventurer's name, HD portrait, alignment, and personal history.",
      characterName: "Character Name *",
      startingLevel: "Starting Level",
      genderOptional: "Gender Presentation (optional)",
      alignmentOptional: "Alignment (optional)",
      ageOptional: "Age (optional)",
      portraitUrlUpload: "Portrait URL or Upload (optional)",
      upload: "Upload",
      assignCampaign: "Assign to Campaign (optional)",
      standaloneUnassigned: "Standalone (Unassigned)",
      appearanceNotes: "Appearance",
      personalityTraits: "Personality Traits",
      backstory: "Backstory",
      step2Subtitle:
        "Choose your adventurer's ancestry, size, movement speed, languages, and innate traits.",
      traitsLabel: "Traits",
      languagesLabel: "Languages",
      step3Title: "Class & Subclass",
      step3Subtitle:
        "Select your martial or arcane calling, hit die, saving throw proficiencies, and subclass.",
      primaryLabel: "Primary",
      savesLabel: "Saves",
      overviewLabel: "Overview",
      weaponsLabel: "Weapons",
      armorLabel: "Armor",
      subclassLabel: "Subclass",
      unlocksLv3: "(unlocks Lv 3)",
      chooseAtLv3: "Choose at Level 3",
      selectSubclass: "Select Subclass",
      step4Title: "Background",
      step4Subtitle:
        "Choose your past vocation — granting two skill proficiencies, tool training, and a background feature.",
      skillsLabel: "Skills",
      featureLabel: "Feature",
      toolsLabel: "Tools",
      kitItemsLabel: "Kit items",
      step5Title: "Ability Scores",
      step5Subtitle:
        "Allocate scores via Standard Array, 27-point Point Buy, or Manual entry.",
      standardArray: "Standard Array",
      pointBuy: "Point Buy (27)",
      manual: "Manual",
      pointBuyBudget: "Point Buy Budget",
      spentLabel: "spent",
      remainingLabel: "remaining",
      step6Title: "Skills, Saves & Proficiencies",
      passivePerception: "Passive Perception",
      savingThrows: "Saving Throws",
      toolProficiencies: "Tool Proficiencies",
      none: "None",
      step7Title: "Starting Equipment",
      step7Subtitle: "Select starting weapons, armor, shields, and gear. Carried:",
      resetPack: "Reset Pack",
      goldGp: "Gold (GP):",
      searchEquipment: "Search SRD weapons, armor, shields, packs, tools…",
      initialSpells: "Initial Spells",
      selectedCount: "selected",
      swapSpellsHint: "You can add or swap spells anytime on your Character Sheet.",
      step8Title: "Review & Inscribe Character",
      step8Subtitle:
        "Confirm your character sheet summary before saving to PostgreSQL.",
      validatedBadge: "Validated",
      maxHitPoints: "Max Hit Points",
      armorClass: "Armor Class",
      proficientSkills: "Proficient Skills",
      startingItems: "Starting Items",
      startingGold: "Starting Gold",
      steps: [
        "Identity",
        "Species",
        "Class",
        "Background",
        "Abilities",
        "Skills",
        "Equipment",
        "Review",
      ],
      namePlaceholder: "e.g. Kaelen Ashwood",
      genderPlaceholder: "e.g. Male, Female, Neutral",
      agePlaceholder: "e.g. 28, 120",
      bonusLanguagePlaceholder: "Bonus language",
      bonusLanguageChoice: "1 bonus language of choice",
      levelLabel: "Level",
      cantripLabel: "Cantrip",
      feetUnit: "ft",
      alignments: {
        "Lawful Good": "Lawful Good",
        "Neutral Good": "Neutral Good",
        "Chaotic Good": "Chaotic Good",
        "Lawful Neutral": "Lawful Neutral",
        "True Neutral": "True Neutral",
        "Chaotic Neutral": "Chaotic Neutral",
        "Lawful Evil": "Lawful Evil",
        "Neutral Evil": "Neutral Evil",
        "Chaotic Evil": "Chaotic Evil",
        Unaligned: "Unaligned",
      },
      sizes: {
        Tiny: "Tiny",
        Small: "Small",
        Medium: "Medium",
        Large: "Large",
        Huge: "Huge",
        Gargantuan: "Gargantuan",
      },
      abilityNames: {
        str: "Strength",
        dex: "Dexterity",
        con: "Constitution",
        int: "Intelligence",
        wis: "Wisdom",
        cha: "Charisma",
      },
      itemCategories: {
        weapon: "Weapon",
        armor: "Armor",
        shield: "Shield",
        gear: "Adventuring Gear",
        tool: "Tool",
        consumable: "Consumable",
        magic: "Magic Item",
        pack: "Equipment Pack",
        ammunition: "Ammunition",
      },
      customPortraitTitle: "Create Custom Portrait Manually",
      customPortraitDesc:
        "Want a bespoke look for Human, Elf, or Halfling? Design your own pixel portrait in Stardew Character Creator, then upload the PNG directly here.",
      openSdvCreatorBtn: "Open Stardew Character Creator",
      uploadPngBtn: "Upload PNG",
      uploadingBtn: "Uploading…",
      customPortraitActiveBadge: "Custom portrait active",
      useDefaultPresetBtn: "Use Pixel Preset",
      toastPortraitTooLarge: "Portrait must be smaller than 5 MB.",
      toastPortraitUploaded: "Portrait uploaded successfully!",
      toastEnterNameStep1: "Enter your character's name in Step 1 first.",
      toastEnterNameMin2:
        "Enter a character name (at least 2 characters) to continue.",
      toastFixAbilities: "Fix ability score allocation before continuing.",
      toastInvalidAbilities: "Invalid ability scores.",
      toastClassSkillLimit: "This class chooses up to {count} class skills.",
      toastExpertiseLimit: "Choose up to {count} Expertise skills.",
      toastCreateFailed: "Character creation failed.",
      toastCreatedSuccess: "{name} has been inscribed!",
    },
    world: {
      eyebrow: "World Gazetteer & DM Workspace",
      titleFallback: "Realm Atlas & Lore",
      dmSubtitle:
        "Dungeon Master access — manage hierarchical locations, clickable map pins, factions, NPCs with isolated DM-only secrets, and quest objectives.",
      playerSubtitle:
        "Player Gazetteer view — DM-only lore, hidden factions, and secret NPC motives are strictly isolated by database RLS.",
      dmMode: "Dungeon Master Mode",
      playerView: "Player View",
      searchPlaceholder: "Search lore, NPCs, quests…",
      locations: "Locations",
      npcs: "NPCs",
      activeQuests: "Active Quests",
      factions: "Factions",
      atlasTab: "Atlas & Locations",
      npcsTab: "NPCs & Secrets",
      questsTab: "Quests",
      factionsTab: "Factions",
      dmToolsTab: "DM Generators",
      newLocation: "New Location",
      newNpc: "New NPC",
      newQuest: "New Quest",
      newFaction: "New Faction",
      placePin: "Place Pin",
      selectCampaignFirst: "Select or Create a Campaign First",
      goToCampaigns: "Go to Campaigns",
    },
    homebrew: {
      eyebrow: "Isolated Custom Content · Source: HOMEBREW",
      title: "Homebrew Workshop",
      subtitle:
        "Forge custom spells, subclasses, species, magic items, monsters, and house rules — cleanly separated from official SRD 5.1 & 5.2 compendiums.",
      forgeBtn: "Forge Homebrew",
      searchPlaceholder: "Search homebrew by name, tag, or rules text…",
      allCategories: "All Categories",
      allVisible: "All Visible",
      createdByMe: "Created by Me",
      privateVis: "Private",
      campaignVis: "Campaign",
      sharedVis: "Shared",
      emptyTitle: "Your Anvil Awaits",
      emptySubtitle:
        "No homebrew entries match your current filter. Forge a custom spell, magic item, subclass, monster, or house rule to share with your campaign.",
      createFirst: "Create First Homebrew",
    },
    campaigns: {
      eyebrow: "Table Management",
      title: "Campaigns",
      subtitle:
        "Create campaigns as Dungeon Master, manage party roles, secret DM notes, timeline, and session chronicles.",
      allCampaignsBack: "All Campaigns",
      openWorkspace: "Open Campaign",
      setActive: "Set Active",
      activeBadge: "Active",
      membersTab: "Party & Roles",
      notesTab: "Campaign Notes",
      timelineTab: "Timeline",
      sessionsTab: "Sessions & Journal",
      analyticsTab: "Analytics",
      settingsTab: "Campaign Settings",
      dmOnlyBadge: "DM Only",
      partyVisibleBadge: "Party Shared",
      inviteCodeLabel: "Invite Code",
      copyInvite: "Copy Code",
      regenerateInvite: "Regenerate Code",
      partyMembersStat: "Party Members",
      avgPartyLevelStat: "Avg Party Level",
      avgPartyAcStat: "Avg Party AC",
      combinedHpStat: "Combined HP",
      linkCharacterTitle: "Your Active Character in this Campaign",
      linkCharacterSubtitle:
        "Link one of your characters so your party sees your vitals on the roster.",
      noCharacterLinked: "No Character Linked",
      newSession: "New Session",
      addNote: "New Note",
      addTimelineEvent: "Add Milestone",
      saveSettings: "Save Settings",
      deleteCampaign: "Delete Campaign",
    },
    analytics: {
      totalRolls: "Total Rolls",
      avgPrefix: "Avg",
      natural20s: "Natural 20s",
      critRate: "crit rate",
      natural1s: "Natural 1s",
      fumbleTracker: "Fumble streak tracker",
      questProgress: "Quest Progress",
      completedLabel: "completed",
      diceDistributionTitle: "Dice Roll Distribution",
      campaignRollsLabel: "Campaign rolls",
      emptyDiceHint: "Roll dice in this campaign to populate live distribution charts.",
      partyHpTitle: "Party HP Readiness",
      currentVsMaxHp: "Current vs Max HP",
      emptyPartyHint: "Link characters to this campaign to visualize party HP readiness.",
      questBreakdownTitle: "Quest Status Breakdown",
      emptyQuestsHint: "No quests logged yet in World Gazetteer.",
      worldFootprintTitle: "World Footprint & Chronicle Density",
      sessionsLabel: "Sessions",
      locationsLabel: "Locations",
      npcsLabel: "NPCs",
      factionsLabel: "Factions",
      rlsFootnote:
        "Metrics are calculated deterministically from live PostgreSQL records filtered by your campaign role's Row Level Security policies.",
    },
    combat: {
      eyebrow: "Tactical Encounter Arena",
      title: "Combat Tracker",
      subtitle:
        "Track initiative order, turn action economy, HP & Temp HP, Concentration saves, conditions, and live Realtime sync.",
      newEncounter: "New Encounter",
      deleteEncounter: "Delete Encounter",
      startCombat: "Start Combat",
      endCombat: "End Combat",
      prevTurn: "Prev",
      nextTurn: "Next Turn",
      roundLabel: "Round",
      liveSync: "Live Sync",
      noCampaignTitle: "Select a Campaign to Track Combat",
      noEncountersTitle: "No Encounters Prepared Yet",
      dmOnlySetup: "Ask your Dungeon Master to start an encounter.",
      damageBtn: "Damage",
      healBtn: "Heal",
    },
    compendium: {
      eyebrow: "System Reference Document (SRD)",
      title: "Compendium",
      subtitlePrefix:
        "Spellbook, Monster Bestiary, Equipment Catalog, and Core Rules for",
      spellsTab: "Spellbook",
      monstersTab: "Monsters",
      equipmentTab: "Equipment",
      rulesTab: "Rules & Sources",
      coreSkillsTitle: "Core Skills",
      advancementTitle: "Character Advancement (Levels 1–20)",
      levelCol: "Level",
      xpCol: "Experience Points",
      profCol: "Proficiency Bonus",
      sourcesTitle: "Registered Content Sources",
    },
    spells: {
      eyebrow: "Arcane & Divine Grimoire",
      title: "Spellbook",
      subtitle:
        "Search SRD spells by school, class, level, casting time, and concentration — bookmark favorites or add directly to your character.",
      searchPlaceholder:
        "Search spells by name or effect (e.g. Fireball, radiant, teleport)…",
      favoritesBtn: "Favorites",
      assignToLabel: "Add to:",
      allClasses: "All Classes",
      allLevels: "All Levels",
      cantripOption: "Cantrip (0)",
      levelPrefix: "Level",
      allSchools: "All Schools",
      anyCastingTime: "Any Casting Time",
      actionTime: "Action",
      bonusActionTime: "Bonus Action",
      reactionTime: "Reaction",
      concentrationAny: "Concentration: Any",
      concentrationYes: "Requires Concentration",
      concentrationNo: "No Concentration",
      showingPrefix: "Showing",
      showingSuffix: "SRD spells",
      sourceLabel: "Source: SRD 5.2 (CC-BY-4.0)",
      emptyState: "No spells match the active filters.",
      detailsBtn: "Details",
      knownBtn: "Known",
      addBtn: "Add",
      castingTimeLabel: "Casting Time",
      rangeLabel: "Range",
      componentsLabel: "Components",
      durationLabel: "Duration",
      concentrationPrefix: "Concentration, ",
      higherLevelLabel: "Using a Higher-Level Spell Slot",
      classesLabel: "Classes",
      cantripBadge: "Cantrip",
      ritualTag: "(ritual)",
      schools: {
        Abjuration: "Abjuration",
        Conjuration: "Conjuration",
        Divination: "Divination",
        Enchantment: "Enchantment",
        Evocation: "Evocation",
        Illusion: "Illusion",
        Necromancy: "Necromancy",
        Transmutation: "Transmutation",
      },
      toastFavFailed: "Could not update favorite.",
      toastNeedChar: "Create a character first to add spells.",
      toastAddedPrefix: "Added to character spellbook:",
      toastAddFailed: "Could not add spell.",
    },
    monsters: {
      eyebrow: "Bestiary & Statblocks",
      title: "Monster Bestiary",
      subtitle:
        "Search official SRD creatures, inspect complete statblocks, forge custom monsters, and drop enemies directly into encounters.",
      searchPlaceholder:
        "Search monsters by name, creature type, or trait…",
      encounterLabel: "Encounter:",
      customMonsterBtn: "Custom Monster",
      allCr: "All CR",
      allTypes: "All Types",
      allSizes: "All Sizes",
      allEnvironments: "All Environments",
      showingPrefix: "Showing",
      showingSuffix: "creatures",
      sourceBadge: "Official SRD 5.2 + Homebrew",
      emptyState: "No creatures match those filters.",
      viewStatblockBtn: "View Statblock",
      addToEncounterBtn: "Add to Encounter",
      armorClassLabel: "Armor Class",
      hitPointsLabel: "Hit Points",
      speedLabel: "Speed",
      savingThrowsLabel: "Saving Throws",
      skillsLabel: "Skills",
      resistancesLabel: "Resistances",
      immunitiesLabel: "Immunities",
      vulnerabilitiesLabel: "Vulnerabilities",
      sensesLabel: "Senses",
      languagesLabel: "Languages",
      traitsHeading: "Traits",
      actionsHeading: "Actions",
      bonusActionsHeading: "Bonus Actions",
      reactionsHeading: "Reactions",
      legendaryActionsHeading: "Legendary Actions",
      sourcePrefix: "Source",
      createModalTitle: "Create Custom Monster",
      createModalDesc:
        "Saved under your Homebrew monsters and ready to drop into encounters.",
      nameLabel: "Name *",
      namePlaceholder: "Obsidian Stalker",
      creatureTypeLabel: "Creature Type",
      sizeLabel: "Size",
      hitDiceLabel: "Hit Dice",
      xpValueLabel: "XP Value",
      signatureActionLabel: "Signature Action",
      actionDetailsLabel: "Action Details",
      loreDescLabel: "Lore / Description",
      saveMonsterBtn: "Save Monster",
      toastNeedEncounter: "Create an encounter in the Combat Tracker first.",
      toastAddedPrefix: "Added to encounter:",
      toastAddFailed: "Failed to add monster.",
      toastCreateFailed: "Could not create monster.",
      toastCreatedPrefix: "Created custom monster:",
    },
    assistant: {
      title: "Tool-Gated DM Assistant",
      subtitle:
        "Executes deterministic validated tabletop tools (CSPRNG dice, SRD encounter math, rules lookup, NPC/Quest drafts). Never mutates HP or campaign data without your explicit click.",
      validatedBadge: "Validated Tools Only",
      placeholder:
        "Ask for an encounter budget, roll formula, NPC draft, quest hook, or 5e rule…",
      runTool: "Run Tool",
      saveNpcBtn: "Save Drafted NPC to Campaign",
      postQuestBtn: "Post Drafted Quest to Board",
      uploadMap: "Upload Map",
      replaceMap: "Replace Map",
      useGrid: "Use Grid",
    },
    characters: {
      eyebrow: "Party Heroes",
      title: "Characters",
      subtitle:
        "Manage your RPG character sheets, pixel-art portraits, HP, inventory, and spellbooks.",
      createBtn: "Create Character",
      emptyTitle: "Your Roster Is Empty",
      emptySubtitle:
        "Forge your first adventurer using the 8-step Character Builder.",
      openSheet: "Open Sheet",
    },
    party: {
      eyebrow: "Table Companions",
      title: "Party Overview",
      subtitle:
        "View fellow adventurers, vitals, campaign roles, and session availability.",
      yourAvailability: "Your Availability",
      available: "Available",
      tentative: "Tentative",
      unavailable: "Unavailable",
      noCampaignTitle: "No Active Campaign Selected",
    },
    journal: {
      eyebrow: "Campaign Chronicle",
      title: "Session Journal",
      subtitle:
        "Record session recaps, key events, decisions, NPCs met, loot, and DM-only prep notes.",
      newSession: "Log Session",
      emptyTitle: "No Sessions Recorded Yet",
    },
    common: {
      cancel: "Cancel",
      save: "Save",
      saved: "Saved",
      delete: "Delete",
      edit: "Edit",
      loading: "Loading…",
      language: "Language",
    },
  },
  id: {
    nav: {
      dashboard: "Beranda",
      campaigns: "Campaign",
      characters: "Karakter",
      party: "Party",
      dice: "Arena Dadu",
      world: "Dunia",
      combat: "Pertarungan",
      compendium: "Kompendium",
      journal: "Jurnal Sesi",
      homebrew: "Homebrew",
      printables: "Unduh & Cetak",
      settings: "Pengaturan",
    },
    topbar: {
      noActiveCampaign: "Belum Ada Campaign Aktif",
      yourCampaigns: "Daftar Campaign Kamu",
      noCampaignsYet: "Kamu belum membuat atau bergabung dengan campaign mana pun.",
      createNewCampaign: "Buat Campaign Baru",
      joinWithCode: "Gabung Pakai Kode",
      searchPlaceholder: "Cari campaign, karakter, atau lompat ke menu…",
      searchShort: "Cari…",
      roll: "Lempar",
      notificationsTitle: "Kabar Kronik",
      markRead: "Tandai dibaca",
      noDispatches: "Belum ada aktivitas campaign.",
      profileSettings: "Profil & Pengaturan",
      signOut: "Keluar",
      ruleset: "Aturan",
      dungeonMaster: "Dungeon Master",
      player: "Pemain",
    },
    dashboard: {
      sanctumLabel: "Ruang Petualang",
      welcomeBack: "Selamat datang kembali",
      seatedAt: "Sedang aktif di",
      asRole: "sebagai",
      emptyWelcome:
        "Buat campaign baru sebagai Dungeon Master, gabung ke meja teman lewat kode undangan, atau mulai ciptakan karakter.",
      createCampaign: "Buat Campaign",
      createCharacter: "Buat Karakter",
      joinCampaign: "Gabung Campaign",
      startEncounter: "Mulai Pertarungan",
      rollDice: "Lempar Dadu",
      activeCampaign: "Campaign Aktif",
      allCampaigns: "Semua campaign",
      noActiveSelected: "Belum ada campaign aktif yang dipilih.",
      foundCampaign: "Dirikan Campaign",
      enterInviteCode: "Masukkan Kode Undangan",
      upcomingSession: "Sesi Mendatang",
      noUpcomingSession: "Belum ada jadwal sesi mendatang.",
      scheduleSession: "Jadwalkan Sesi",
      recentCampaigns: "Campaign Terakhir Diakses",
      switchBtn: "Pindah",
      yourCharacters: "Karakter Kamu",
      manage: "Kelola",
      noCharacters: "Belum ada petualang di daftar karakter kamu.",
      partyRoster: "Anggota Party",
      partyView: "Lihat party",
      recentJournal: "Jurnal Sesi Terbaru",
      openJournal: "Buka jurnal",
      recentActivity: "Aktivitas Terbaru",
      quickDiceRoller: "Lempar Dadu Cepat",
      openDiceHall: "Buka Arena Dadu",
    },
    dice: {
      hallEyebrow: "Arena Polihedral",
      hallTitle: "Arena Dadu",
      hallSubtitle:
        "Lempar dadu polihedral beranimasi dengan advantage, rumus keep/drop, dan pencatatan server yang aman.",
      diceCount: "Jumlah",
      modifier: "Mod",
      normal: "Normal",
      advantage: "Adv",
      disadvantage: "Dis",
      partyRoll: "Untuk Party",
      dmOnlyRoll: "Khusus DM",
      privateRoll: "Pribadi",
      rollAction: "Lempar Dadu",
      rolling: "Mengocok…",
      criticalHit: "Serangan Kritis!",
      naturalOne: "Natural 1",
      recentRolls: "Riwayat Lemparan",
      recorded: "tercatat",
      emptyHistory:
        "Belum ada lemparan dadu. Pilih jenis dadu atau masukkan notasi seperti 2d6+3.",
      trayReady: "Siap melempar",
      presetsTitle: "Preset Cepat RPG",
    },
    builder: {
      backToRoster: "Kembali ke Daftar Karakter",
      title: "Pembuat Karakter",
      previous: "Sebelumnya",
      continue: "Lanjut",
      createCharacter: "Buat Karakter",
      creating: "Menyimpan…",
      stepPrefix: "Langkah",
      appearanceTitle: "Studio Potret Pixel-Art RPG",
      appearanceSubtitle:
        "Pilih gender ras (Pria / Wanita), variasi potret pixel-art, dan ekspresi wajah.",
      randomizeAppearance: "Acak Tampilan",
      unnamedHero: "Pahlawan Tanpa Nama",
      previewRaceLabel: "Pratinjau Ras / Spesies di Studio",
      allRaces: "Semua Ras",
      portraitModelsLabel: "Model Potret Pixel-Art",
      facialExpressionLabel: "Ekspresi Wajah",
      expressions: ["Netral", "Siaga", "Fokus", "Ekspresif"],
      genderPresentation: "Gender",
      genderMale: "Cowo",
      genderFemale: "Cewe",
      genderCustom: "Custom",
      genderCustomPlaceholder: "Ketik gender kustom…",
      portraitStyleLabel: "Pilihan Potret",
      step2Title: "Ras & Potret",
      step2RaceNote:
        "Ras menentukan keturunan, wujud fisik, kecepatan gerak, dan sifat bawaan — sedangkan Kelas (profesi & gaya bertarung) dipilih terpisah di Langkah 3.",
      step3ClassNote:
        "Kelas adalah profesi & gaya bertarung karaktermu — bebas dipadukan dengan ras mana saja!",
      hpFull: "Penuh",
      mpReady: "Siap",
      step1Title: "Identitas & Kronik",
      step1Subtitle:
        "Tentukan nama petualang, potret HD, sifat moral, dan latar kisah pribadimu.",
      characterName: "Nama Karakter *",
      startingLevel: "Level Awal",
      genderOptional: "Presentasi Gender (opsional)",
      alignmentOptional: "Alignment / Sifat (opsional)",
      ageOptional: "Usia (opsional)",
      portraitUrlUpload: "URL Potret atau Unggah (opsional)",
      upload: "Unggah",
      assignCampaign: "Hubungkan ke Campaign (opsional)",
      standaloneUnassigned: "Mandiri (Belum Terhubung)",
      appearanceNotes: "Deskripsi Fisik",
      personalityTraits: "Sifat Kepribadian",
      backstory: "Latar Belakang Kisah",
      step2Subtitle:
        "Pilih ras petualangmu beserta ukuran, kecepatan gerak, bahasa, dan sifat bawaannya.",
      traitsLabel: "Sifat Ras",
      languagesLabel: "Bahasa",
      step3Title: "Kelas & Subkelas",
      step3Subtitle:
        "Pilih profesi tempur atau sihir, dadu nyawa (Hit Die), profisiensi Saving Throw, dan subkelas.",
      primaryLabel: "Utama",
      savesLabel: "Save",
      overviewLabel: "Ringkasan",
      weaponsLabel: "Senjata",
      armorLabel: "Zirah",
      subclassLabel: "Subkelas",
      unlocksLv3: "(terbuka Lv 3)",
      chooseAtLv3: "Pilih di Level 3",
      selectSubclass: "Pilih Subkelas",
      step4Title: "Latar Belakang",
      step4Subtitle:
        "Pilih pekerjaan masa lalu — memberi dua profisiensi skill, keahlian alat, dan fitur khusus.",
      skillsLabel: "Skill",
      featureLabel: "Fitur",
      toolsLabel: "Alat",
      kitItemsLabel: "Perlengkapan",
      step5Title: "Skor Atribut",
      step5Subtitle:
        "Bagikan nilai atribut lewat Standard Array, Point Buy 27 poin, atau input Manual.",
      standardArray: "Standard Array",
      pointBuy: "Point Buy (27)",
      manual: "Manual",
      pointBuyBudget: "Anggaran Point Buy",
      spentLabel: "terpakai",
      remainingLabel: "sisa",
      step6Title: "Skill, Saving Throw & Profisiensi",
      passivePerception: "Persepsi Pasif",
      savingThrows: "Saving Throw",
      toolProficiencies: "Profisiensi Alat",
      none: "Tidak ada",
      step7Title: "Perlengkapan Awal",
      step7Subtitle: "Pilih senjata, zirah, perisai, dan perlengkapan awal. Beban:",
      resetPack: "Reset Paket",
      goldGp: "Emas (GP):",
      searchEquipment: "Cari senjata, zirah, perisai, tas, atau alat SRD…",
      initialSpells: "Mantra Awal",
      selectedCount: "dipilih",
      swapSpellsHint:
        "Kamu bisa menambah atau mengganti mantra kapan saja di Lembar Karakter.",
      step8Title: "Tinjau & Simpan Karakter",
      step8Subtitle:
        "Periksa ringkasan lembar karakter kamu sebelum disimpan ke database.",
      validatedBadge: "Tervalidasi",
      maxHitPoints: "HP Maksimal",
      armorClass: "Armor Class (AC)",
      proficientSkills: "Skill Dikuasai",
      startingItems: "Item Awal",
      startingGold: "Emas Awal",
      steps: [
        "Identitas",
        "Ras",
        "Kelas",
        "Latar",
        "Atribut",
        "Skill",
        "Perlengkapan",
        "Tinjau",
      ],
      namePlaceholder: "cth. Kaelen Ashwood",
      genderPlaceholder: "cth. Pria, Wanita, Netral",
      agePlaceholder: "cth. 28, 120",
      bonusLanguagePlaceholder: "Bahasa tambahan",
      bonusLanguageChoice: "1 bahasa tambahan pilihan",
      levelLabel: "Level",
      cantripLabel: "Cantrip",
      feetUnit: "kaki",
      alignments: {
        "Lawful Good": "Taat Baik (Lawful Good)",
        "Neutral Good": "Netral Baik (Neutral Good)",
        "Chaotic Good": "Bebas Baik (Chaotic Good)",
        "Lawful Neutral": "Taat Netral (Lawful Neutral)",
        "True Neutral": "Netral Murni (True Neutral)",
        "Chaotic Neutral": "Bebas Netral (Chaotic Neutral)",
        "Lawful Evil": "Taat Jahat (Lawful Evil)",
        "Neutral Evil": "Netral Jahat (Neutral Evil)",
        "Chaotic Evil": "Bebas Jahat (Chaotic Evil)",
        Unaligned: "Tanpa Alignment",
      },
      sizes: {
        Tiny: "Sangat Kecil",
        Small: "Kecil",
        Medium: "Sedang",
        Large: "Besar",
        Huge: "Raksasa",
        Gargantuan: "Kolosal",
      },
      abilityNames: {
        str: "Kekuatan (STR)",
        dex: "Ketangkasan (DEX)",
        con: "Daya Tahan (CON)",
        int: "Kecerdasan (INT)",
        wis: "Kebijaksanaan (WIS)",
        cha: "Karisma (CHA)",
      },
      itemCategories: {
        weapon: "Senjata",
        armor: "Zirah",
        shield: "Perisai",
        gear: "Perlengkapan",
        tool: "Alat",
        consumable: "Habis Pakai",
        magic: "Item Sihir",
        pack: "Paket Petualang",
        ammunition: "Amunisi",
      },
      customPortraitTitle: "Buat Potret Manual",
      customPortraitDesc:
        "Khusus ras Human, Elf, dan Halfling: buat potret piksel kustom di Stardew Character Creator, lalu unggah file PNG hasilnya langsung di sini.",
      openSdvCreatorBtn: "Buka Stardew Character Creator",
      uploadPngBtn: "Unggah PNG",
      uploadingBtn: "Mengunggah…",
      customPortraitActiveBadge: "Potret kustom aktif",
      useDefaultPresetBtn: "Pakai Preset Piksel",
      toastPortraitTooLarge: "Ukuran potret maksimal 5 MB.",
      toastPortraitUploaded: "Potret berhasil diunggah!",
      toastEnterNameStep1: "Isi nama karakter di Langkah 1 terlebih dahulu.",
      toastEnterNameMin2:
        "Masukkan nama karakter (minimal 2 huruf) untuk melanjutkan.",
      toastFixAbilities: "Perbaiki pembagian skor atribut sebelum melanjutkan.",
      toastInvalidAbilities: "Skor atribut tidak valid.",
      toastClassSkillLimit: "Kelas ini hanya dapat memilih maksimal {count} skill.",
      toastExpertiseLimit: "Pilih maksimal {count} skill Expertise.",
      toastCreateFailed: "Gagal membuat karakter.",
      toastCreatedSuccess: "{name} berhasil dicatat!",
    },
    world: {
      eyebrow: "Atlas Dunia & Ruang Kerja DM",
      titleFallback: "Atlas Wilayah & Lore",
      dmSubtitle:
        "Akses Dungeon Master — kelola lokasi hierarkis, pin peta interaktif, faksi, NPC dengan rahasia khusus DM, dan daftar quest.",
      playerSubtitle:
        "Tampilan Pemain — lore rahasia DM, faksi tersembunyi, dan rahasia NPC terisolasi ketat oleh keamanan database RLS.",
      dmMode: "Mode Dungeon Master",
      playerView: "Tampilan Pemain",
      searchPlaceholder: "Cari lokasi, NPC, atau quest…",
      locations: "Lokasi",
      npcs: "NPC",
      activeQuests: "Quest Aktif",
      factions: "Faksi",
      atlasTab: "Atlas & Lokasi",
      npcsTab: "NPC & Rahasia",
      questsTab: "Quest",
      factionsTab: "Faksi",
      dmToolsTab: "Generator DM",
      newLocation: "Lokasi Baru",
      newNpc: "NPC Baru",
      newQuest: "Quest Baru",
      newFaction: "Faksi Baru",
      placePin: "Taruh Pin",
      selectCampaignFirst: "Pilih atau Buat Campaign Dulu",
      goToCampaigns: "Buka Daftar Campaign",
    },
    homebrew: {
      eyebrow: "Konten Buatan Sendiri · Sumber: HOMEBREW",
      title: "Bengkel Homebrew",
      subtitle:
        "Ciptakan mantra, subkelas, ras, magic item, monster, dan aturan rumah sendiri — terpisah rapi dari kompendium resmi SRD 5.1 & 5.2.",
      forgeBtn: "Buat Homebrew",
      searchPlaceholder: "Cari homebrew berdasarkan nama, tag, atau aturan…",
      allCategories: "Semua Kategori",
      allVisible: "Semua Terlihat",
      createdByMe: "Buatan Saya",
      privateVis: "Pribadi",
      campaignVis: "Campaign",
      sharedVis: "Publik",
      emptyTitle: "Paron Menunggu Karyamu",
      emptySubtitle:
        "Belum ada konten homebrew yang sesuai filter. Buat mantra, senjata sihir, subkelas, monster, atau aturan khusus untuk campaign kamu.",
      createFirst: "Buat Homebrew Pertama",
    },
    campaigns: {
      eyebrow: "Manajemen Meja RPG",
      title: "Campaign",
      subtitle:
        "Buat campaign sebagai Dungeon Master, kelola peran party, catatan rahasia DM, linimasa, dan kronik sesi.",
      allCampaignsBack: "Semua Campaign",
      openWorkspace: "Buka Campaign",
      setActive: "Jadikan Aktif",
      activeBadge: "Aktif",
      membersTab: "Party & Peran",
      notesTab: "Catatan Campaign",
      timelineTab: "Linimasa",
      sessionsTab: "Sesi & Jurnal",
      analyticsTab: "Analitik",
      settingsTab: "Pengaturan Campaign",
      dmOnlyBadge: "Khusus DM",
      partyVisibleBadge: "Untuk Party",
      inviteCodeLabel: "Kode Undangan",
      copyInvite: "Salin Kode",
      regenerateInvite: "Ganti Kode",
      partyMembersStat: "Anggota Party",
      avgPartyLevelStat: "Rata-Rata Level",
      avgPartyAcStat: "Rata-Rata AC",
      combinedHpStat: "Total HP Party",
      linkCharacterTitle: "Karakter Aktif Kamu di Campaign Ini",
      linkCharacterSubtitle:
        "Hubungkan salah satu karaktermu agar anggota party bisa melihat statistikmu.",
      noCharacterLinked: "Belum Ada Karakter Terhubung",
      newSession: "Sesi Baru",
      addNote: "Catatan Baru",
      addTimelineEvent: "Tambah Tonggak",
      saveSettings: "Simpan Pengaturan",
      deleteCampaign: "Hapus Campaign",
    },
    analytics: {
      totalRolls: "Total Lemparan",
      avgPrefix: "Rata-rata",
      natural20s: "Natural 20",
      critRate: "rasio kritikal",
      natural1s: "Natural 1",
      fumbleTracker: "Pelacak gagal mutlak",
      questProgress: "Progres Quest",
      completedLabel: "selesai",
      diceDistributionTitle: "Distribusi Hasil Dadu",
      campaignRollsLabel: "Lemparan campaign",
      emptyDiceHint:
        "Lempar dadu di campaign ini untuk mengisi grafik distribusi secara langsung.",
      partyHpTitle: "Kesiapan HP Party",
      currentVsMaxHp: "HP Saat Ini vs Maksimal",
      emptyPartyHint:
        "Hubungkan karakter ke campaign ini untuk memantau grafik HP party.",
      questBreakdownTitle: "Rincian Status Quest",
      emptyQuestsHint: "Belum ada quest yang dicatat di Atlas Dunia.",
      worldFootprintTitle: "Jejak Dunia & Kepadatan Kronik",
      sessionsLabel: "Sesi",
      locationsLabel: "Lokasi",
      npcsLabel: "NPC",
      factionsLabel: "Faksi",
      rlsFootnote:
        "Seluruh metrik dihitung secara deterministik dari data PostgreSQL aktif sesuai kebijakan keamanan RLS peran kamu.",
    },
    combat: {
      eyebrow: "Arena Taktis Pertarungan",
      title: "Pelacak Pertarungan",
      subtitle:
        "Atur urutan inisiatif, giliran aksi, HP & Temp HP, Concentration save, kondisi, serta sinkronisasi Realtime.",
      newEncounter: "Pertarungan Baru",
      deleteEncounter: "Hapus Pertarungan",
      startCombat: "Mulai Pertarungan",
      endCombat: "Akhiri Pertarungan",
      prevTurn: "Mundur",
      nextTurn: "Giliran Berikutnya",
      roundLabel: "Ronde",
      liveSync: "Sinkron Live",
      noCampaignTitle: "Pilih Campaign untuk Melacak Pertarungan",
      noEncountersTitle: "Belum Ada Pertarungan Disiapkan",
      dmOnlySetup: "Minta Dungeon Master kamu untuk memulai pertarungan.",
      damageBtn: "Damage",
      healBtn: "Heal",
    },
    compendium: {
      eyebrow: "Dokumen Referensi Sistem (SRD)",
      title: "Kompendium",
      subtitlePrefix:
        "Kitab Sihir, Bestiarium Monster, Katalog Perlengkapan, dan Aturan Inti untuk",
      spellsTab: "Kitab Sihir",
      monstersTab: "Monster",
      equipmentTab: "Perlengkapan",
      rulesTab: "Aturan & Sumber",
      coreSkillsTitle: "Daftar Skill Inti",
      advancementTitle: "Perkembangan Level Karakter (Level 1–20)",
      levelCol: "Level",
      xpCol: "Poin Pengalaman (XP)",
      profCol: "Bonus Profisiensi",
      sourcesTitle: "Sumber Konten Terdaftar",
    },
    spells: {
      eyebrow: "Grimoire Sihir & Doa Suci",
      title: "Kitab Sihir",
      subtitle:
        "Cari mantra SRD berdasarkan aliran, kelas, level, waktu cast, dan konsentrasi — tandai favorit atau tambahkan langsung ke karaktermu.",
      searchPlaceholder:
        "Cari mantra berdasarkan nama atau efek (cth. Fireball, radiant, teleport)…",
      favoritesBtn: "Favorit",
      assignToLabel: "Tambahkan ke:",
      allClasses: "Semua Kelas",
      allLevels: "Semua Level",
      cantripOption: "Cantrip (0)",
      levelPrefix: "Level",
      allSchools: "Semua Aliran",
      anyCastingTime: "Semua Waktu Cast",
      actionTime: "Aksi (Action)",
      bonusActionTime: "Aksi Bonus",
      reactionTime: "Reaksi",
      concentrationAny: "Konsentrasi: Semua",
      concentrationYes: "Perlu Konsentrasi",
      concentrationNo: "Tanpa Konsentrasi",
      showingPrefix: "Menampilkan",
      showingSuffix: "mantra SRD",
      sourceLabel: "Sumber: SRD 5.2 (CC-BY-4.0)",
      emptyState: "Tidak ada mantra yang cocok dengan filter aktif.",
      detailsBtn: "Detail",
      knownBtn: "Dikuasai",
      addBtn: "Tambah",
      castingTimeLabel: "Waktu Rapal",
      rangeLabel: "Jarak (Range)",
      componentsLabel: "Komponen",
      durationLabel: "Durasi",
      concentrationPrefix: "Concentration, ",
      higherLevelLabel: "Memakai Spell Slot Level Lebih Tinggi",
      classesLabel: "Kelas",
      cantripBadge: "Cantrip",
      ritualTag: "(ritual)",
      schools: {
        Abjuration: "Abjurasi",
        Conjuration: "Konjurasi",
        Divination: "Divinasi",
        Enchantment: "Pesona",
        Evocation: "Evokasi",
        Illusion: "Ilusi",
        Necromancy: "Nekromansi",
        Transmutation: "Transmutasi",
      },
      toastFavFailed: "Gagal memperbarui favorit.",
      toastNeedChar: "Buat karakter terlebih dahulu untuk menambah mantra.",
      toastAddedPrefix: "Mantra ditambahkan ke buku sihir:",
      toastAddFailed: "Gagal menambahkan mantra.",
    },
    monsters: {
      eyebrow: "Bestiarium & Statblock",
      title: "Bestiarium Monster",
      subtitle:
        "Cari makhluk SRD resmi, periksa statblock lengkap, buat monster kustom, dan masukkan musuh langsung ke dalam encounter.",
      searchPlaceholder:
        "Cari monster berdasarkan nama, tipe makhluk, atau ciri…",
      encounterLabel: "Encounter:",
      customMonsterBtn: "Monster Kustom",
      allCr: "Semua CR",
      allTypes: "Semua Tipe",
      allSizes: "Semua Ukuran",
      allEnvironments: "Semua Habitat",
      showingPrefix: "Menampilkan",
      showingSuffix: "makhluk",
      sourceBadge: "SRD 5.2 Resmi + Homebrew",
      emptyState: "Tidak ada makhluk yang cocok dengan filter tersebut.",
      viewStatblockBtn: "Lihat Statblock",
      addToEncounterBtn: "Masukkan ke Encounter",
      armorClassLabel: "Armor Class (AC)",
      hitPointsLabel: "Hit Points (HP)",
      speedLabel: "Kecepatan",
      savingThrowsLabel: "Saving Throw",
      skillsLabel: "Skill",
      resistancesLabel: "Ketahanan (Resistances)",
      immunitiesLabel: "Kekebalan (Immunities)",
      vulnerabilitiesLabel: "Kelemahan (Vulnerabilities)",
      sensesLabel: "Indra",
      languagesLabel: "Bahasa",
      traitsHeading: "Ciri Khusus (Traits)",
      actionsHeading: "Aksi (Actions)",
      bonusActionsHeading: "Aksi Bonus (Bonus Actions)",
      reactionsHeading: "Reaksi (Reactions)",
      legendaryActionsHeading: "Aksi Legendaris (Legendary Actions)",
      sourcePrefix: "Sumber",
      createModalTitle: "Buat Monster Kustom",
      createModalDesc:
        "Tersimpan di daftar monster Homebrew milikmu dan siap dimasukkan ke pertarungan.",
      nameLabel: "Nama *",
      namePlaceholder: "cth. Penguntit Obsidian",
      creatureTypeLabel: "Tipe Makhluk",
      sizeLabel: "Ukuran",
      hitDiceLabel: "Hit Dice",
      xpValueLabel: "Nilai XP",
      signatureActionLabel: "Aksi Andalan",
      actionDetailsLabel: "Detail Aksi",
      loreDescLabel: "Lore / Deskripsi",
      saveMonsterBtn: "Simpan Monster",
      toastNeedEncounter: "Buat encounter di Pelacak Pertarungan terlebih dahulu.",
      toastAddedPrefix: "Berhasil ditambahkan ke encounter:",
      toastAddFailed: "Gagal menambahkan monster.",
      toastCreateFailed: "Gagal membuat monster kustom.",
      toastCreatedPrefix: "Monster kustom berhasil dibuat:",
    },
    assistant: {
      title: "Asisten DM Berbasis Tool Tervalidasi",
      subtitle:
        "Menjalankan tool meja RPG secara deterministik (dadu CSPRNG, kalkulasi encounter SRD, aturan 5e, draf NPC & Quest). Tidak pernah mengubah HP atau database tanpa klik persetujuan DM.",
      validatedBadge: "Hanya Tool Tervalidasi",
      placeholder:
        "Minta kalkulasi encounter, rumus dadu, draf NPC, ide quest, atau aturan 5e…",
      runTool: "Jalankan Tool",
      saveNpcBtn: "Simpan Draf NPC ke Campaign",
      postQuestBtn: "Pasang Draf Quest ke Papan",
      uploadMap: "Unggah Peta",
      replaceMap: "Ganti Peta",
      useGrid: "Pakai Grid",
    },
    characters: {
      eyebrow: "Pahlawan Party",
      title: "Karakter",
      subtitle:
        "Kelola lembar karakter RPG, potret pixel-art, HP, inventori, dan buku mantra kamu.",
      createBtn: "Buat Karakter",
      emptyTitle: "Daftar Karakter Masih Kosong",
      emptySubtitle:
        "Ciptakan petualang pertamamu lewat Pembuat Karakter 8 langkah.",
      openSheet: "Buka Lembar",
    },
    party: {
      eyebrow: "Rekan Satu Meja",
      title: "Ringkasan Party",
      subtitle:
        "Pantau rekan petualang, kondisi HP & AC, peran campaign, dan ketersediaan hadir sesi.",
      yourAvailability: "Status Kehadiran Kamu",
      available: "Hadir",
      tentative: "Tentatif",
      unavailable: "Berhalangan",
      noCampaignTitle: "Belum Ada Campaign Aktif Dipilih",
    },
    journal: {
      eyebrow: "Kronik Campaign",
      title: "Jurnal Sesi",
      subtitle:
        "Catat rekap sesi, kejadian penting, keputusan party, NPC yang ditemui, loot, dan catatan rahasia DM.",
      newSession: "Catat Sesi",
      emptyTitle: "Belum Ada Sesi Tercatat",
    },
    common: {
      cancel: "Batal",
      save: "Simpan",
      saved: "Tersimpan",
      delete: "Hapus",
      edit: "Ubah",
      loading: "Memuat…",
      language: "Bahasa",
    },
  },
};
