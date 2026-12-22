-- Altiora Companion cloud sync schema
-- Run this once in the Supabase SQL editor.
-- Then paste the project URL and anon key into companion/cloud-config.js.
--
-- Access model
-- - The browser never stores a user password in Supabase Auth.
-- - Each client is scoped by a SHA-256 hash of email + access code.
-- - The hash is sent as p_client_key. Direct table access is denied.
-- - companion_push uses revision checks plus updated_at so a stale
--   device cannot overwrite a newer snapshot. Conflicts return the
--   stored payload so the app can merge by timestamp and retry.

create table if not exists public.companion_states (
    client_key text primary key,
    payload jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now(),
    revision bigint not null default 1,
    constraint companion_states_key_format check (client_key ~ '^[a-f0-9]{64}$')
);

comment on table public.companion_states is
    'Per-client Companion snapshots, keyed by a hashed access code.';

alter table public.companion_states enable row level security;

revoke all on table public.companion_states from anon, authenticated, public;

-- No anon/authenticated policies: the table is reachable only through
-- the security-definer functions below.

create or replace function public.companion_key_ok(p_client_key text)
returns boolean
language sql
immutable
as $$
    select p_client_key is not null and p_client_key ~ '^[a-f0-9]{64}$';
$$;

create or replace function public.companion_pull(p_client_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    rec public.companion_states%rowtype;
begin
    if not public.companion_key_ok(p_client_key) then
        raise exception 'invalid client key';
    end if;

    select * into rec
    from public.companion_states
    where client_key = p_client_key;

    if not found then
        return null;
    end if;

    return jsonb_build_object(
        'payload', rec.payload,
        'updated_at', rec.updated_at,
        'revision', rec.revision
    );
end;
$$;

create or replace function public.companion_push(
    p_client_key text,
    p_payload jsonb,
    p_updated_at timestamptz,
    p_base_revision bigint default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    rec public.companion_states%rowtype;
    incoming_at timestamptz;
    expected bigint;
begin
    if not public.companion_key_ok(p_client_key) then
        raise exception 'invalid client key';
    end if;

    if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
        raise exception 'invalid payload';
    end if;

    incoming_at := coalesce(p_updated_at, now());
    expected := coalesce(p_base_revision, 0);

    select * into rec
    from public.companion_states
    where client_key = p_client_key
    for update;

    if not found then
        if expected <> 0 then
            return jsonb_build_object(
                'ok', false,
                'conflict', true,
                'payload', '{}'::jsonb,
                'updated_at', incoming_at,
                'revision', 0
            );
        end if;

        insert into public.companion_states (client_key, payload, updated_at, revision)
        values (p_client_key, p_payload, incoming_at, 1)
        returning * into rec;

        return jsonb_build_object(
            'ok', true,
            'conflict', false,
            'payload', rec.payload,
            'updated_at', rec.updated_at,
            'revision', rec.revision
        );
    end if;

    if rec.revision <> expected then
        return jsonb_build_object(
            'ok', false,
            'conflict', true,
            'payload', rec.payload,
            'updated_at', rec.updated_at,
            'revision', rec.revision
        );
    end if;

    update public.companion_states
    set payload = p_payload,
        updated_at = incoming_at,
        revision = rec.revision + 1
    where client_key = p_client_key
    returning * into rec;

    return jsonb_build_object(
        'ok', true,
        'conflict', false,
        'payload', rec.payload,
        'updated_at', rec.updated_at,
        'revision', rec.revision
    );
end;
$$;

revoke all on function public.companion_key_ok(text) from public;
revoke all on function public.companion_pull(text) from public;
revoke all on function public.companion_push(text, jsonb, timestamptz, bigint) from public;

grant execute on function public.companion_pull(text) to anon, authenticated;
grant execute on function public.companion_push(text, jsonb, timestamptz, bigint) to anon, authenticated;
