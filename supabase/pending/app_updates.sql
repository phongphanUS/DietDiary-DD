begin;
-- Public binaries only. No food images/user content; no client write policy.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('app-updates','app-updates',true,20971520,array['application/octet-stream','application/json'])
on conflict(id) do nothing;
commit;
