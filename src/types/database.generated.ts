
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_log": {
                  Row: {
                    "actor_id": string | null,"campaign_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"summary": string,"verb": string,"visibility": Database["public"]['Enums']["activity_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"campaign_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"summary": string,"verb": string,"visibility"?: Database["public"]['Enums']["activity_visibility"]
                  }
                  Update: {
                    "actor_id"?: string | null,"campaign_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"summary"?: string,"verb"?: string,"visibility"?: Database["public"]['Enums']["activity_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_log_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    }
                  ]
                },"backgrounds": {
                  Row: {
                    "created_at": string,"description": string,"feature_description": string,"feature_name": string,"id": string,"name": string,"ruleset_id": string,"skill_proficiencies": (string)[],"slug": string,"source_id": string,"starting_equipment": (string)[],"starting_gold": number,"tool_proficiencies": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"feature_description": string,"feature_name": string,"id"?: string,"name": string,"ruleset_id"?: string,"skill_proficiencies"?: (string)[],"slug": string,"source_id"?: string,"starting_equipment"?: (string)[],"starting_gold"?: number,"tool_proficiencies"?: (string)[]
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"feature_description"?: string,"feature_name"?: string,"id"?: string,"name"?: string,"ruleset_id"?: string,"skill_proficiencies"?: (string)[],"slug"?: string,"source_id"?: string,"starting_equipment"?: (string)[],"starting_gold"?: number,"tool_proficiencies"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "backgrounds_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "backgrounds_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_handouts": {
                  Row: {
                    "campaign_id": string,"created_at": string,"dismissed_at": string | null,"id": string,"image_url": string,"is_active": boolean,"kind": string,"pins": Json,"presented_by": string,"subtitle": string,"target_user_ids": (string)[] | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"dismissed_at"?: string | null,"id"?: string,"image_url": string,"is_active"?: boolean,"kind"?: string,"pins"?: Json,"presented_by": string,"subtitle"?: string,"target_user_ids"?: (string)[] | null,"title": string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"dismissed_at"?: string | null,"id"?: string,"image_url"?: string,"is_active"?: boolean,"kind"?: string,"pins"?: Json,"presented_by"?: string,"subtitle"?: string,"target_user_ids"?: (string)[] | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_handouts_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_members": {
                  Row: {
                    "availability": Database["public"]['Enums']["member_availability"],"campaign_id": string,"character_id": string | null,"joined_at": string,"role": Database["public"]['Enums']["campaign_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "availability"?: Database["public"]['Enums']["member_availability"],"campaign_id": string,"character_id"?: string | null,"joined_at"?: string,"role"?: Database["public"]['Enums']["campaign_role"],"user_id": string
                  }
                  Update: {
                    "availability"?: Database["public"]['Enums']["member_availability"],"campaign_id"?: string,"character_id"?: string | null,"joined_at"?: string,"role"?: Database["public"]['Enums']["campaign_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_members_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_members_character_fk"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_notes": {
                  Row: {
                    "author_id": string,"campaign_id": string,"category": string,"content": string,"created_at": string,"id": string,"is_dm_only": boolean,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"campaign_id": string,"category"?: string,"content"?: string,"created_at"?: string,"id"?: string,"is_dm_only"?: boolean,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"campaign_id"?: string,"category"?: string,"content"?: string,"created_at"?: string,"id"?: string,"is_dm_only"?: boolean,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_notes_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_sessions": {
                  Row: {
                    "campaign_id": string,"created_at": string,"created_by": string | null,"decisions": (string)[],"events": (string)[],"id": string,"location_summary": string | null,"loot": (string)[],"npcs_met": (string)[],"quest_progress": string | null,"recap": string | null,"scheduled_at": string | null,"session_number": number,"status": Database["public"]['Enums']["session_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"created_by"?: string | null,"decisions"?: (string)[],"events"?: (string)[],"id"?: string,"location_summary"?: string | null,"loot"?: (string)[],"npcs_met"?: (string)[],"quest_progress"?: string | null,"recap"?: string | null,"scheduled_at"?: string | null,"session_number": number,"status"?: Database["public"]['Enums']["session_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"created_by"?: string | null,"decisions"?: (string)[],"events"?: (string)[],"id"?: string,"location_summary"?: string | null,"loot"?: (string)[],"npcs_met"?: (string)[],"quest_progress"?: string | null,"recap"?: string | null,"scheduled_at"?: string | null,"session_number"?: number,"status"?: Database["public"]['Enums']["session_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_sessions_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_sessions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_stories": {
                  Row: {
                    "base_pack_id": string | null,"campaign_id": string,"story_data": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_pack_id"?: string | null,"campaign_id": string,"story_data"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "base_pack_id"?: string | null,"campaign_id"?: string,"story_data"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_stories_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: true
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_story_progress": {
                  Row: {
                    "campaign_id": string,"completed_objectives": NonNullable<Json>,"last_scene_id": string | null,"pack_id": string,"read_scenes": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"completed_objectives"?: NonNullable<Json>,"last_scene_id"?: string | null,"pack_id": string,"read_scenes"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"completed_objectives"?: NonNullable<Json>,"last_scene_id"?: string | null,"pack_id"?: string,"read_scenes"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_story_progress_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_timeline_events": {
                  Row: {
                    "campaign_id": string,"created_at": string,"created_by": string | null,"description": string,"event_date": string,"id": string,"in_world_date": string,"is_dm_only": boolean,"session_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"event_date"?: string,"id"?: string,"in_world_date"?: string,"is_dm_only"?: boolean,"session_id"?: string | null,"title": string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"event_date"?: string,"id"?: string,"in_world_date"?: string,"is_dm_only"?: boolean,"session_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_timeline_events_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_timeline_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_timeline_events_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "campaign_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"campaigns": {
                  Row: {
                    "cover_path": string | null,"created_at": string,"current_session_number": number,"description": string | null,"difficulty": Database["public"]['Enums']["campaign_difficulty"],"id": string,"invite_code": string,"name": string,"owner_id": string,"ruleset_id": string,"setting": string | null,"shop_open": boolean,"start_date": string | null,"status": Database["public"]['Enums']["campaign_status"],"updated_at": string,"world_map_path": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cover_path"?: string | null,"created_at"?: string,"current_session_number"?: number,"description"?: string | null,"difficulty"?: Database["public"]['Enums']["campaign_difficulty"],"id"?: string,"invite_code"?: string,"name": string,"owner_id": string,"ruleset_id"?: string,"setting"?: string | null,"shop_open"?: boolean,"start_date"?: string | null,"status"?: Database["public"]['Enums']["campaign_status"],"updated_at"?: string,"world_map_path"?: string | null
                  }
                  Update: {
                    "cover_path"?: string | null,"created_at"?: string,"current_session_number"?: number,"description"?: string | null,"difficulty"?: Database["public"]['Enums']["campaign_difficulty"],"id"?: string,"invite_code"?: string,"name"?: string,"owner_id"?: string,"ruleset_id"?: string,"setting"?: string | null,"shop_open"?: boolean,"start_date"?: string | null,"status"?: Database["public"]['Enums']["campaign_status"],"updated_at"?: string,"world_map_path"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaigns_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaigns_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    }
                  ]
                },"character_abilities": {
                  Row: {
                    "cha": number,"character_id": string,"con": number,"dex": number,"int": number,"str": number,"updated_at": string,"wis": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cha"?: number,"character_id": string,"con"?: number,"dex"?: number,"int"?: number,"str"?: number,"updated_at"?: string,"wis"?: number
                  }
                  Update: {
                    "cha"?: number,"character_id"?: string,"con"?: number,"dex"?: number,"int"?: number,"str"?: number,"updated_at"?: string,"wis"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_abilities_character_id_fkey"
      columns: ["character_id"]
isOneToOne: true
      referencedRelation: "characters"
      referencedColumns: ["id"]
    }
                  ]
                },"character_features": {
                  Row: {
                    "character_id": string,"created_at": string,"description": string,"id": string,"level_gained": number,"name": string,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "character_id": string,"created_at"?: string,"description"?: string,"id"?: string,"level_gained"?: number,"name": string,"source"?: string
                  }
                  Update: {
                    "character_id"?: string,"created_at"?: string,"description"?: string,"id"?: string,"level_gained"?: number,"name"?: string,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_features_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    }
                  ]
                },"character_inventory": {
                  Row: {
                    "armor_class_base": number | null,"attuned": boolean,"category": Database["public"]['Enums']["item_category"],"character_id": string,"created_at": string,"damage_dice": string | null,"damage_type": string | null,"description": string,"dex_cap": number | null,"equipped": boolean,"id": string,"item_id": string | null,"magic_bonus": number,"name": string,"notes": string | null,"properties": (string)[],"quantity": number,"rarity": Database["public"]['Enums']["item_rarity"],"updated_at": string,"weapon_finesse": boolean,"weapon_ranged": boolean,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "armor_class_base"?: number | null,"attuned"?: boolean,"category"?: Database["public"]['Enums']["item_category"],"character_id": string,"created_at"?: string,"damage_dice"?: string | null,"damage_type"?: string | null,"description"?: string,"dex_cap"?: number | null,"equipped"?: boolean,"id"?: string,"item_id"?: string | null,"magic_bonus"?: number,"name": string,"notes"?: string | null,"properties"?: (string)[],"quantity"?: number,"rarity"?: Database["public"]['Enums']["item_rarity"],"updated_at"?: string,"weapon_finesse"?: boolean,"weapon_ranged"?: boolean,"weight"?: number
                  }
                  Update: {
                    "armor_class_base"?: number | null,"attuned"?: boolean,"category"?: Database["public"]['Enums']["item_category"],"character_id"?: string,"created_at"?: string,"damage_dice"?: string | null,"damage_type"?: string | null,"description"?: string,"dex_cap"?: number | null,"equipped"?: boolean,"id"?: string,"item_id"?: string | null,"magic_bonus"?: number,"name"?: string,"notes"?: string | null,"properties"?: (string)[],"quantity"?: number,"rarity"?: Database["public"]['Enums']["item_rarity"],"updated_at"?: string,"weapon_finesse"?: boolean,"weapon_ranged"?: boolean,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_inventory_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "character_inventory_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    }
                  ]
                },"character_private_notes": {
                  Row: {
                    "character_id": string,"notes": string,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "character_id": string,"notes"?: string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "character_id"?: string,"notes"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_private_notes_character_id_fkey"
      columns: ["character_id"]
isOneToOne: true
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "character_private_notes_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"character_skills": {
                  Row: {
                    "character_id": string,"proficiency": Database["public"]['Enums']["skill_proficiency_level"],"skill_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "character_id": string,"proficiency"?: Database["public"]['Enums']["skill_proficiency_level"],"skill_key": string
                  }
                  Update: {
                    "character_id"?: string,"proficiency"?: Database["public"]['Enums']["skill_proficiency_level"],"skill_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_skills_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    }
                  ]
                },"character_spells": {
                  Row: {
                    "always_prepared": boolean,"character_id": string,"created_at": string,"id": string,"is_favorite": boolean,"is_prepared": boolean,"spell_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "always_prepared"?: boolean,"character_id": string,"created_at"?: string,"id"?: string,"is_favorite"?: boolean,"is_prepared"?: boolean,"spell_id": string
                  }
                  Update: {
                    "always_prepared"?: boolean,"character_id"?: string,"created_at"?: string,"id"?: string,"is_favorite"?: boolean,"is_prepared"?: boolean,"spell_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "character_spells_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "character_spells_spell_id_fkey"
      columns: ["spell_id"]
isOneToOne: false
      referencedRelation: "spells"
      referencedColumns: ["id"]
    }
                  ]
                },"characters": {
                  Row: {
                    "active_conditions": (string)[],"age": string | null,"alignment": string | null,"appearance": string | null,"appearance_config": Json | null,"armor_class": number,"background_name": string | null,"background_slug": string | null,"backstory": string | null,"campaign_id": string | null,"class_name": string | null,"class_slug": string | null,"cp": number,"created_at": string,"death_save_failures": number,"death_save_successes": number,"ep": number,"experience_points": number,"gender_presentation": string | null,"gp": number,"hit_dice_used": number,"hit_die": number,"hit_points_current": number,"hit_points_max": number,"hit_points_temp": number,"id": string,"languages": (string)[],"level": number,"name": string,"owner_id": string,"personality_traits": string | null,"portrait_path": string | null,"pp": number,"ruleset_id": string,"saving_throw_proficiencies": (string)[],"size": string,"sp": number,"species_name": string | null,"species_slug": string | null,"speed": number,"spell_slots": NonNullable<Json>,"spellcaster_progression": Database["public"]['Enums']["spellcaster_progression"],"spellcasting_ability": string | null,"status": Database["public"]['Enums']["character_status"],"subclass_name": string | null,"subclass_slug": string | null,"tool_proficiencies": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_conditions"?: (string)[],"age"?: string | null,"alignment"?: string | null,"appearance"?: string | null,"appearance_config"?: Json | null,"armor_class"?: number,"background_name"?: string | null,"background_slug"?: string | null,"backstory"?: string | null,"campaign_id"?: string | null,"class_name"?: string | null,"class_slug"?: string | null,"cp"?: number,"created_at"?: string,"death_save_failures"?: number,"death_save_successes"?: number,"ep"?: number,"experience_points"?: number,"gender_presentation"?: string | null,"gp"?: number,"hit_dice_used"?: number,"hit_die"?: number,"hit_points_current"?: number,"hit_points_max"?: number,"hit_points_temp"?: number,"id"?: string,"languages"?: (string)[],"level"?: number,"name": string,"owner_id": string,"personality_traits"?: string | null,"portrait_path"?: string | null,"pp"?: number,"ruleset_id"?: string,"saving_throw_proficiencies"?: (string)[],"size"?: string,"sp"?: number,"species_name"?: string | null,"species_slug"?: string | null,"speed"?: number,"spell_slots"?: NonNullable<Json>,"spellcaster_progression"?: Database["public"]['Enums']["spellcaster_progression"],"spellcasting_ability"?: string | null,"status"?: Database["public"]['Enums']["character_status"],"subclass_name"?: string | null,"subclass_slug"?: string | null,"tool_proficiencies"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "active_conditions"?: (string)[],"age"?: string | null,"alignment"?: string | null,"appearance"?: string | null,"appearance_config"?: Json | null,"armor_class"?: number,"background_name"?: string | null,"background_slug"?: string | null,"backstory"?: string | null,"campaign_id"?: string | null,"class_name"?: string | null,"class_slug"?: string | null,"cp"?: number,"created_at"?: string,"death_save_failures"?: number,"death_save_successes"?: number,"ep"?: number,"experience_points"?: number,"gender_presentation"?: string | null,"gp"?: number,"hit_dice_used"?: number,"hit_die"?: number,"hit_points_current"?: number,"hit_points_max"?: number,"hit_points_temp"?: number,"id"?: string,"languages"?: (string)[],"level"?: number,"name"?: string,"owner_id"?: string,"personality_traits"?: string | null,"portrait_path"?: string | null,"pp"?: number,"ruleset_id"?: string,"saving_throw_proficiencies"?: (string)[],"size"?: string,"sp"?: number,"species_name"?: string | null,"species_slug"?: string | null,"speed"?: number,"spell_slots"?: NonNullable<Json>,"spellcaster_progression"?: Database["public"]['Enums']["spellcaster_progression"],"spellcasting_ability"?: string | null,"status"?: Database["public"]['Enums']["character_status"],"subclass_name"?: string | null,"subclass_slug"?: string | null,"tool_proficiencies"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "characters_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "characters_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "characters_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "armor_proficiencies": (string)[],"created_at": string,"description": string,"expertise_count": number,"features": NonNullable<Json>,"hit_die": number,"id": string,"name": string,"primary_abilities": (string)[],"ruleset_id": string,"saving_throw_proficiencies": (string)[],"skill_choice_count": number,"skill_options": (string)[],"slug": string,"source_id": string,"spellcaster_progression": Database["public"]['Enums']["spellcaster_progression"],"spellcasting_ability": string | null,"starting_equipment_slugs": (string)[],"starting_gold": number,"weapon_proficiencies": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "armor_proficiencies"?: (string)[],"created_at"?: string,"description"?: string,"expertise_count"?: number,"features"?: NonNullable<Json>,"hit_die": number,"id"?: string,"name": string,"primary_abilities"?: (string)[],"ruleset_id"?: string,"saving_throw_proficiencies"?: (string)[],"skill_choice_count"?: number,"skill_options"?: (string)[],"slug": string,"source_id"?: string,"spellcaster_progression"?: Database["public"]['Enums']["spellcaster_progression"],"spellcasting_ability"?: string | null,"starting_equipment_slugs"?: (string)[],"starting_gold"?: number,"weapon_proficiencies"?: (string)[]
                  }
                  Update: {
                    "armor_proficiencies"?: (string)[],"created_at"?: string,"description"?: string,"expertise_count"?: number,"features"?: NonNullable<Json>,"hit_die"?: number,"id"?: string,"name"?: string,"primary_abilities"?: (string)[],"ruleset_id"?: string,"saving_throw_proficiencies"?: (string)[],"skill_choice_count"?: number,"skill_options"?: (string)[],"slug"?: string,"source_id"?: string,"spellcaster_progression"?: Database["public"]['Enums']["spellcaster_progression"],"spellcasting_ability"?: string | null,"starting_equipment_slugs"?: (string)[],"starting_gold"?: number,"weapon_proficiencies"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"content_sources": {
                  Row: {
                    "attribution": string,"created_at": string,"id": string,"is_official": boolean,"license": string,"license_url": string | null,"name": string,"publisher": string,"ruleset_id": string,"source_url": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attribution": string,"created_at"?: string,"id": string,"is_official"?: boolean,"license": string,"license_url"?: string | null,"name": string,"publisher": string,"ruleset_id": string,"source_url"?: string | null,"version": string
                  }
                  Update: {
                    "attribution"?: string,"created_at"?: string,"id"?: string,"is_official"?: boolean,"license"?: string,"license_url"?: string | null,"name"?: string,"publisher"?: string,"ruleset_id"?: string,"source_url"?: string | null,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_sources_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    }
                  ]
                },"dice_rolls": {
                  Row: {
                    "breakdown": string,"campaign_id": string | null,"character_id": string | null,"created_at": string,"expression": string,"id": number,"is_critical_fail": boolean,"is_critical_hit": boolean,"label": string | null,"mode": Database["public"]['Enums']["roll_mode"],"natural_d20": number | null,"notation": string,"terms": NonNullable<Json>,"total": number,"user_id": string,"visibility": Database["public"]['Enums']["roll_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "breakdown": string,"campaign_id"?: string | null,"character_id"?: string | null,"created_at"?: string,"expression": string,"id"?: never,"is_critical_fail"?: boolean,"is_critical_hit"?: boolean,"label"?: string | null,"mode"?: Database["public"]['Enums']["roll_mode"],"natural_d20"?: number | null,"notation": string,"terms": NonNullable<Json>,"total": number,"user_id": string,"visibility"?: Database["public"]['Enums']["roll_visibility"]
                  }
                  Update: {
                    "breakdown"?: string,"campaign_id"?: string | null,"character_id"?: string | null,"created_at"?: string,"expression"?: string,"id"?: never,"is_critical_fail"?: boolean,"is_critical_hit"?: boolean,"label"?: string | null,"mode"?: Database["public"]['Enums']["roll_mode"],"natural_d20"?: number | null,"notation"?: string,"terms"?: NonNullable<Json>,"total"?: number,"user_id"?: string,"visibility"?: Database["public"]['Enums']["roll_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "dice_rolls_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dice_rolls_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dice_rolls_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"encounter_combatants": {
                  Row: {
                    "action_used": boolean,"armor_class": number,"bonus_action_used": boolean,"campaign_id": string,"character_id": string | null,"conditions": (string)[],"created_at": string,"death_save_failures": number,"death_save_successes": number,"dex_tiebreaker": number,"encounter_id": string,"hp_current": number,"hp_max": number,"hp_temp": number,"id": string,"initiative": number,"is_concentrating": boolean,"is_hidden": boolean,"kind": Database["public"]['Enums']["combatant_kind"],"monster_id": string | null,"movement_max": number,"movement_used": number,"name": string,"notes": string | null,"reaction_used": boolean,"token_image": string | null,"token_size": string,"token_x": number | null,"token_y": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_used"?: boolean,"armor_class"?: number,"bonus_action_used"?: boolean,"campaign_id": string,"character_id"?: string | null,"conditions"?: (string)[],"created_at"?: string,"death_save_failures"?: number,"death_save_successes"?: number,"dex_tiebreaker"?: number,"encounter_id": string,"hp_current"?: number,"hp_max"?: number,"hp_temp"?: number,"id"?: string,"initiative"?: number,"is_concentrating"?: boolean,"is_hidden"?: boolean,"kind"?: Database["public"]['Enums']["combatant_kind"],"monster_id"?: string | null,"movement_max"?: number,"movement_used"?: number,"name": string,"notes"?: string | null,"reaction_used"?: boolean,"token_image"?: string | null,"token_size"?: string,"token_x"?: number | null,"token_y"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "action_used"?: boolean,"armor_class"?: number,"bonus_action_used"?: boolean,"campaign_id"?: string,"character_id"?: string | null,"conditions"?: (string)[],"created_at"?: string,"death_save_failures"?: number,"death_save_successes"?: number,"dex_tiebreaker"?: number,"encounter_id"?: string,"hp_current"?: number,"hp_max"?: number,"hp_temp"?: number,"id"?: string,"initiative"?: number,"is_concentrating"?: boolean,"is_hidden"?: boolean,"kind"?: Database["public"]['Enums']["combatant_kind"],"monster_id"?: string | null,"movement_max"?: number,"movement_used"?: number,"name"?: string,"notes"?: string | null,"reaction_used"?: boolean,"token_image"?: string | null,"token_size"?: string,"token_x"?: number | null,"token_y"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "encounter_combatants_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "encounter_combatants_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "encounter_combatants_encounter_id_fkey"
      columns: ["encounter_id"]
isOneToOne: false
      referencedRelation: "encounters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "encounter_combatants_monster_id_fkey"
      columns: ["monster_id"]
isOneToOne: false
      referencedRelation: "monsters"
      referencedColumns: ["id"]
    }
                  ]
                },"encounters": {
                  Row: {
                    "active_turn_index": number,"battle_map_url": string | null,"campaign_id": string,"created_at": string,"created_by": string,"description": string | null,"id": string,"is_visible_to_players": boolean,"name": string,"round_number": number,"session_number": number,"show_grid": boolean,"status": Database["public"]['Enums']["encounter_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_turn_index"?: number,"battle_map_url"?: string | null,"campaign_id": string,"created_at"?: string,"created_by": string,"description"?: string | null,"id"?: string,"is_visible_to_players"?: boolean,"name": string,"round_number"?: number,"session_number"?: number,"show_grid"?: boolean,"status"?: Database["public"]['Enums']["encounter_status"],"updated_at"?: string
                  }
                  Update: {
                    "active_turn_index"?: number,"battle_map_url"?: string | null,"campaign_id"?: string,"created_at"?: string,"created_by"?: string,"description"?: string | null,"id"?: string,"is_visible_to_players"?: boolean,"name"?: string,"round_number"?: number,"session_number"?: number,"show_grid"?: boolean,"status"?: Database["public"]['Enums']["encounter_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "encounters_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "encounters_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"factions": {
                  Row: {
                    "alignment": string,"campaign_id": string,"created_at": string,"created_by": string | null,"description": string,"goals": string,"headquarters_location_id": string | null,"id": string,"is_dm_only": boolean,"name": string,"reputation_tier": number,"shop_locked": boolean,"standing": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alignment"?: string,"campaign_id": string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"goals"?: string,"headquarters_location_id"?: string | null,"id"?: string,"is_dm_only"?: boolean,"name": string,"reputation_tier"?: number,"shop_locked"?: boolean,"standing"?: string,"updated_at"?: string
                  }
                  Update: {
                    "alignment"?: string,"campaign_id"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"goals"?: string,"headquarters_location_id"?: string | null,"id"?: string,"is_dm_only"?: boolean,"name"?: string,"reputation_tier"?: number,"shop_locked"?: boolean,"standing"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "factions_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factions_headquarters_location_id_fkey"
      columns: ["headquarters_location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"homebrew_content": {
                  Row: {
                    "body": string,"campaign_id": string | null,"category": string,"created_at": string,"id": string,"name": string,"owner_id": string,"payload": NonNullable<Json>,"ruleset_id": string,"source_id": string,"summary": string,"tags": (string)[],"updated_at": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"campaign_id"?: string | null,"category": string,"created_at"?: string,"id"?: string,"name": string,"owner_id": string,"payload"?: NonNullable<Json>,"ruleset_id"?: string,"source_id"?: string,"summary"?: string,"tags"?: (string)[],"updated_at"?: string,"visibility"?: string
                  }
                  Update: {
                    "body"?: string,"campaign_id"?: string | null,"category"?: string,"created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"payload"?: NonNullable<Json>,"ruleset_id"?: string,"source_id"?: string,"summary"?: string,"tags"?: (string)[],"updated_at"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "homebrew_content_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homebrew_content_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homebrew_content_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homebrew_content_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"global_assets": {
                  Row: {
                    "biome": string,"category": string,"created_at": string,"created_by": string | null,"id": string,"image_url": string,"tags": (string)[],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "biome"?: string,"category": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"image_url": string,"tags"?: (string)[],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "biome"?: string,"category"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"image_url"?: string,"tags"?: (string)[],"title": string,"updated_at"?: string
                  }
                  Relationships: []
                },"global_race_portraits": {
                  Row: {
                    "created_at": string,"created_by": string | null,"gender": string,"id": string,"image_url": string,"is_active": boolean,"label": string,"sort_order": number,"species_slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"gender"?: string,"id"?: string,"image_url": string,"is_active"?: boolean,"label": string,"sort_order"?: number,"species_slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"gender"?: string,"id"?: string,"image_url": string,"is_active"?: boolean,"label": string,"sort_order"?: number,"species_slug": string,"updated_at"?: string
                  }
                  Relationships: []
                },"items": {
                  Row: {
                    "armor_class_base": number | null,"category": Database["public"]['Enums']["item_category"],"cost_gp": number,"created_at": string,"damage_dice": string | null,"damage_type": string | null,"description": string,"dex_cap": number | null,"icon_url"?: string | null,"id": string,"magic_bonus": number,"name": string,"properties": (string)[],"rarity": Database["public"]['Enums']["item_rarity"],"ruleset_id": string,"slug": string,"source_id": string,"weapon_finesse": boolean,"weapon_ranged": boolean,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "armor_class_base"?: number | null,"category": Database["public"]['Enums']["item_category"],"cost_gp"?: number,"created_at"?: string,"damage_dice"?: string | null,"damage_type"?: string | null,"description"?: string,"dex_cap"?: number | null,"icon_url"?: string | null,"id"?: string,"magic_bonus"?: number,"name": string,"properties"?: (string)[],"rarity"?: Database["public"]['Enums']["item_rarity"],"ruleset_id"?: string,"slug": string,"source_id"?: string,"weapon_finesse"?: boolean,"weapon_ranged"?: boolean,"weight"?: number
                  }
                  Update: {
                    "armor_class_base"?: number | null,"category"?: Database["public"]['Enums']["item_category"],"cost_gp"?: number,"created_at"?: string,"damage_dice"?: string | null,"damage_type"?: string | null,"description"?: string,"dex_cap"?: number | null,"icon_url"?: string | null,"id"?: string,"magic_bonus"?: number,"name"?: string,"properties"?: (string)[],"rarity"?: Database["public"]['Enums']["item_rarity"],"ruleset_id"?: string,"slug"?: string,"source_id"?: string,"weapon_finesse"?: boolean,"weapon_ranged"?: boolean,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "items_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "campaign_id": string,"created_at": string,"created_by": string | null,"id": string,"image_path": string | null,"is_dm_only": boolean,"location_type": string,"lore": string,"map_x": number | null,"map_y": number | null,"name": string,"parent_location_id": string | null,"summary": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"image_path"?: string | null,"is_dm_only"?: boolean,"location_type"?: string,"lore"?: string,"map_x"?: number | null,"map_y"?: number | null,"name": string,"parent_location_id"?: string | null,"summary"?: string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"image_path"?: string | null,"is_dm_only"?: boolean,"location_type"?: string,"lore"?: string,"map_x"?: number | null,"map_y"?: number | null,"name"?: string,"parent_location_id"?: string | null,"summary"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_parent_location_id_fkey"
      columns: ["parent_location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"monsters": {
                  Row: {
                    "actions": NonNullable<Json>,"alignment": string,"armor_class": number,"armor_note": string | null,"bonus_actions": NonNullable<Json>,"cha": number,"challenge_rating": number,"con": number,"created_at": string,"creature_type": string,"description": string,"dex": number,"environment": (string)[],"hit_dice": string,"hit_points": number,"id": string,"immunities": string | null,"int": number,"languages": string,"legendary_actions": NonNullable<Json>,"name": string,"owner_id": string | null,"reactions": NonNullable<Json>,"resistances": string | null,"ruleset_id": string,"saving_throws": string | null,"senses": string,"size": string,"skills": string | null,"slug": string,"source_id": string,"speed": string,"str": number,"token_image_url"?: string | null,"traits": NonNullable<Json>,"updated_at": string,"vulnerabilities": string | null,"wis": number,"xp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actions"?: NonNullable<Json>,"alignment"?: string,"armor_class": number,"armor_note"?: string | null,"bonus_actions"?: NonNullable<Json>,"cha"?: number,"challenge_rating"?: number,"con"?: number,"created_at"?: string,"creature_type": string,"description"?: string,"dex"?: number,"environment"?: (string)[],"hit_dice"?: string,"hit_points": number,"id"?: string,"immunities"?: string | null,"int"?: number,"languages"?: string,"legendary_actions"?: NonNullable<Json>,"name": string,"owner_id"?: string | null,"reactions"?: NonNullable<Json>,"resistances"?: string | null,"ruleset_id"?: string,"saving_throws"?: string | null,"senses"?: string,"size"?: string,"skills"?: string | null,"slug": string,"source_id"?: string,"speed"?: string,"str"?: number,"token_image_url"?: string | null,"traits"?: NonNullable<Json>,"updated_at"?: string,"vulnerabilities"?: string | null,"wis"?: number,"xp"?: number
                  }
                  Update: {
                    "actions"?: NonNullable<Json>,"alignment"?: string,"armor_class"?: number,"armor_note"?: string | null,"bonus_actions"?: NonNullable<Json>,"cha"?: number,"challenge_rating"?: number,"con"?: number,"created_at"?: string,"creature_type"?: string,"description"?: string,"dex"?: number,"environment"?: (string)[],"hit_dice"?: string,"hit_points"?: number,"id"?: string,"immunities"?: string | null,"int"?: number,"languages"?: string,"legendary_actions"?: NonNullable<Json>,"name"?: string,"owner_id"?: string | null,"reactions"?: NonNullable<Json>,"resistances"?: string | null,"ruleset_id"?: string,"saving_throws"?: string | null,"senses"?: string,"size"?: string,"skills"?: string | null,"slug"?: string,"source_id"?: string,"speed"?: string,"str"?: number,"token_image_url"?: string | null,"traits"?: NonNullable<Json>,"updated_at"?: string,"vulnerabilities"?: string | null,"wis"?: number,"xp"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "monsters_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "monsters_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "monsters_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"npc_dm_secrets": {
                  Row: {
                    "campaign_id": string,"npc_id": string,"plot_hooks": string,"secrets": string,"statblock_notes": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"npc_id": string,"plot_hooks"?: string,"secrets"?: string,"statblock_notes"?: string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"npc_id"?: string,"plot_hooks"?: string,"secrets"?: string,"statblock_notes"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "npc_dm_secrets_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "npc_dm_secrets_npc_id_fkey"
      columns: ["npc_id"]
isOneToOne: true
      referencedRelation: "npcs"
      referencedColumns: ["id"]
    }
                  ]
                },"npcs": {
                  Row: {
                    "alignment": string,"appearance": string,"campaign_id": string,"created_at": string,"created_by": string | null,"disposition": string,"faction_id": string | null,"id": string,"is_dm_only": boolean,"location_id": string | null,"motivation": string,"name": string,"personality": string,"portrait_url": string | null,"species": string,"title_role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alignment"?: string,"appearance"?: string,"campaign_id": string,"created_at"?: string,"created_by"?: string | null,"disposition"?: string,"faction_id"?: string | null,"id"?: string,"is_dm_only"?: boolean,"location_id"?: string | null,"motivation"?: string,"name": string,"personality"?: string,"portrait_url"?: string | null,"species"?: string,"title_role"?: string,"updated_at"?: string
                  }
                  Update: {
                    "alignment"?: string,"appearance"?: string,"campaign_id"?: string,"created_at"?: string,"created_by"?: string | null,"disposition"?: string,"faction_id"?: string | null,"id"?: string,"is_dm_only"?: boolean,"location_id"?: string | null,"motivation"?: string,"name"?: string,"personality"?: string,"portrait_url"?: string | null,"species"?: string,"title_role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "npcs_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "npcs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "npcs_faction_id_fkey"
      columns: ["faction_id"]
isOneToOne: false
      referencedRelation: "factions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "npcs_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "active_campaign_id": string | null,"avatar_path": string | null,"bio": string | null,"created_at": string,"display_name": string,"id": string,"is_dev": boolean,"notifications_seen_at": string,"preferred_ruleset_id": string,"updated_at": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active_campaign_id"?: string | null,"avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name": string,"id": string,"is_dev"?: boolean,"notifications_seen_at"?: string,"preferred_ruleset_id"?: string,"updated_at"?: string,"username"?: string | null
                  }
                  Update: {
                    "active_campaign_id"?: string | null,"avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"is_dev"?: boolean,"notifications_seen_at"?: string,"preferred_ruleset_id"?: string,"updated_at"?: string,"username"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_active_campaign_fk"
      columns: ["active_campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_preferred_ruleset_id_fkey"
      columns: ["preferred_ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    }
                  ]
                },"quest_objectives": {
                  Row: {
                    "campaign_id": string,"created_at": string,"id": string,"is_completed": boolean,"quest_id": string,"sort_order": number,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"id"?: string,"is_completed"?: boolean,"quest_id": string,"sort_order"?: number,"title": string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"id"?: string,"is_completed"?: boolean,"quest_id"?: string,"sort_order"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quest_objectives_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quest_objectives_quest_id_fkey"
      columns: ["quest_id"]
isOneToOne: false
      referencedRelation: "quests"
      referencedColumns: ["id"]
    }
                  ]
                },"quests": {
                  Row: {
                    "campaign_id": string,"created_at": string,"created_by": string | null,"id": string,"is_dm_only": boolean,"location_id": string | null,"priority": string,"quest_giver_npc_id": string | null,"reward_summary": string,"status": string,"summary": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_dm_only"?: boolean,"location_id"?: string | null,"priority"?: string,"quest_giver_npc_id"?: string | null,"reward_summary"?: string,"status"?: string,"summary"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_dm_only"?: boolean,"location_id"?: string | null,"priority"?: string,"quest_giver_npc_id"?: string | null,"reward_summary"?: string,"status"?: string,"summary"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quests_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quests_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quests_location_id_fkey"
      columns: ["location_id"]
isOneToOne: false
      referencedRelation: "locations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quests_quest_giver_npc_id_fkey"
      columns: ["quest_giver_npc_id"]
isOneToOne: false
      referencedRelation: "npcs"
      referencedColumns: ["id"]
    }
                  ]
                },"rulesets": {
                  Row: {
                    "created_at": string,"edition_year": number,"id": string,"is_active": boolean,"name": string,"short_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"edition_year": number,"id": string,"is_active"?: boolean,"name": string,"short_name": string
                  }
                  Update: {
                    "created_at"?: string,"edition_year"?: number,"id"?: string,"is_active"?: boolean,"name"?: string,"short_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"session_dm_notes": {
                  Row: {
                    "campaign_id": string,"private_notes": string,"session_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"private_notes"?: string,"session_id": string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_id"?: string,"private_notes"?: string,"session_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_dm_notes_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_dm_notes_session_id_fkey"
      columns: ["session_id"]
isOneToOne: true
      referencedRelation: "campaign_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"skill_check_request_secrets": {
                  Row: {
                    "campaign_id": string,"created_at": string,"request_id": string,"secret_dc": number
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"request_id": string,"secret_dc": number
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"request_id"?: string,"secret_dc"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "skill_check_request_secrets_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "skill_check_request_secrets_request_id_fkey"
      columns: ["request_id"]
isOneToOne: true
      referencedRelation: "skill_check_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"skill_check_requests": {
                  Row: {
                    "campaign_id": string,"character_id": string | null,"check_type": string,"created_at": string,"dc": number | null,"hide_dc": boolean,"id": string,"is_success": boolean | null,"label": string,"requested_by": string,"resolved_at": string | null,"roll_breakdown": string | null,"roll_mode": string,"roll_total": number | null,"skill_key": string,"status": string,"target_user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"character_id"?: string | null,"check_type": string,"created_at"?: string,"dc"?: number | null,"hide_dc"?: boolean,"id"?: string,"is_success"?: boolean | null,"label": string,"requested_by": string,"resolved_at"?: string | null,"roll_breakdown"?: string | null,"roll_mode"?: string,"roll_total"?: number | null,"skill_key": string,"status"?: string,"target_user_id": string
                  }
                  Update: {
                    "campaign_id"?: string,"character_id"?: string | null,"check_type"?: string,"created_at"?: string,"dc"?: number | null,"hide_dc"?: boolean,"id"?: string,"is_success"?: boolean | null,"label"?: string,"requested_by"?: string,"resolved_at"?: string | null,"roll_breakdown"?: string | null,"roll_mode"?: string,"roll_total"?: number | null,"skill_key"?: string,"status"?: string,"target_user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "skill_check_requests_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "skill_check_requests_character_id_fkey"
      columns: ["character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "skill_check_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "skill_check_requests_target_user_id_fkey"
      columns: ["target_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"species": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"languages": (string)[],"name": string,"ruleset_id": string,"size": string,"slug": string,"source_id": string,"speed": number,"traits": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"languages"?: (string)[],"name": string,"ruleset_id"?: string,"size"?: string,"slug": string,"source_id"?: string,"speed"?: number,"traits"?: NonNullable<Json>
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"languages"?: (string)[],"name"?: string,"ruleset_id"?: string,"size"?: string,"slug"?: string,"source_id"?: string,"speed"?: number,"traits"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "species_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "species_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"spells": {
                  Row: {
                    "casting_time": string,"classes": (string)[],"components": string,"concentration": boolean,"created_at": string,"description": string,"duration": string,"higher_level": string | null,"id": string,"level": number,"name": string,"range_text": string,"ritual": boolean,"ruleset_id": string,"school": Database["public"]['Enums']["spell_school"],"slug": string,"source_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "casting_time": string,"classes"?: (string)[],"components": string,"concentration"?: boolean,"created_at"?: string,"description": string,"duration": string,"higher_level"?: string | null,"id"?: string,"level": number,"name": string,"range_text": string,"ritual"?: boolean,"ruleset_id"?: string,"school": Database["public"]['Enums']["spell_school"],"slug": string,"source_id"?: string
                  }
                  Update: {
                    "casting_time"?: string,"classes"?: (string)[],"components"?: string,"concentration"?: boolean,"created_at"?: string,"description"?: string,"duration"?: string,"higher_level"?: string | null,"id"?: string,"level"?: number,"name"?: string,"range_text"?: string,"ritual"?: boolean,"ruleset_id"?: string,"school"?: Database["public"]['Enums']["spell_school"],"slug"?: string,"source_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "spells_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "spells_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"subclasses": {
                  Row: {
                    "class_slug": string,"created_at": string,"description": string,"features": NonNullable<Json>,"id": string,"name": string,"ruleset_id": string,"slug": string,"source_id": string,"unlock_level": number
                  }
                  ComputedFields: never
                  Insert: {
                    "class_slug": string,"created_at"?: string,"description"?: string,"features"?: NonNullable<Json>,"id"?: string,"name": string,"ruleset_id"?: string,"slug": string,"source_id"?: string,"unlock_level"?: number
                  }
                  Update: {
                    "class_slug"?: string,"created_at"?: string,"description"?: string,"features"?: NonNullable<Json>,"id"?: string,"name"?: string,"ruleset_id"?: string,"slug"?: string,"source_id"?: string,"unlock_level"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "subclasses_ruleset_id_class_slug_fkey"
      columns: ["ruleset_id","class_slug"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["ruleset_id","slug"]
    },{
      foreignKeyName: "subclasses_ruleset_id_fkey"
      columns: ["ruleset_id"]
isOneToOne: false
      referencedRelation: "rulesets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subclasses_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "content_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"user_favorite_spells": {
                  Row: {
                    "created_at": string,"spell_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"spell_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"spell_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_favorite_spells_spell_id_fkey"
      columns: ["spell_id"]
isOneToOne: false
      referencedRelation: "spells"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_favorite_spells_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_party_rest":
{ Args: { "p_campaign_id": string,"p_character_ids"?: (string)[],"p_rest_type": string }; Returns: Json
                           },
"can_read_character":
{ Args: { "p_character_id": string }; Returns: boolean
                           },
"distribute_combat_rewards":
{ Args: { "p_character_ids": (string)[],"p_complete_encounter"?: boolean,"p_encounter_id": string,"p_loot_items"?: Json,"p_total_cp"?: number,"p_total_gp"?: number,"p_total_sp"?: number,"p_total_xp"?: number }; Returns: Json
                           },
"generate_invite_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_campaign_shop":
{ Args: { "p_campaign_id": string }; Returns: Json
                           },
"is_campaign_dm":
{ Args: { "p_campaign_id": string }; Returns: boolean
                           },
"is_campaign_member":
{ Args: { "p_campaign_id": string }; Returns: boolean
                           },
"join_campaign":
{ Args: { "p_invite_code": string }; Returns: string
                           },
"log_activity":
{ Args: { "p_actor_id": string,"p_campaign_id": string,"p_entity_id": string,"p_entity_type": string,"p_summary": string,"p_verb": string,"p_visibility"?: Database["public"]['Enums']["activity_visibility"] }; Returns: undefined
                           },
"owns_character":
{ Args: { "p_character_id": string }; Returns: boolean
                           },
"purchase_shop_item":
{ Args: { "p_campaign_id": string,"p_character_id": string,"p_item_id": string,"p_quantity"?: number }; Returns: Json
                           },
"regenerate_invite_code":
{ Args: { "p_campaign_id": string }; Returns: string
                           },
"set_member_role":
{ Args: { "p_campaign_id": string,"p_role": Database["public"]['Enums']["campaign_role"],"p_user_id": string }; Returns: undefined
                           },
"shares_campaign_with":
{ Args: { "p_user_id": string }; Returns: boolean
                           }
          }
          Enums: {
            "activity_visibility": "party"|"dm","campaign_difficulty": "casual"|"standard"|"hard"|"deadly","campaign_role": "dm"|"player","campaign_status": "planning"|"active"|"on_hold"|"completed"|"archived","character_status": "active"|"retired"|"deceased","combatant_kind": "pc"|"monster"|"npc","encounter_status": "prep"|"active"|"completed","item_category": "weapon"|"armor"|"shield"|"gear"|"tool"|"consumable"|"magic"|"treasure"|"custom","item_rarity": "common"|"uncommon"|"rare"|"very_rare"|"legendary"|"artifact","member_availability": "available"|"tentative"|"unavailable","roll_mode": "normal"|"advantage"|"disadvantage","roll_visibility": "public"|"dm"|"private","session_status": "scheduled"|"completed"|"cancelled","skill_proficiency_level": "proficient"|"expertise","spell_school": "Abjuration"|"Conjuration"|"Divination"|"Enchantment"|"Evocation"|"Illusion"|"Necromancy"|"Transmutation","spellcaster_progression": "none"|"full"|"half"|"pact"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "activity_visibility": ["party", "dm"],"campaign_difficulty": ["casual", "standard", "hard", "deadly"],"campaign_role": ["dm", "player"],"campaign_status": ["planning", "active", "on_hold", "completed", "archived"],"character_status": ["active", "retired", "deceased"],"combatant_kind": ["pc", "monster", "npc"],"encounter_status": ["prep", "active", "completed"],"item_category": ["weapon", "armor", "shield", "gear", "tool", "consumable", "magic", "treasure", "custom"],"item_rarity": ["common", "uncommon", "rare", "very_rare", "legendary", "artifact"],"member_availability": ["available", "tentative", "unavailable"],"roll_mode": ["normal", "advantage", "disadvantage"],"roll_visibility": ["public", "dm", "private"],"session_status": ["scheduled", "completed", "cancelled"],"skill_proficiency_level": ["proficient", "expertise"],"spell_school": ["Abjuration", "Conjuration", "Divination", "Enchantment", "Evocation", "Illusion", "Necromancy", "Transmutation"],"spellcaster_progression": ["none", "full", "half", "pact"]
          }
        }
} as const
