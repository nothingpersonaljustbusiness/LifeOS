-- Run AFTER team-schema.sql. Safe to rerun; no existing data is deleted.
begin;
alter table team_comments add column if not exists project_id uuid references team_projects on delete cascade;
update team_comments c set project_id=t.project_id from team_tasks t where t.id=c.task_id and c.project_id is null;
alter table team_comments alter column project_id set not null;
alter table team_comments alter column task_id drop not null;
create or replace function team_comment_guard() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if new.task_id is not null then select project_id into new.project_id from team_tasks where id=new.task_id; end if;
 new.created_at:=now();return new;end $$;
drop trigger if exists comment_guard on team_comments;
create trigger comment_guard before insert on team_comments for each row execute function team_comment_guard();
drop policy if exists comments_read on team_comments;
create policy comments_read on team_comments for select to authenticated using(team_access(project_id));
drop policy if exists comments_create on team_comments;
create policy comments_create on team_comments for insert to authenticated with check(team_access(project_id) and author_id=auth.uid() and kind='comment' and (task_id is null or team_task_access(task_id)));
create index if not exists team_chat_project on team_comments(project_id,created_at,id);
create table if not exists team_notes(id uuid primary key default gen_random_uuid(),project_id uuid not null references team_projects on delete cascade,author_id uuid not null default auth.uid() references team_profiles,body text not null check(length(trim(body)) between 1 and 20000),version integer not null default 1,updated_at timestamptz not null default now());
alter table team_notes enable row level security;
drop policy if exists notes_read on team_notes;
create policy notes_read on team_notes for select to authenticated using(team_access(project_id));
drop policy if exists notes_create on team_notes;
create policy notes_create on team_notes for insert to authenticated with check(team_access(project_id) and author_id=auth.uid());
drop policy if exists notes_edit on team_notes;
create policy notes_edit on team_notes for update to authenticated using(team_access(project_id) and (author_id=auth.uid() or team_admin())) with check(team_access(project_id) and (author_id=auth.uid() or team_admin()));
drop policy if exists notes_delete on team_notes;
create policy notes_delete on team_notes for delete to authenticated using(team_access(project_id) and (author_id=auth.uid() or team_admin()));
create or replace function team_note_guard() returns trigger language plpgsql as $$ begin
 if TG_OP='UPDATE' then new.project_id:=old.project_id;new.author_id:=old.author_id;new.id:=old.id;new.version:=old.version+1;else new.version:=1;end if;
 new.updated_at:=now();return new;end $$;
drop trigger if exists note_guard on team_notes;
create trigger note_guard before insert or update on team_notes for each row execute function team_note_guard();
alter table team_tasks add column if not exists started_at timestamptz;
alter table team_tasks add column if not exists direction text not null default '';
create table if not exists team_flow_events(id uuid primary key default gen_random_uuid(),project_id uuid not null references team_projects on delete cascade,task_id uuid not null references team_tasks on delete cascade,kind text not null check(kind in('created','completed','reopened')),at timestamptz not null default now(),actor_id uuid references team_profiles,owner_id uuid references team_profiles,started_at timestamptz,task_created_at timestamptz not null,direction text not null default '');
alter table team_flow_events add column if not exists direction text not null default '';
alter table team_flow_events enable row level security;
drop policy if exists flow_read on team_flow_events;
create policy flow_read on team_flow_events for select to authenticated using(team_access(project_id));
create unique index if not exists one_task_creation on team_flow_events(task_id) where kind='created';
create index if not exists flow_period on team_flow_events(project_id,at);
-- Old creation dates are known; creator and completion dates are deliberately unknown.
insert into team_flow_events(project_id,task_id,kind,at,task_created_at) select project_id,id,'created',created_at,created_at from team_tasks on conflict do nothing;
create or replace function team_flow_guard() returns trigger language plpgsql security definer set search_path=public as $$ begin
 new.direction:=trim(new.direction);
 if TG_OP='INSERT' then new.created_at:=now();new.started_at:=case when new.status='doing' then now() else null end;
 else new.started_at:=old.started_at;if old.status='done' and new.status<>'done' then new.started_at:=case when new.status='doing' then now() else null end;elsif old.started_at is null and new.status='doing' then new.started_at:=now();end if;end if;return new;end $$;
drop trigger if exists zz_flow_guard on team_tasks;
create trigger zz_flow_guard before insert or update on team_tasks for each row execute function team_flow_guard();
create or replace function team_flow_log() returns trigger language plpgsql security definer set search_path=public as $$ declare k text;begin
 if TG_OP='INSERT' then k:='created';elsif old.status<>'done' and new.status='done' then k:='completed';elsif old.status='done' and new.status<>'done' then k:='reopened';else return new;end if;
 insert into team_flow_events(project_id,task_id,kind,actor_id,owner_id,started_at,task_created_at,direction) values(new.project_id,new.id,k,auth.uid(),new.owner_id,new.started_at,new.created_at,new.direction);return new;end $$;
drop trigger if exists flow_log on team_tasks;
create trigger flow_log after insert or update on team_tasks for each row execute function team_flow_log();
revoke all on team_notes,team_flow_events from anon,authenticated;
grant select,insert,update,delete on team_notes to authenticated;
grant select on team_flow_events to authenticated;
revoke execute on function team_comment_guard(),team_note_guard(),team_flow_guard(),team_flow_log() from public,anon,authenticated;
commit;
