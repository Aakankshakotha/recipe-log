// Builds supabase/foods.sql from src/data/foods.ts:  node scripts/make-foods-sql.ts
import { writeFileSync } from 'node:fs'
import { FOOD_SEED } from '../src/data/foods.ts'

const text = (s: string) => `'${s.replace(/'/g, "''")}'`
const list = (xs: string[]) => `array[${xs.map(text).join(', ')}]::text[]`
const num = (n: number | undefined) => (n == null ? 'null' : String(n))

const json = (o: object | undefined) => (o && Object.keys(o).length ? `'${JSON.stringify(o)}'::jsonb` : 'null')

const COLUMNS =
  'name, aliases, groups, ignore, fibre_per_100g, sugar_fraction, tsp, tbsp, cup, ml, piece, energy_kcal, protein_g, carbs_g, fat_g, micros, rank'

const rows = FOOD_SEED.map((f, rank) =>
  `  (${[
    text(f.name),
    list(f.aliases ?? []),
    list(f.groups ?? []),
    f.ignore ? 'true' : 'false',
    num(f.fibre),
    num(f.sugar),
    num(f.tsp),
    num(f.tbsp),
    num(f.cup),
    num(f.ml),
    num(f.piece),
    num(f.kcal),
    num(f.protein),
    num(f.carbs),
    num(f.fat),
    json(f.micros),
    String(rank),
  ].join(', ')})`,
)

const sql = `-- The shared list of foods the nutrition labels are worked out from.
-- Run this once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Generated from src/data/foods.ts by scripts/make-foods-sql.ts. Safe to run again:
-- it never overwrites a food you have already edited.
--
-- Afterwards, change foods in Table Editor → foods. The app picks the changes up the next time it opens:
--   * a row with the same name as a built-in food replaces it
--   * a row with a new name adds a food
-- Columns: name, aliases (other spellings; they must be spelled exactly), groups
-- (protein, strong, mild, veg, grain, fibre, sugar, fat), ignore (true for seasonings and liquids),
-- fibre_per_100g, sugar_fraction (share of the weight that is added sugar), the grams in a
-- teaspoon, tablespoon, cup, millilitre and one piece, and per 100 g of the raw or dry food: energy_kcal,
-- protein_g, carbs_g, fat_g and micros (json with fe, ca, mg, k in mg, fol in µg, c in mg, a in µg, b12 in µg). "rank" breaks ties: lower comes first.

create table if not exists public.foods (
  id             bigint generated always as identity primary key,
  name           text        not null unique,
  aliases        text[]      not null default '{}',
  groups         text[]      not null default '{}',
  ignore         boolean     not null default false,
  fibre_per_100g numeric,
  sugar_fraction numeric,
  tsp            numeric,
  tbsp           numeric,
  cup            numeric,
  ml             numeric,
  piece          numeric,
  energy_kcal    numeric,
  protein_g      numeric,
  carbs_g        numeric,
  fat_g          numeric,
  micros         jsonb,
  rank           integer     not null default 1000,
  updated_at     timestamptz not null default now()
);

-- A table made by an earlier version of this script gets the nutrition columns added.
alter table public.foods add column if not exists energy_kcal numeric;
alter table public.foods add column if not exists protein_g   numeric;
alter table public.foods add column if not exists carbs_g     numeric;
alter table public.foods add column if not exists fat_g       numeric;
alter table public.foods add column if not exists micros      jsonb;

alter table public.foods enable row level security;

-- Everyone can read the list, signed in or not. Nobody can change it from the app:
-- there are no insert, update or delete policies, so only the dashboard can edit it.
drop policy if exists "anyone can read foods" on public.foods;
create policy "anyone can read foods" on public.foods
  for select to anon, authenticated
  using (true);

create or replace function public.touch_foods_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists foods_touch on public.foods;
create trigger foods_touch before update on public.foods
  for each row execute function public.touch_foods_updated_at();

insert into public.foods
  (${COLUMNS})
values
${rows.join(',\n')}
on conflict (name) do nothing;

-- Foods that were already in the table get the nutrition values filled in, only where they are still empty,
-- so nothing you have edited is overwritten.
update public.foods f set
  energy_kcal = coalesce(f.energy_kcal, v.energy_kcal),
  protein_g   = coalesce(f.protein_g,   v.protein_g),
  carbs_g     = coalesce(f.carbs_g,     v.carbs_g),
  fat_g       = coalesce(f.fat_g,       v.fat_g),
  micros      = coalesce(f.micros,      v.micros)
from (values
${FOOD_SEED.filter((f) => f.kcal != null).map((f) => `  (${[text(f.name), num(f.kcal), num(f.protein), num(f.carbs), num(f.fat), json(f.micros)].join(', ')})`).join(',\n')}
) as v(name, energy_kcal, protein_g, carbs_g, fat_g, micros)
where f.name = v.name;
`

writeFileSync(new URL('../supabase/foods.sql', import.meta.url), sql)
console.log(`Wrote supabase/foods.sql with ${FOOD_SEED.length} foods`)
