-- FinMate schema: Postgres + pgvector + RLS (Supabase). Jalankan di SQL Editor.
create extension if not exists vector;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, created_at timestamptz default now());

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, type text not null check (type in ('cash','bank','e-wallet','other')),
  initial_balance bigint not null default 0, is_active boolean not null default true,
  created_at timestamptz default now());

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, type text not null check (type in ('income','expense')));

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  wallet_id uuid not null references public.wallets(id),
  category_id uuid not null references public.categories(id),
  type text not null check (type in ('income','expense')),
  amount bigint not null check (amount > 0),          -- IDR, integer (tanpa float)
  occurred_on date not null default current_date,
  description text, merchant text,
  embedding vector(768),                               -- Gemini embedding 768 dim
  created_at timestamptz default now());
create index on public.transactions using hnsw (embedding vector_cosine_ops);
create index on public.transactions (user_id, occurred_on desc);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id),
  limit_amount bigint not null check (limit_amount > 0),
  start_date date not null, end_date date not null, check (end_date >= start_date));

-- Pastikan wallet & kategori yang dirujuk milik user yang sama
create function public.check_ownership() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'transactions' then
    if not exists (select 1 from wallets where id = new.wallet_id and user_id = new.user_id)
      then raise exception 'wallet bukan milik user'; end if;
    if not exists (select 1 from categories where id = new.category_id and user_id = new.user_id and type = new.type)
      then raise exception 'kategori tidak valid'; end if;
  else
    if not exists (select 1 from categories where id = new.category_id and user_id = new.user_id and type = 'expense')
      then raise exception 'budget hanya untuk kategori expense'; end if;
  end if; return new; end $$;
create trigger tx_owner before insert or update on public.transactions for each row execute function public.check_ownership();
create trigger bg_owner before insert or update on public.budgets for each row execute function public.check_ownership();

-- ===== ROW LEVEL SECURITY =====
alter table public.profiles     enable row level security;
alter table public.wallets      enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;

create policy "profiles_own" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
do $$ declare t text; begin
  foreach t in array array['wallets','categories','transactions','budgets'] loop
    execute format('create policy "%s_own" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t, t);
  end loop; end $$;

-- Saat user baru daftar: buat profil + kategori default
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  insert into public.categories(user_id, name, type)
    select new.id, n, 'expense' from unnest(array['Makan','Transport','Kos','Hiburan','Belanja','Lainnya']) n;
  insert into public.categories(user_id, name, type)
    select new.id, n, 'income' from unnest(array['Uang Saku','Gaji','Lainnya']) n;
  return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ===== View & fungsi (security_invoker => RLS tetap berlaku) =====
create view public.wallet_balances with (security_invoker = true) as
select w.id, w.name, w.type, w.is_active,
  w.initial_balance + coalesce(sum(case t.type when 'income' then t.amount else -t.amount end),0) as balance
from wallets w left join transactions t on t.wallet_id = w.id group by w.id;

create view public.budget_progress with (security_invoker = true) as
select b.id, b.category_id, c.name as category, b.limit_amount, b.start_date, b.end_date,
  coalesce(sum(t.amount),0) as spent,
  b.limit_amount - coalesce(sum(t.amount),0) as remaining,
  round(coalesce(sum(t.amount),0) * 100.0 / b.limit_amount, 1) as pct,
  case when coalesce(sum(t.amount),0) >= b.limit_amount then 'exceeded'
       when coalesce(sum(t.amount),0) >= b.limit_amount * 0.8 then 'warning' else 'normal' end as status
from budgets b join categories c on c.id = b.category_id
left join transactions t on t.category_id = b.category_id and t.type = 'expense'
  and t.occurred_on between b.start_date and b.end_date
group by b.id, c.name;

create function public.match_transactions(query_embedding vector(768), match_count int default 5)
returns table (id uuid, description text, merchant text, amount bigint, occurred_on date, similarity float)
language sql stable security invoker as $$   -- INVOKER: RLS membatasi ke user login
  select id, description, merchant, amount, occurred_on, 1 - (embedding <=> query_embedding)
  from public.transactions where embedding is not null
  order by embedding <=> query_embedding limit match_count; $$;
