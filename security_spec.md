# Security Specification for EduTrain Pro

## Data Invariants
1. A Course must have a valid `startDate` before `endDate`.
2. An Enrollment cannot exist without a valid `userId` and `courseId`.
3. A User can only update their own profile (except for role/permissions).
4. Only Admins can create/edit Competency Benchmarks.
5. Enrollment scores (L1-L4) can only be updated by Instructors or Admins.

## The "Dirty Dozen" Payloads (Deny cases)
1. **Identity Spoofing**: User A attempts to update User B's competency scores.
2. **Privilege Escalation**: Employee attempts to change their own role to 'ADMIN'.
3. **Ghost Field Mutation**: Instructor updates a course and adds a `isSystemAdmin: true` field.
4. **Invalid Type**: Enrollment score set to a string "A+" instead of a number.
5. **Orphaned Write**: Creating an enrollment for a non-existent course.
6. **Timeline Breach**: Creating a course where `endDate` is before `startDate` (if validated).
7. **Resource Exhaustion**: Sending a 1MB string as a category name.
8. **Unauthorized List**: Anonymous user attempts to list all users.
9. **Status Jumping**: Employee self-approves an enrollment status to 'COMPLETED'.
10. **Admin Bypass**: Attempting to delete the 'admins' collection markers (if used).
11. **ID Poisoning**: Creating a course with a 10KB junk string as the document ID.
12. **PII Leak**: Non-admin listing sensitive email/phone data of all users.

## Test Runner (Conceptual logic)
- `test('non-admin cannot change role', ...)`
- `test('employee cannot update others data', ...)`
- `test('instructor cannot change course price/sensitive fields', ...)`
