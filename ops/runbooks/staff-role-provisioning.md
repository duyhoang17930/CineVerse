# Staff role provisioning

Staff access is not self-service. No browser or public Gateway route can add roles. The Identity runtime role is read-only on `identity.user_roles`; owner access is required to assign or revoke one.

## Supported role-to-permission map

| Role               | Permissions                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------ |
| `support_agent`    | `support.cases.read`, `support.cases.manage`, `support.cases.notes`                        |
| `content_editor`   | `catalog.content.read`, `catalog.content.edit`, `catalog.media.upload`                    |
| `venue_operator`   | `cinema.venues.manage`, `booking.inventory.manage`                                         |
| `finance_operator` | `cinema.pricing.manage`, `booking.offers.manage`                                           |
| `platform_admin`   | Explicit allow-list of currently supported permissions; reserve for a named platform owner |

Support workflows and Catalog draft authoring consume these checks. Content editors can upload private images to editable drafts; new files remain unverified. Catalog review, publication, archive, and media-rights operations remain unavailable until their owners approve them; other domain workflows are still read-only.

New CRUD permissions are registered with no role mapping by default. They are not inherited by
`platform_admin`; add an explicit role binding and platform-admin allow-list entry only after the
owning team approves the action and its service-side state and audit rules. A permission shown in
the admin session alone does not enable a write route.

## Assign a role

Use an audited owner database connection after verifying the employee identity and approval record. Replace the example UUIDs and reason with the approved Identity user and ticket/change reference. Execute in one transaction:

```sql
begin;
set local app.cineverse_staff_actor_id = '00000000-0000-4000-8000-000000000001';
set local app.cineverse_staff_reason = 'access-ticket-123';
insert into identity.user_roles (user_id, role_name, assigned_by)
values (
  '00000000-0000-4000-8000-000000000002',
  'support_agent',
  '00000000-0000-4000-8000-000000000001'
)
on conflict (user_id, role_name) do nothing;
commit;
```

The database trigger rejects role changes without both session settings and writes an append-only `identity.user_role_events` record. Verify the assigned row and matching audit event using the owner connection. Runtime services cannot write either table. Avoid using the `platform_admin` role unless the approval explicitly requires broad permissions.

## Revoke a role

Use the same owner connection, actor and reason settings, then delete the exact `(user_id, role_name)` assignment. The trigger writes the `revoked` event in the same transaction. Assigned staff identities and audit actors are retained by foreign-key restrictions; follow the privacy/retention owner process before removing an Auth account.

## Support staff requests

The private Support routes require the Support service token plus a distinct `X-CineVerse-Staff-Token`. They also forward the staff user's active Identity session cookie and `X-CineVerse-Staff-Id`; Identity verifies that the cookie belongs to that exact user and that the role permits the requested action. Case reads, status changes and notes are recorded in the append-only Support access audit. Never put either service token in browser JavaScript. The public Gateway has no Support staff route.
