-- ============================================================================
-- ADICIONAR CAMPOS DE I18N E TIMEZONE AO TENANT_SETTINGS
-- ============================================================================
-- Adiciona suporte a internacionalização e timezone por tenant
-- ============================================================================

-- Adicionar colunas de idioma e timezone
alter table public.tenant_settings
  add column if not exists idioma text default 'pt-PT' check (idioma in ('pt-PT', 'en-US', 'fr-FR')),
  add column if not exists timezone text default 'Europe/Lisbon',
  add column if not exists moeda text default 'EUR' check (moeda in ('EUR', 'USD', 'GBP', 'BRL', 'AOA'));

-- Comentários
comment on column public.tenant_settings.idioma is 'Idioma da interface (pt-PT, en-US, fr-FR)';
comment on column public.tenant_settings.timezone is 'Timezone do estabelecimento (ex: Europe/Lisbon, America/New_York)';
comment on column public.tenant_settings.moeda is 'Moeda utilizada (EUR, USD, GBP, BRL, AOA)';
