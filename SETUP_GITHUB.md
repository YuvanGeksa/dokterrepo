# Setup GitHub connection

1. Run `supabase/migrations/0003_github_connections.sql` and `0004_change_proposals.sql` after the provider-credential/rate-limit migrations.
2. Create a GitHub App and enable the user authorization (OAuth) flow. Set callback URL to `https://DOMAIN/api/github/callback` and turn off webhooks unless you separately configure one.
3. Keep the GitHub App **Metadata: Read-only** permission and grant **Contents: Read and write** plus **Pull requests: Read and write** for the write workflow. Review permissions before installing the App.
4. Install the GitHub App only on the repositories you intend to use. The application lists repositories visible through the authenticated user's GitHub App installations.
5. Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `GITHUB_APP_SLUG` in the server environment, then redeploy.
6. In Dokter Repo, open Repositories → Connect GitHub. Confirm that only the App-authorized repositories appear.

The current connection flow uses a GitHub App user authorization token; it is not a GitHub App installation-token exchange. Before repository reads, proposals, commits, or PRs, the server verifies that the selected repository appears in the installations and installation-repository listings accessible to that token. The application encrypts the token in the server database. Disconnecting removes that user's stored connection.

Write flow: the server persists the reviewed diff, issues a short-lived receipt bound to the authenticated user, repository, source branch, base SHA, and canonical diff hash, and atomically consumes the approval before creating a separate `dokter-repo/*` branch. The original branch is never updated. A failed GitHub write after consumption requires a fresh agent run; approvals are never replayed.
