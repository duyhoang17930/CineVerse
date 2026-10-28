begin;
set local role cineverse_support_owner;

alter table support.case_audit
  drop constraint case_audit_action_check;
alter table support.case_audit
  add constraint case_audit_action_check
  check (action in ('submitted', 'status_changed', 'note_added', 'retention_purged', 'staff_viewed'));

reset role;
commit;
