# BS CMS — Agent & Deployment Guide

## 1. Repository & Commands
- **Monorepo**: `@bs/page-builder`, `@bs/ui`, `@bs/client`, `@bs/renderer`, `admin`, `starter`, `core` (PHP).
- **Typecheck**: `npm run typecheck`
- **Lint**: `npm run lint`
- **Tests**: `npm run test` (or per-workspace: `npm run test -w @bs/page-builder`, `-w @bs/ui`, `-w admin`, `-w starter`)
- **Accessibility**: `npm run test:axe`
- **Build**: `npm run build` (builds `@bs/ui` and `admin`)

## 2. Modern Web Guidance
- The `modern-web-guidance` plugin is installed for HTML/CSS/client-JS best practices.
- Before editing frontend widgets, Astro pages, or Admin UI components, search relevant guides via `npx modern-web-guidance@latest search "<query>"` and run `npx modern-web-guidance@latest legacy-scan <path> --json` for audits.

## 3. GitHub & Production Deployment
- **Repository**: `https://github.com/Brandsewa/bs-cms.git` (default branch: `main`)
- **CMS Deploy**: Manual workflow `.github/workflows/deploy-core.yml` (`gh workflow run deploy-core.yml -f mode=dry-run`, then `mode=deploy`); see `docs/deploy-pipeline.md`. The live site is PHP-rendered, so published pages need no deploy.
- **Hostinger SSH Target**:
  - Host: `145.79.58.57`
  - Port: `65002`
  - User: `u497383174`
  - Web root: `domains/bskickstarter.com/public_html`
  - Admin build path: `domains/bskickstarter.com/public_html/core/public/admin` (`public_html/admin` symlinks here)
- **Website Admin**:
  - URL: `https://bskickstarter.com/admin/login`
  - Email: `admin@bskickstarter.com`
- **Secrets Policy**: Never commit passwords, SSH keys, or API tokens to `AGENTS.md` or any tracked file. Store local-only credentials in `.env.deploy.local` (gitignored via `.env.*`) and CI credentials in GitHub Actions Secrets.
