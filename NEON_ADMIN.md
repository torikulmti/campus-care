# Neon SQL Editor — Cleanup & Seed Runbook

Run these in the Neon Console → project `odd-dawn-02008469` → **SQL Editor** → select the branch → paste and run.

Firebase Authentication is **not** touched. Deleting a row in `users` only removes the app profile; if that person signs in again later, a fresh profile is created automatically. No Firebase console action is required.

`DELETE FROM complaints` automatically cascades to `complaint_attachments`, `complaint_updates` and `notification_logs`.

## 1. Wipe test data (keep bootstrap admins)

Deletes every complaint and every account except the bootstrap admin emails.

```sql
BEGIN;

DELETE FROM complaints;

DELETE FROM users
WHERE lower(email) NOT IN (
  'kdptanzim0@gmail.com',
  'avigilzack@gmail.com',
  'torikulmti49@gmail.com'
);

COMMIT;
```

## 2. Wipe test data (keep all admin accounts)

Deletes every complaint and every student/staff account. All `admin` rows stay.

```sql
BEGIN;

DELETE FROM complaints;

DELETE FROM users
WHERE role <> 'admin';

COMMIT;
```

## 3. Remove demo seed data only

Deletes only seeded demo users (`demo-*` / synthetic emails) and seeded complaints. Real accounts stay.

```sql
BEGIN;

DELETE FROM complaints
WHERE id LIKE 'cmp-rmu-%'
   OR user_id LIKE 'demo-%';

DELETE FROM users
WHERE uid LIKE 'demo-%'
   OR lower(email) IN (
     'rafiqul.islam@rmu.edu.bd',
     'admin.ops@rmu.edu.bd',
     'farhana.akter@rmu.edu.bd',
     'kamrul.hasan@rmu.edu.bd',
     'tanvir.ahmed@rmu.edu.bd',
     'farhana.bba@rmu.edu.bd',
     'sajidul.islam@rmu.edu.bd',
     'mim.chowdhury@rmu.edu.bd'
   );

COMMIT;
```

## 4. Delete all complaints only

Accounts stay.

```sql
DELETE FROM complaints;
```

## 5. Delete student & staff accounts only

Only accounts with no remaining complaints; admin accounts stay.

```sql
DELETE FROM users u
WHERE u.role <> 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM complaints c WHERE c.user_id = u.uid
  );
```

## 6. Verify counts

```sql
SELECT 'users' AS table_name, count(*) FROM users
UNION ALL SELECT 'complaints', count(*) FROM complaints
UNION ALL SELECT 'complaint_updates', count(*) FROM complaint_updates
UNION ALL SELECT 'complaint_attachments', count(*) FROM complaint_attachments
UNION ALL SELECT 'notification_logs', count(*) FROM notification_logs;
```

## Notes

- **Images in Vercel Blob:** SQL deletes DB rows only. Images uploaded to Vercel Blob are not removed by SQL — delete them from Vercel Dashboard → Storage → Blob store, or use the in-app **Team & Access → Wipe Test Data** button which also deletes blobs.
- **Seed demo data back:** use the admin app at `/team` → **Seed Demo Data**, or locally run `bun run db:seed` with `DATABASE_URL` set to the Neon branch URL.
- **In-app alternative:** `/team` → **Seed & Cleanup Test Data** has all the same actions (with blob deletion) and is admin-only.
