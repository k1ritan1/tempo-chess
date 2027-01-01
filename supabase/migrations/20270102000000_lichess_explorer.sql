-- Shared Explorer cache and a single upstream request lease.
create table public.tempo_explorer_cache (
  cache_key text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create table public.tempo_explorer_gate (
  singleton boolean primary key default true check (singleton),
  available_at timestamptz not null default now(),
  lease uuid
);
insert into public.tempo_explorer_gate(singleton) values (true);
alter table public.tempo_explorer_cache enable row level security;
alter table public.tempo_explorer_gate enable row level security;
revoke all on public.tempo_explorer_cache, public.tempo_explorer_gate from public, anon, authenticated;

create function public.tempo_explorer_acquire(p_key text, p_lease uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $$
declare
  cached jsonb;
  gate timestamptz;
  stamp timestamptz := clock_timestamp();
begin
  if length(p_key) > 400 or p_lease is null then raise exception 'invalid request'; end if;
  select available_at into gate from public.tempo_explorer_gate where singleton for update;
  select payload into cached from public.tempo_explorer_cache
    where cache_key = p_key and created_at > stamp - interval '7 days';
  if found then return jsonb_build_object('data', cached); end if;
  if gate > stamp then
    return jsonb_build_object('wait', greatest(1, ceil(extract(epoch from gate - stamp))::integer));
  end if;
  update public.tempo_explorer_gate set available_at = stamp + interval '15 seconds', lease = p_lease where singleton;
  return jsonb_build_object('acquired', true);
end;
$$;

create function public.tempo_explorer_finish(p_key text, p_lease uuid, p_data jsonb, p_delay integer)
returns void language plpgsql security definer set search_path = pg_catalog as $$
declare
  active uuid;
begin
  select lease into active from public.tempo_explorer_gate where singleton for update;
  if active is distinct from p_lease or p_lease is null then return; end if;
  if p_data is not null then
    insert into public.tempo_explorer_cache(cache_key, payload, created_at)
      values (p_key, p_data, clock_timestamp())
      on conflict (cache_key) do update set payload = excluded.payload, created_at = excluded.created_at;
    delete from public.tempo_explorer_cache where created_at < now() - interval '7 days';
    delete from public.tempo_explorer_cache where cache_key in (
      select cache_key from public.tempo_explorer_cache order by created_at desc offset 500
    );
  end if;
  update public.tempo_explorer_gate
    set available_at = clock_timestamp() + make_interval(secs => greatest(2, least(3600, p_delay))), lease = null
    where singleton;
end;
$$;
revoke all on function public.tempo_explorer_acquire(text, uuid) from public, anon, authenticated;
revoke all on function public.tempo_explorer_finish(text, uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.tempo_explorer_acquire(text, uuid) to service_role;
grant execute on function public.tempo_explorer_finish(text, uuid, jsonb, integer) to service_role;
