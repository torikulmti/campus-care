# Smart Campus IS — Multi-Role Security Specification

## Identity & Role Tiers
1. **Student (`student`)**: Authenticated campus user (default role on self-registration).
   - Can read/update only their own profile (`name`, `studentId`, `department`; `role` and `email` immutable).
   - Can create complaints strictly with `userId == actor.uid`, `status == 'Pending'`, no pre-assigned `assignedStaffUid`, and at most 3 bounded image attachments (<= 90KB each).
   - Can view ONLY their own complaints and ONLY public (`isInternal == false`) timeline updates.
   - Can verify (`Confirm Fixed` -> `Resolved`) or reopen (`Not Solved` -> `Reopened`) ONLY their own complaints in `Awaiting Verification` state.
2. **Campus Maintenance Staff (`staff`)**: Provisioned exclusively by a Campus Administrator in PostgreSQL (`users.role = 'staff'`).
   - Can view ONLY complaints where `assignedStaffUid == actor.uid`.
   - Can post progress notes (public or `isInternal`) and transition non-terminal assigned tickets to `In Progress` or `Awaiting Verification`.
   - Cannot mark a ticket permanently `Resolved` (must pass Student Verification) and cannot modify `Resolved` tickets.
3. **Campus Administrator (`admin`)**: Verified user matching `ADMIN_BOOTSTRAP_EMAILS` (`email_verified == true`) or promoted by an existing Admin.
   - Full visibility across complaints, staff workload, and notification logs.
   - Sole authority to assign/reassign staff, provision/promote staff accounts, adjust priority, and perform administrative overrides on `Resolved` tickets.

## Threat Mitigations
- Self-escalation to `staff` or `admin` on `/api/auth/session` or `/api/users/[uid]` is rejected.
- Unverified email tokens cannot trigger `ADMIN_BOOTSTRAP_EMAILS` elevation.
- Zod v4 schemas validate all client inputs, server API payloads, attachments (<= 3, <= 90KB, JPEG/PNG/WebP), and environment variables.
- Internal Staff/Admin notes (`isInternal = true`) are filtered out at the repository/API boundary and excluded from Student emails.
- CSV export neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).
