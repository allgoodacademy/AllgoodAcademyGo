# Contributing to AllgoodAcademyGo

Notes for anyone (person or Claude Code) opening a pull request here. Repo-specific build steps live in `README.md` and `CLAUDE.md`.

## Definition of done

**Help and the Playbook (AA-33, 2026-11-29).** If a change alters what a teacher or student sees, update its Help article and Playbook entry in the same PR, or write "No help changes needed" and why in the PR description.

Help follows the ladder:

1. **Fix the UI** if a label or button change would remove the question.
2. Otherwise, a **text article** in the Help Center (`public/help/help-data.js`).
3. If text isn't enough, a guided **Show me** tour.

Never a video for a UI how-to.

- Help Center articles: `public/help/help-data.js`, checked by `node scripts/check-help.js`.
- Playbook entries: `docs/playbook/` (format in `docs/playbook/README.md`), checked by `node scripts/check-playbook.js`. They're published to Insider when the change reaches main.
- Both checks fail when a **bold** button label in an article or entry no longer exists on screen, so renaming a button means updating the help in the same PR.

PR description checklist line:

- [ ] Help and Playbook updated for anything a teacher or student sees, or "No help changes needed" and why.
