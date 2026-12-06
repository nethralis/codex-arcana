import type { Database, Json } from "./database.generated";

export type { Database, Json };

export type CampaignRole = Database["public"]["Enums"]["campaign_role"];
export type CampaignStatus = Database["public"]["Enums"]["campaign_status"];
export type CampaignDifficulty = Database["public"]["Enums"]["campaign_difficulty"];
export type MemberAvailability = Database["public"]["Enums"]["member_availability"];
export type CharacterStatus = Database["public"]["Enums"]["character_status"];
export type SessionStatus = Database["public"]["Enums"]["session_status"];
export type ActivityVisibility = Database["public"]["Enums"]["activity_visibility"];
export type RollVisibility = Database["public"]["Enums"]["roll_visibility"];
export type RollModeEnum = Database["public"]["Enums"]["roll_mode"];
export type SkillProficiencyEnum = Database["public"]["Enums"]["skill_proficiency_level"];
export type ItemCategory = Database["public"]["Enums"]["item_category"];
export type ItemRarity = Database["public"]["Enums"]["item_rarity"];
export type SpellSchool = Database["public"]["Enums"]["spell_school"];
export type SpellcasterProgressionEnum = Database["public"]["Enums"]["spellcaster_progression"];
export type EncounterStatusEnum = Database["public"]["Enums"]["encounter_status"];
export type CombatantKindEnum = Database["public"]["Enums"]["combatant_kind"];

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type CampaignRow = Database["public"]["Tables"]["campaigns"]["Row"];
export type CampaignMemberRow = Database["public"]["Tables"]["campaign_members"]["Row"];
export type CharacterRow = Database["public"]["Tables"]["characters"]["Row"];
export type CharacterAbilitiesRow = Database["public"]["Tables"]["character_abilities"]["Row"];
export type CharacterSkillRow = Database["public"]["Tables"]["character_skills"]["Row"];
export type CharacterFeatureRow = Database["public"]["Tables"]["character_features"]["Row"];
export type CharacterInventoryRow = Database["public"]["Tables"]["character_inventory"]["Row"];
export type CharacterSpellRow = Database["public"]["Tables"]["character_spells"]["Row"];
export type CharacterPrivateNotesRow = Database["public"]["Tables"]["character_private_notes"]["Row"];

export type SpeciesRow = Database["public"]["Tables"]["species"]["Row"];
export type ClassRow = Database["public"]["Tables"]["classes"]["Row"];
export type SubclassRow = Database["public"]["Tables"]["subclasses"]["Row"];
export type BackgroundRow = Database["public"]["Tables"]["backgrounds"]["Row"];
export type SpellRow = Database["public"]["Tables"]["spells"]["Row"];
export type ItemRow = Database["public"]["Tables"]["items"]["Row"];
export type MonsterRow = Database["public"]["Tables"]["monsters"]["Row"];
export type EncounterRow = Database["public"]["Tables"]["encounters"]["Row"];
export type EncounterCombatantRow =
  Database["public"]["Tables"]["encounter_combatants"]["Row"];

export type CampaignSessionRow = Database["public"]["Tables"]["campaign_sessions"]["Row"];
export type SessionDmNotesRow = Database["public"]["Tables"]["session_dm_notes"]["Row"];
export type CampaignNoteRow = Database["public"]["Tables"]["campaign_notes"]["Row"];
export type CampaignTimelineEventRow =
  Database["public"]["Tables"]["campaign_timeline_events"]["Row"];
export type ActivityLogRow = Database["public"]["Tables"]["activity_log"]["Row"];
export type DiceRollRow = Database["public"]["Tables"]["dice_rolls"]["Row"];
export type SkillCheckRequestRow =
  Database["public"]["Tables"]["skill_check_requests"]["Row"];
export type ContentSourceRow = Database["public"]["Tables"]["content_sources"]["Row"];
export type RulesetRow = Database["public"]["Tables"]["rulesets"]["Row"];
export type GlobalRacePortraitRow =
  Database["public"]["Tables"]["global_race_portraits"]["Row"];
export type GlobalAssetRow =
  Database["public"]["Tables"]["global_assets"]["Row"];
