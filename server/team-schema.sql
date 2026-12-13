-- LifeOS team MVP. Run once in a NEW Supabase project SQL Editor.
begin;
create table public.team_profiles(id uuid primary key references auth.users on delete cascade, name text not null, role text not null default 'employee' check(role in ('owner','deputy','employee')));
create function public.team_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into team_profiles(id,name) values(new.id,coalesce(new.raw_user_meta_data->>'name',split_part(new.email,'@',1))); return new; end $$;
create trigger team_user_created after insert on auth.users for each row execute function public.team_new_user();
insert into team_profiles(id,name) select id,coalesce(raw_user_meta_data->>'name',split_part(email,'@',1)) from auth.users;
create table public.team_projects(id uuid primary key default gen_random_uuid(),title text not null check(length(trim(title)) between 1 and 200),description text not null default '');
create table public.team_members(project_id uuid references team_projects on delete cascade,user_id uuid references team_profiles on delete cascade,primary key(project_id,user_id));
create table public.team_tasks(id uuid primary key default gen_random_uuid(),project_id uuid not null references team_projects on delete cascade,title text not null check(length(trim(title)) between 1 and 500),description text not null default '',owner_id uuid references team_profiles,collaborators uuid[] not null default '{}',due date,start_date date,status text not null default 'todo' check(status in('todo','doing','review','done')),version integer not null default 1,created_at timestamptz not null default now(),check(start_date is null or due is null or start_date<=due));
create table public.team_comments(id uuid primary key default gen_random_uuid(),task_id uuid not null references team_tasks on delete cascade,author_id uuid not null default auth.uid() references team_profiles,body text not null check(length(trim(body)) between 1 and 10000),kind text not null default 'comment' check(kind in('comment','event')),created_at timestamptz not null default now());
create table public.team_files(id uuid primary key default gen_random_uuid(),task_id uuid not null references team_tasks on delete cascade,object_path text not null unique,title text not null,uploader_id uuid not null default auth.uid() references team_profiles,created_at timestamptz not null default now());
create function public.team_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from team_profiles where id=auth.uid() and role in('owner','deputy')) $$;
create function public.team_access(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select team_admin() or exists(select 1 from team_members where project_id=pid and user_id=auth.uid()) $$;
create function public.team_edit(tid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from team_tasks where id=tid and team_access(project_id) and (team_admin() or owner_id=auth.uid() or auth.uid()=any(collaborators))) $$;
create function public.team_task_access(tid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from team_tasks where id=tid and team_access(project_id)) $$;
create function public.team_task_guard() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if TG_OP='UPDATE' then
  if new.project_id<>old.project_id or new.id<>old.id then raise exception 'Task location is immutable'; end if;
  if not team_admin() and (new.owner_id is distinct from old.owner_id or new.collaborators is distinct from old.collaborators or (new.status='done' and old.status<>'done')) then raise exception 'Only a manager can assign or accept work'; end if;
  new.version:=old.version+1;
  new.created_at:=old.created_at;
 end if;
 if new.owner_id is not null and not exists(select 1 from team_members where project_id=new.project_id and user_id=new.owner_id) then raise exception 'Owner must be a project member'; end if;
 if exists(select 1 from unnest(new.collaborators) uid where not exists(select 1 from team_members where project_id=new.project_id and user_id=uid)) then raise exception 'Collaborators must be project members'; end if;
 return new; end $$;
create trigger task_guard before insert or update on team_tasks for each row execute function team_task_guard();
create function public.team_task_log() returns trigger language plpgsql security definer set search_path=public as $$ begin
 insert into team_comments(task_id,author_id,body,kind) values(new.id,auth.uid(),case when TG_OP='INSERT' then 'Создана задача' else 'Изменены поля: '||concat_ws(', ',case when new.title is distinct from old.title then 'название' end,case when new.description is distinct from old.description then 'описание' end,case when new.due is distinct from old.due then 'дедлайн' end,case when new.start_date is distinct from old.start_date then 'дата начала' end,case when new.owner_id is distinct from old.owner_id then 'ответственный' end,case when new.collaborators is distinct from old.collaborators then 'соисполнители' end,case when new.status is distinct from old.status then 'статус: '||new.status end) end,'event'); return new; end $$;
create trigger task_log after insert or update on team_tasks for each row execute function team_task_log();
alter table team_profiles enable row level security;
alter table team_projects enable row level security;
alter table team_members enable row level security;
alter table team_tasks enable row level security;
alter table team_comments enable row level security;
alter table team_files enable row level security;
create policy profiles_read on team_profiles for select to authenticated using(true);
create policy projects_read on team_projects for select to authenticated using(team_access(id));
create policy projects_write on team_projects for all to authenticated using(team_admin()) with check(team_admin());
create policy members_read on team_members for select to authenticated using(team_access(project_id));
create policy members_write on team_members for all to authenticated using(team_admin()) with check(team_admin());
create policy tasks_read on team_tasks for select to authenticated using(team_access(project_id));
create policy tasks_create on team_tasks for insert to authenticated with check(team_admin());
create policy tasks_update on team_tasks for update to authenticated using(team_edit(id)) with check(team_access(project_id));
create policy comments_read on team_comments for select to authenticated using(team_task_access(task_id));
create policy comments_create on team_comments for insert to authenticated with check(team_task_access(task_id) and author_id=auth.uid() and kind='comment');
create policy files_read on team_files for select to authenticated using(team_task_access(task_id));
create policy files_create on team_files for insert to authenticated with check(team_edit(task_id) and uploader_id=auth.uid() and split_part(object_path,'/',1)=task_id::text and exists(select 1 from storage.objects where bucket_id='team-files' and name=object_path));
insert into storage.buckets(id,name,public,file_size_limit) values('team-files','team-files',false,20971520);
-- The first path component is a task UUID. Invalid paths cannot pass access checks.
create function public.team_path_task(path text) returns uuid language plpgsql immutable as $$ begin return split_part(path,'/',1)::uuid; exception when invalid_text_representation then return null; end $$;
create policy team_storage_read on storage.objects for select to authenticated using(bucket_id='team-files' and team_task_access(team_path_task(name)));
create policy team_storage_insert on storage.objects for insert to authenticated with check(bucket_id='team-files' and team_edit(team_path_task(name)));
create policy team_storage_delete on storage.objects for delete to authenticated using(bucket_id='team-files' and team_edit(team_path_task(name)) and (owner_id=auth.uid()::text or team_admin()));
revoke all on team_profiles,team_projects,team_members,team_tasks,team_comments,team_files from anon,authenticated;
grant select on team_profiles to authenticated;
grant select,insert,update,delete on team_projects,team_members to authenticated;
grant select,insert,update on team_tasks to authenticated;
grant select,insert on team_comments,team_files to authenticated;
-- Trigger functions must never be invoked as client RPCs.
revoke execute on function team_new_user(),team_task_guard(),team_task_log() from public,anon,authenticated;
revoke execute on function team_admin(),team_access(uuid),team_edit(uuid),team_task_access(uuid),team_path_task(text) from public,anon;
grant execute on function team_admin(),team_access(uuid),team_edit(uuid),team_task_access(uuid),team_path_task(text) to authenticated;
create index on team_tasks(project_id);
create index on team_comments(task_id,created_at);
create index on team_files(task_id);
create index on team_members(user_id);
commit;
