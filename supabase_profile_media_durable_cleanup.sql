-- MEEi Profile media durable cleanup and upload-intent lifecycle.
-- Repository-only migration. Test on disposable/staging Supabase first.
-- NEVER apply to production without separate explicit approval.
begin;

create schema if not exists meei_private;
revoke all on schema meei_private from public, anon, authenticated;

create table if not exists meei_private.profile_media_upload_intents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  media_kind text not null check (media_kind in ('avatar','cover','post')),
  bucket_id text not null default 'usay-media' check (bucket_id = 'usay-media'),
  storage_path text not null unique,
  content_type text not null,
  state text not null default 'pending'
    check (state in ('pending','attached','deleting','deleted','dead')),
  attempt_count integer not null default 0 check (attempt_count between 0 and 8),
  created_at timestamptz not null default now(),
  attached_at timestamptz,
  lease_until timestamptz,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  updated_at timestamptz not null default now()
);

create table if not exists meei_private.profile_media_cleanup_jobs (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null default 'usay-media' check (bucket_id = 'usay-media'),
  storage_path text not null,
  owner_id uuid,
  media_kind text check (media_kind in ('avatar','cover','post')),
  state text not null default 'pending'
    check (state in ('pending','processing','completed','skipped_referenced','dead')),
  attempt_count integer not null default 0 check (attempt_count between 0 and 8),
  created_at timestamptz not null default now(),
  lease_until timestamptz,
  next_attempt_at timestamptz not null default now(),
  completed_at timestamptz,
  last_error text,
  unique (bucket_id, storage_path)
);

alter table meei_private.profile_media_upload_intents enable row level security;
alter table meei_private.profile_media_cleanup_jobs enable row level security;
revoke all on meei_private.profile_media_upload_intents, meei_private.profile_media_cleanup_jobs
  from public, anon, authenticated, service_role;

