# Blockers

| # | Blocker | Attempts | Effect | What is needed |
|---|---|---|---|---|
| B1 | No Supabase access token or hosting (Vercel/Netlify) token available. The credentials path in the brief is a placeholder that does not exist; `~/SalaryBucket` has no tokens or env files. | Checked the path, `~/.supabase`, environment variables, `~/SalaryBucket` (names only). | No cloud Supabase project and **no preview deployment**. Everything runs on local Supabase. | A Supabase personal access token and a Vercel token (or run `supabase login` / `vercel login`), then follow "Deploying a preview" in MORNING_REPORT.md. |
| B2 | Disk nearly full: about 1.7 GB free on `/` after pulling Supabase images, about 0.5 GB at the end of the run. I may not delete files outside the project. | n/a | Builds and screenshots are kept lean. | Free disk space (for example `docker image prune`, `npm cache clean --force`) before heavier work. |
| B3 | The `gh` token has no `workflow` scope, so GitHub refused a push containing `.github/workflows/ci.yml`. Adding the scope needs an interactive browser login. | Push rejected once; `gh auth refresh` needs a browser. | CI is not running on GitHub. The workflow is committed at `ci/github-actions-ci.yml`. | `gh auth refresh -s workflow`, then `git mv ci/github-actions-ci.yml .github/workflows/ci.yml` and push. |
