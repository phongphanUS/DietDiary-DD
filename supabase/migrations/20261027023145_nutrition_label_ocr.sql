-- Standalone additive migration: do not replay legacy initial migrations.
create schema if not exists app_private;
create table app_private.label_scan_policy (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default true,
  daily_limit integer not null check (daily_limit between 1 and 20),
  monthly_limit integer not null check (monthly_limit between 1 and 600)
);
insert into app_private.label_scan_policy(singleton, enabled, daily_limit, monthly_limit)
values (true, true, 20, 600);
create table app_private.label_scan_requests (
  request_id uuid primary key,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  status text not null default 'reserved' check (status in ('reserved','success','provider_error','timeout','invalid_output','usage_exceeded')),
  reserved_vnd numeric not null check (reserved_vnd > 0 and reserved_vnd <= 300),
  charged_vnd numeric check (charged_vnd >= 0),
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0)
);
create index label_scan_requests_created_at_idx on app_private.label_scan_requests(created_at);
alter table app_private.label_scan_policy enable row level security;
alter table app_private.label_scan_requests enable row level security;
revoke all on app_private.label_scan_policy, app_private.label_scan_requests from public, anon, authenticated, service_role;

-- Only the authenticated backend service can reserve/settle; browser users
-- cannot bypass request counting or consume other users' quota via this RPC.
create function app_private.reserve_label_scan(p_user_id uuid, p_request_id uuid, p_reserved_vnd numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_policy app_private.label_scan_policy%rowtype;
  v_now timestamptz := clock_timestamp();
  v_day timestamptz;
  v_month timestamptz;
  v_daily bigint;
  v_monthly bigint;
begin
  if p_request_id is null or p_reserved_vnd is null or p_reserved_vnd <= 0 or p_reserved_vnd > 300 then
    return jsonb_build_object('status','invalid');
  end if;
  if p_user_id is null or not exists(select 1 from auth.identities i where i.user_id=p_user_id and i.provider='google') then
    return jsonb_build_object('status','forbidden');
  end if;
  perform pg_advisory_xact_lock(786204271);
  select * into v_policy from app_private.label_scan_policy where singleton;
  if not found or not v_policy.enabled then return jsonb_build_object('status','disabled'); end if;
  if exists(select 1 from app_private.label_scan_requests where request_id=p_request_id) then
    return jsonb_build_object('status','duplicate');
  end if;
  v_day := date_trunc('day', v_now at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
  v_month := date_trunc('month', v_now at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
  select count(*), count(*) filter (where created_at >= v_day)
    into v_monthly, v_daily from app_private.label_scan_requests where created_at >= v_month;
  if v_monthly >= v_policy.monthly_limit then return jsonb_build_object('status','month_limit'); end if;
  if v_daily >= v_policy.daily_limit then return jsonb_build_object('status','day_limit'); end if;
  insert into app_private.label_scan_requests(request_id,user_id,created_at,reserved_vnd)
    values(p_request_id,p_user_id,v_now,p_reserved_vnd);
  return jsonb_build_object('status','reserved');
end;
$$;
create function app_private.finish_label_scan(p_user_id uuid,p_request_id uuid,p_status text,p_input_tokens integer,p_output_tokens integer,p_charged_vnd numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_reserved numeric;
begin
  if p_status not in ('success','provider_error','timeout','invalid_output','usage_exceeded')
    or p_input_tokens < 0 or p_output_tokens < 0 or p_charged_vnd < 0 then
    return jsonb_build_object('status','invalid');
  end if;
  select reserved_vnd into v_reserved from app_private.label_scan_requests
    where request_id=p_request_id and user_id=p_user_id and status='reserved' for update;
  if not found then return jsonb_build_object('status','unchanged'); end if;
  update app_private.label_scan_requests set status=p_status,finished_at=clock_timestamp(),
    input_tokens=p_input_tokens,output_tokens=p_output_tokens,charged_vnd=coalesce(p_charged_vnd,v_reserved)
    where request_id=p_request_id and user_id=p_user_id;
  if p_status='usage_exceeded' or p_charged_vnd > v_reserved + 0.01 then
    update app_private.label_scan_policy set enabled=false where singleton;
  end if;
  return jsonb_build_object('status','finished');
end;
$$;
revoke all on function app_private.reserve_label_scan(uuid,uuid,numeric) from public, anon, authenticated;
revoke all on function app_private.finish_label_scan(uuid,uuid,text,integer,integer,numeric) from public, anon, authenticated;
grant usage on schema app_private to service_role;
grant execute on function app_private.reserve_label_scan(uuid,uuid,numeric) to service_role;
grant execute on function app_private.finish_label_scan(uuid,uuid,text,integer,integer,numeric) to service_role;

-- The public API wrappers are SECURITY INVOKER and service-role-only.
create function public.reserve_label_scan(p_user_id uuid,p_request_id uuid,p_reserved_vnd numeric)
returns jsonb language sql security invoker set search_path = '' as $$
  select app_private.reserve_label_scan(p_user_id,p_request_id,p_reserved_vnd);
$$;
create function public.finish_label_scan(p_user_id uuid,p_request_id uuid,p_status text,p_input_tokens integer,p_output_tokens integer,p_charged_vnd numeric)
returns jsonb language sql security invoker set search_path = '' as $$
  select app_private.finish_label_scan(p_user_id,p_request_id,p_status,p_input_tokens,p_output_tokens,p_charged_vnd);
$$;
revoke all on function public.reserve_label_scan(uuid,uuid,numeric) from public, anon, authenticated;
revoke all on function public.finish_label_scan(uuid,uuid,text,integer,integer,numeric) from public, anon, authenticated;
grant execute on function public.reserve_label_scan(uuid,uuid,numeric) to service_role;
grant execute on function public.finish_label_scan(uuid,uuid,text,integer,integer,numeric) to service_role;
