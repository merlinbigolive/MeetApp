-- MEEi: expose privacy-filtered unique video view counts in profile/feed engagement.
-- Safe migration: dropping/recreating is required because PostgreSQL cannot change
-- a RETURNS TABLE shape with CREATE OR REPLACE FUNCTION.
drop function if exists public.get_profile_post_engagement(uuid[]);

create function public.get_profile_post_engagement(target_post_ids uuid[])
returns table (
  post_id uuid,
  like_count bigint,
  viewer_liked boolean,
  view_count bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select
    p.id as post_id,
    (select count(*) from public.post_likes pl where pl.post_id = p.id) as like_count,
    exists (
      select 1 from public.post_likes mine
      where mine.post_id = p.id and mine.user_id = auth.uid()
    ) as viewer_liked,
    (
      select count(*)
      from public.post_views pv
      where pv.post_id = p.id
        and not public.is_blocked_for_current_user(pv.viewer_id)
    ) as view_count
  from public.posts p
  join public.profiles owner_profile on owner_profile.id = p.user_id
  where auth.uid() is not null
    and p.id = any(coalesce(target_post_ids, array[]::uuid[]))
    and not public.is_blocked_for_current_user(p.user_id)
    and (
      p.user_id = auth.uid()
      or (
        p.visibility = 'public'
        and owner_profile.is_private = false
      )
      or (
        p.visibility = 'followers'
        and exists (
          select 1 from public.follows f
          where f.follower_id = auth.uid()
            and f.followed_id = p.user_id
            and f.status = 'accepted'
        )
      )
    );
$function$;


-- Record one unique view per signed-in account, only when the post is visible to that viewer.
create or replace function public.record_public_post_view(target_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  insert into public.post_views (post_id, viewer_id)
  select p.id, auth.uid()
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  where p.id = target_post_id
    and p.post_type = 'video'
    and not public.is_blocked_for_current_user(p.user_id)
    and (
      p.user_id = auth.uid()
      or (p.visibility = 'public' and pr.is_private = false)
      or (
        p.visibility = 'followers'
        and exists (
          select 1 from public.follows f
          where f.follower_id = auth.uid()
            and f.followed_id = p.user_id
            and f.status = 'accepted'
        )
      )
    )
  on conflict (post_id, viewer_id) do update
    set viewed_at = now();
end;
$$;

revoke all on function public.record_public_post_view(uuid) from public, anon;
grant execute on function public.record_public_post_view(uuid) to authenticated;

revoke all on function public.get_profile_post_engagement(uuid[]) from public, anon;
grant execute on function public.get_profile_post_engagement(uuid[]) to authenticated;
