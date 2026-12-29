# Setup Supabase Auth and database

1. Create a Supabase project and configure email/password authentication.
2. Run every SQL migration in `supabase/migrations/` in ascending order (`0001` through `0004`).
3. Add the environment variables from `.env.example` to the server environment. Generate independent secrets:
   - `BYOK_ENCRYPTION_KEY_BASE64`: `openssl rand -base64 32`
   - `APPROVAL_RECEIPT_SECRET_BASE64`: `openssl rand -base64 32`
4. Set `NEXT_PUBLIC_SITE_URL` to the deployed origin. In Supabase Authentication → URL Configuration, set the Site URL and add `https://DOMAIN/auth/callback` as a redirect URL.
5. Keep `SUPABASE_SERVICE_ROLE_KEY`, both secret values, and GitHub OAuth credentials server-side. Never prefix them with `NEXT_PUBLIC_`.
6. Deploy and verify sign-in, sign-out, and the authenticated settings page before connecting GitHub.

Losing the BYOK encryption key makes existing encrypted credentials unreadable. Back up the key securely and separately from the database. Rotating `APPROVAL_RECEIPT_SECRET_BASE64` invalidates any approval receipts that have not yet been consumed.
