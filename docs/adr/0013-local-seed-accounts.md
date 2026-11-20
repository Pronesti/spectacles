# 0013. Local seed accounts

- Status: Accepted
- Date: 2026-11-20 (recorded from code comments)

## Decision

- `TestUsersSeeder` creates artificial accounts for local development and testing, plus one personal account configured by `SEED_PERSONAL_USER_EMAIL` and `SEED_PERSONAL_USER_NAME` (`config/app.php`, `personal_user`). An empty email skips the personal account, and an empty value falls back to the default.
- Existing accounts are left untouched, so rerunning the seeder preserves local edits.
- Scramble's development tools follow `APP_DEBUG` unless `SCRAMBLE_DEV_TOOLS` is set explicitly.

## Recorded from

`database/seeders/TestUsersSeeder.php`, `config/app.php`, `config/scramble.php` at `ea27e0f`.
