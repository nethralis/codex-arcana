-- =============================================================================
-- D&D Companion — Migration 0002: Reference data
-- Rulesets and licensed content sources. These rows are required by foreign-key
-- defaults (profiles.preferred_ruleset_id, campaigns.ruleset_id), so they live
-- in a migration rather than seed.sql.
-- =============================================================================

insert into public.rulesets (id, name, short_name, edition_year) values
  ('dnd5e-2024', 'Dungeons & Dragons 5th Edition (2024 revision)', '5e 2024', 2024),
  ('dnd5e-2014', 'Dungeons & Dragons 5th Edition (2014)', '5e 2014', 2014)
on conflict (id) do update set name = excluded.name, short_name = excluded.short_name;

insert into public.content_sources
  (id, name, publisher, version, ruleset_id, license, license_url, attribution, source_url, is_official)
values
  (
    'srd-5.2', 'System Reference Document 5.2', 'Wizards of the Coast LLC', '5.2', 'dnd5e-2024',
    'CC-BY-4.0', 'https://creativecommons.org/licenses/by/4.0/legalcode',
    'This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.',
    'https://www.dndbeyond.com/srd', true
  ),
  (
    'srd-5.1', 'System Reference Document 5.1', 'Wizards of the Coast LLC', '5.1', 'dnd5e-2014',
    'CC-BY-4.0', 'https://creativecommons.org/licenses/by/4.0/legalcode',
    'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.',
    'https://dnd.wizards.com/resources/systems-reference-document', true
  ),
  (
    'homebrew', 'Homebrew', 'Community', '1', 'dnd5e-2024',
    'User generated', null,
    'User-generated content. Owned by its creator; not official D&D content.',
    null, false
  )
on conflict (id) do update set
  name = excluded.name, attribution = excluded.attribution, license = excluded.license,
  license_url = excluded.license_url, source_url = excluded.source_url;
