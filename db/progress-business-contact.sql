-- 선택 사항. 조직 열과 기존 조회 함수를 확인한 뒤 별도 승인을 받아 설치한다.
-- 되돌릴 때 TRACK_PUBLIC_CONTACTS를 끄고 새 함수만 제거한다. 기존 조회·데이터는 그대로다.
begin;
create or replace function public.app_track_with_contact(p_hash text)
returns setof jsonb
language sql stable security definer set search_path = ''
as $$
  select to_jsonb(base) || jsonb_build_object('business_line',
    case when t.kind='repair' and t.shop='mokgam'
      and t.closed_at is null and t.canceled_at is null
      and t.note ~ '다음 연락 예정 · [0-9]{4}년 [0-9]{2}월 [0-9]{2}일 [0-9]{2}:[0-9]{2}$'
    then (
      -- 현재 방문 ID만 대조한다. 여러 줄의 책임자가 다르거나 미배정이면 지점으로 안내한다.
      with owners as (
        select coalesce(nullif(btrim(item->>'customerOwner'),''),
          case when coalesce(item->>'customerUnassigned','false') = 'false'
            then nullif(btrim(item->>'addedBy'),'') end) as who
        from public.staff_settings r cross join (values ('cars'),('out'),('planned')) as sections(k)
        cross join lateral jsonb_array_elements(case when jsonb_typeof(r.v->sections.k)='array'
            then r.v->sections.k else '[]'::jsonb end) as items(item)
        where r.org=t.org and r.k='factoryReport' and item->>'trackId'=t.id::text
      ), agreed as (
        select min(who) as id from owners
        having count(*)=count(who) and count(distinct who)=1
      )
      select s.v->'contacts'->>m.id
      from agreed a join public.staff_members m on m.id=a.id and m.active and m.org=t.org
      join public.staff_settings s on s.org=t.org and s.k='repairPublic'
      where jsonb_typeof(s.v->'contacts'->m.id)='string'
        and (s.v->'contacts'->>m.id) ~ '^0[0-9]{1,3}-?[0-9]{3,4}-?[0-9]{4}$'
    ) end)
  from public.app_track_by_hash(p_hash) as base
  join public.app_tracks t on t.token_hash=p_hash
  where p_hash ~ '^[0-9a-f]{64}$' and t.hidden_at is null and t.factory=false and not (t.tags ? 'staff')
  limit 1
$$;
revoke all on function public.app_track_with_contact(text) from public, anon, authenticated;
grant execute on function public.app_track_with_contact(text) to anon, service_role;
commit;
