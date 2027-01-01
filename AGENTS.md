---
description: Workspace workflow rules for lostarkweb (pull before starting, auto-commit and push after verified edits)
---

# Lost Ark Web — Workspace Rules

## Git Workflow (Overrides Global Commit/Push Confirmation)
- Before starting any code edit, review, or feature task in this repository (`lostarkweb`), always sync the latest remote changes first (`git pull --ff-only origin main`). If the working tree has local changes or cannot fast-forward, stop and report instead of discarding or force-rewriting anything.
- After completing and verifying code edits in this repository (`lostarkweb`), automatically commit and push the changes to the current remote branch (`origin/main`) without asking for per-change confirmation.
- Stage **only** files modified or created for the current task (never run blind `git add -A` or sweep unrelated untracked folders such as `logo-previews/`).
- Write concise **English** conventional commit messages matching repository history (`feat:`, `fix:`, `ui:`, `refactor:`, `chore:`).
- Run relevant verification checks before committing (on Windows PowerShell, use `npm.cmd test` / `npm.cmd run typecheck` if `npm.ps1` is blocked).

## Safety Guardrails (Still Strictly Enforced)
- Never run destructive Git commands (`git push --force`, `git reset --hard`, or rewriting pushed history) without explicit user confirmation.
- Never stage or commit secrets or local env files (`.env*`, `.dev.vars`).
- If verification fails or `git push` is rejected (e.g., non-fast-forward or auth error), stop and report the error instead of forcing or bypassing.