create or replace function public.create_profile_media_upload_intent(
  p_kind text,
  p_mime_type text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_extension text;
  v_path text;
begin
  if v_owner is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_kind is null or p_kind not in ('avatar','cover','post') then
    raise exception 'Unsupported profile media kind' using errcode = '22023';
  end if;
  if p_kind = 'avatar' and p_mime_type not in ('image/jpeg','image/png','image/webp','image/heic') then
    raise exception 'Avatar must be an allowed image type' using errcode = '22023';
  end if;
  v_extension := case p_mime_type
    when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png'
    when 'image/webp' then 'webp'
    when 'image/heic' then 'heic'
    when 'video/mp4' then 'mp4'
    when 'video/quicktime' then 'mov'
    when 'video/webm' then 'webm'
    else null
  end;
  if v_extension is null then
    raise exception 'Unsupported profile media MIME type' using errcode = '22023';
  end if;
  if p_kind = 'avatar' and p_mime_type like 'video/%' then
    raise exception 'Avatar cannot be a video' using errcode = '22023';
  end if;
  v_path := v_owner::text || '/' || p_kind || '/' || gen_random_uuid()::text || '.' || v_extension;
  insert into meei_private.profile_media_upload_intents(owner_id, media_kind, storage_path, content_type)
  values (v_owner, p_kind, v_path, p_mime_type);
  return v_path;
end;
$$;
revoke all on function public.create_profile_media_upload_intent(text,text) from public, anon;
grant execute on function public.create_profile_media_upload_intent(text,text) to authenticated;

create or replace function meei_private.attach_profile_media_upload_intent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_intent meei_private.profile_media_upload_intents%rowtype;
begin
  if tg_op = 'UPDATE' and new.storage_path is not distinct from old.storage_path then
    return new;
  end if;
  select * into v_intent
  from meei_private.profile_media_upload_intents
  where storage_path = new.storage_path
  for update;
  if not found
    or v_intent.owner_id <> new.user_id
    or v_intent.media_kind <> new.kind
    or v_intent.bucket_id <> 'usay-media'
    or v_intent.state <> 'pending' then
    raise exception 'A valid pending upload intent is required for new profile media' using errcode = '42501';
  end if;
  update meei_private.profile_media_upload_intents
  set state = 'attached', attached_at = now(), updated_at = now()
  where id = v_intent.id;
  return new;
end;
$$;
revoke all on function meei_private.attach_profile_media_upload_intent() from public, anon, authenticated;

drop trigger if exists profile_media_attach_upload_intent on public.profile_media;
create trigger profile_media_attach_upload_intent
before insert or update of storage_path on public.profile_media
for each row execute function meei_private.attach_profile_media_upload_intent();

create or replace function meei_private.enqueue_profile_media_cleanup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
  v_owner uuid;
  v_kind text;
begin
  if tg_op = 'DELETE' then
    v_path := old.storage_path; v_owner := old.user_id; v_kind := old.kind;
  else
    if new.storage_path is not distinct from old.storage_path then return new; end if;
    v_path := old.storage_path; v_owner := old.user_id; v_kind := old.kind;
  end if;
  if v_path is not null
    and not exists (select 1 from public.profile_media pm where pm.storage_path = v_path)
    and not exists (select 1 from public.posts p where p.media_path = v_path) then
    insert into meei_private.profile_media_cleanup_jobs(bucket_id, storage_path, owner_id, media_kind)
    values ('usay-media', v_path, v_owner, v_kind)
    on conflict (bucket_id, storage_path) do nothing;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function meei_private.enqueue_profile_media_cleanup() from public, anon, authenticated;

drop trigger if exists profile_media_enqueue_cleanup_update on public.profile_media;
create trigger profile_media_enqueue_cleanup_update
after update of storage_path on public.profile_media
for each row execute function meei_private.enqueue_profile_media_cleanup();
drop trigger if exists profile_media_enqueue_cleanup_delete on public.profile_media;
create trigger profile_media_enqueue_cleanup_delete
after delete on public.profile_media
for each row execute function meei_private.enqueue_profile_media_cleanup();

create or replace function public.profile_media_path_is_referenced(p_storage_path text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Worker role required' using errcode = '42501';
  end if;
  return exists (select 1 from public.profile_media pm where pm.storage_path = p_storage_path)
      or exists (select 1 from public.posts p where p.media_path = p_storage_path);
end;
$$;
revoke all on function public.profile_media_path_is_referenced(text) from public, anon, authenticated;
grant execute on function public.profile_media_path_is_referenced(text) to service_role;

create or replace function public.claim_profile_media_cleanup_batch(p_limit integer default 25)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_item record; v_result jsonb := '[]'::jsonb; v_limit integer := least(greatest(coalesce(p_limit,25),1),50);
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Worker role required' using errcode = '42501';
  end if;
  update meei_private.profile_media_cleanup_jobs
    set state='dead', lease_until=null, last_error=coalesce(last_error,'Worker lease expired after retry limit')
    where state='processing' and lease_until < now() and attempt_count >= 8;
  update meei_private.profile_media_upload_intents
    set state='dead', lease_until=null, last_error=coalesce(last_error,'Worker lease expired after retry limit'), updated_at=now()
    where state='deleting' and lease_until < now() and attempt_count >= 8;
  for v_item in
    select j.id, j.storage_path, j.owner_id, j.media_kind, j.attempt_count
    from meei_private.profile_media_cleanup_jobs j
    where (j.state='pending' or (j.state='processing' and j.lease_until < now()))
      and j.attempt_count < 8
      and j.next_attempt_at <= now()
    order by j.created_at
    limit v_limit
    for update skip locked
  loop
    if exists (select 1 from public.profile_media pm where pm.storage_path=v_item.storage_path)
       or exists (select 1 from public.posts p where p.media_path=v_item.storage_path) then
      update meei_private.profile_media_cleanup_jobs set state='skipped_referenced', completed_at=now(),
        last_error='Path is still referenced; object was not deleted' where id=v_item.id;
    else
      update meei_private.profile_media_cleanup_jobs set state='processing',
        attempt_count=attempt_count+1, lease_until=now()+interval '5 minutes' where id=v_item.id;
      v_result := v_result || jsonb_build_array(jsonb_build_object(
        'work_type','cleanup_job','work_id',v_item.id,'storage_path',v_item.storage_path,
        'owner_id',v_item.owner_id,'media_kind',v_item.media_kind,'attempt_count',v_item.attempt_count+1));
    end if;
  end loop;
  for v_item in
    select i.id, i.storage_path, i.owner_id, i.media_kind, i.attempt_count
    from meei_private.profile_media_upload_intents i
    where ((i.state='pending' and i.created_at < now()-interval '2 hours' and i.next_attempt_at<=now())
       or (i.state='deleting' and i.lease_until < now()))
      and i.attempt_count < 8
    order by i.created_at
    limit greatest(v_limit - jsonb_array_length(v_result),0)
    for update skip locked
  loop
    if exists (select 1 from public.profile_media pm where pm.storage_path=v_item.storage_path)
       or exists (select 1 from public.posts p where p.media_path=v_item.storage_path) then
      update meei_private.profile_media_upload_intents set state='dead', last_error='Integrity check found a referenced path; object was not deleted',
        updated_at=now() where id=v_item.id;
    else
      update meei_private.profile_media_upload_intents set state='deleting',
        attempt_count=attempt_count+1, lease_until=now()+interval '5 minutes', updated_at=now()
        where id=v_item.id;
      v_result := v_result || jsonb_build_array(jsonb_build_object(
        'work_type','upload_intent','work_id',v_item.id,'storage_path',v_item.storage_path,
        'owner_id',v_item.owner_id,'media_kind',v_item.media_kind,'attempt_count',v_item.attempt_count+1));
    end if;
  end loop;
  return v_result;
end;
$$;
revoke all on function public.claim_profile_media_cleanup_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_profile_media_cleanup_batch(integer) to service_role;

create or replace function public.finish_profile_media_cleanup_work(
  p_work_type text, p_work_id uuid, p_success boolean, p_error text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_attempt integer;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Worker role required' using errcode = '42501';
  end if;
  if p_work_type = 'cleanup_job' then
    select attempt_count into v_attempt from meei_private.profile_media_cleanup_jobs where id=p_work_id for update;
    if not found then return; end if;
    if p_success then
      update meei_private.profile_media_cleanup_jobs set state='completed', completed_at=now(), lease_until=null, last_error=null where id=p_work_id;
    else
      update meei_private.profile_media_cleanup_jobs set
        state=case when v_attempt>=8 then 'dead' else 'pending' end,
        next_attempt_at=now()+make_interval(secs => least(3600,30*(2^least(v_attempt,7))::integer)),
        lease_until=null, last_error=left(coalesce(p_error,'Storage deletion failed'),500)
      where id=p_work_id;
    end if;
  elsif p_work_type = 'upload_intent' then
    select attempt_count into v_attempt from meei_private.profile_media_upload_intents where id=p_work_id for update;
    if not found then return; end if;
    if p_success then
      update meei_private.profile_media_upload_intents set state='deleted', lease_until=null, last_error=null, updated_at=now() where id=p_work_id;
    else
      update meei_private.profile_media_upload_intents set
        state=case when v_attempt>=8 then 'dead' else 'pending' end,
        next_attempt_at=now()+make_interval(secs => least(3600,30*(2^least(v_attempt,7))::integer)),
        lease_until=null, last_error=left(coalesce(p_error,'Storage deletion failed'),500), updated_at=now()
      where id=p_work_id;
    end if;
  else
    raise exception 'Unsupported cleanup work type' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.finish_profile_media_cleanup_work(text,uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.finish_profile_media_cleanup_work(text,uuid,boolean,text) to service_role;

commit;
