begin;
set local role cineverse_support_owner;

alter table support.staff_notes
  add column idempotency_key_hash char(64),
  add column request_fingerprint char(64),
  add constraint support_staff_notes_key_hash_check
    check (idempotency_key_hash is null or idempotency_key_hash ~ '^[a-f0-9]{64}$'),
  add constraint support_staff_notes_request_hash_check
    check (request_fingerprint is null or request_fingerprint ~ '^[a-f0-9]{64}$'),
  add constraint support_staff_notes_idempotency_pair_check
    check ((idempotency_key_hash is null) = (request_fingerprint is null));

create unique index support_staff_notes_idempotency_idx
  on support.staff_notes (staff_id, idempotency_key_hash)
  where idempotency_key_hash is not null;

commit;
