-- ============================================================================
-- Remus · Handover 9 (15 Dec 2026): QS COSTING, learnt from a quantity surveyor's workbook (ContraQS, House
-- Grobbelaar) Stephan was shown. Stephan: "You can build everything in." Four things, all additive:
--
-- 1. RATE BUILD-UP on a quote line: what one unit costs in labour, materials, plant and subcontractor. When any of
--    the four is filled, the line's unit_cost is their sum (kept so by the app), and the quote's cost split follows.
-- 2. PRELIMINARIES by basis: 'fixed' (a lump sum), 'time' (a cost per month; the quantity follows the job's length
--    from the plan) or 'value' (prelim_value_pct of the cost of the rest of the quote).
-- 3. BUYING IN ORDERING UNITS: waste % and the size and name of what the store sells (a 6 m³ load, a 50 kg bag, a
--    20 m roll), so the shopping list says how many to buy, rounded up.
-- 4. PROGRESS CLAIMS: how far along each quoted line (and each approved variation) is, claim by claim; a claim is
--    the value done to date less what earlier claims took, less retention, and can become a draft invoice.
--
-- 5. WHAT THE CLIENT SEES (quotes.client_detail): 'detailed' every line, 'grouped' materials and labour folded per
--    section, 'simple' one line per section. Quotes made before this keep 'detailed'; new quotes start 'grouped'
--    (Stephan: "by default, count it together").
--
-- Policies copy invoices' (members only, money people read, writers write).
-- ============================================================================
alter table public.quote_items add column if not exists rate_labour numeric(14,2);
alter table public.quote_items add column if not exists rate_material numeric(14,2);
alter table public.quote_items add column if not exists rate_plant numeric(14,2);
alter table public.quote_items add column if not exists rate_sub numeric(14,2);
alter table public.quote_items add column if not exists prelim_basis text;
alter table public.quote_items add column if not exists prelim_value_pct numeric(7,2);
alter table public.quote_items add column if not exists waste_pct numeric(7,2);
alter table public.quote_items add column if not exists pack_size numeric(14,3);
alter table public.quote_items add column if not exists pack_unit text;

alter table public.quotes add column if not exists client_detail text not null default 'detailed';
alter table public.quotes alter column client_detail set default 'grouped';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quote_items_prelim_basis_check') then
    alter table public.quote_items add constraint quote_items_prelim_basis_check
      check (prelim_basis is null or prelim_basis in ('fixed', 'time', 'value'));
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quotes_client_detail_check') then
    alter table public.quotes add constraint quotes_client_detail_check
      check (client_detail in ('detailed', 'grouped', 'simple'));
  end if;
end $$;

create table if not exists public.progress_claims (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  number integer not null,
  claim_date date not null default current_date,
  retention_pct numeric(5,2) not null default 0,
  vat_rate numeric(5,2) not null default 15,
  notes text,
  invoice_id uuid references public.invoices (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, number)
);

create table if not exists public.progress_claim_lines (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.progress_claims (id) on delete cascade,
  source text not null default 'quote' check (source in ('quote', 'variation')),
  quote_item_id uuid references public.quote_items (id) on delete set null,
  variation_id uuid references public.variations (id) on delete set null,
  section text,
  description text not null,
  contract_amount numeric(14,2) not null default 0,
  pct_complete numeric(5,2) not null default 0 check (pct_complete >= 0 and pct_complete <= 100),
  sort_order integer not null default 0
);

create index if not exists progress_claims_project_idx on public.progress_claims (project_id, number);
create index if not exists progress_claim_lines_claim_idx on public.progress_claim_lines (claim_id, sort_order);

alter table public.progress_claims enable row level security;
alter table public.progress_claim_lines enable row level security;

do $$
declare t text;
begin
  foreach t in array array['progress_claims', 'progress_claim_lines'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'remus_all') then
      execute format('create policy remus_all on public.%I for all to authenticated using ((select public.is_active_member())) with check ((select public.is_active_member()))', t);
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'remus_money_select') then
      execute format('create policy remus_money_select on public.%I as restrictive for select to authenticated using ((select public.sees_money_records()))', t);
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'remus_write_insert') then
      execute format('create policy remus_write_insert on public.%I as restrictive for insert to authenticated with check ((select public.can_write()))', t);
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'remus_write_update') then
      execute format('create policy remus_write_update on public.%I as restrictive for update to authenticated using ((select public.can_write())) with check ((select public.can_write()))', t);
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'remus_write_delete') then
      execute format('create policy remus_write_delete on public.%I as restrictive for delete to authenticated using ((select public.can_write()))', t);
    end if;
  end loop;
end $$;

grant select, insert, update, delete on public.progress_claims, public.progress_claim_lines to authenticated;
