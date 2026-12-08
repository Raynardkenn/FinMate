-- Pencarian HYBRID: kemiripan vektor + bonus kata kunci. Run sekali di SQL Editor.
create or replace function public.search_transactions(query_embedding vector(768), query_text text default '', match_count int default 8)
returns table (id uuid, description text, merchant text, amount bigint, type text, category text, occurred_on date, similarity float)
language sql stable security invoker as $$   -- INVOKER: RLS tetap membatasi ke user login
  select t.id, t.description, t.merchant, t.amount, t.type, c.name, t.occurred_on,
    (case when t.embedding is null then 0 else greatest(1 - (t.embedding <=> query_embedding), 0) end
     + case when query_text <> '' and (t.description ilike '%'||query_text||'%' or t.merchant ilike '%'||query_text||'%'
            or c.name ilike '%'||query_text||'%') then 0.3 else 0 end)::float as similarity
  from public.transactions t join public.categories c on c.id = t.category_id
  where t.embedding is not null
     or (query_text <> '' and (t.description ilike '%'||query_text||'%' or t.merchant ilike '%'||query_text||'%'))
  order by similarity desc limit match_count; $$;
