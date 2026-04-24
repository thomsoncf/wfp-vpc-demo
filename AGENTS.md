# WFP-VPC Demo Agents Guide

## Purpose

This repo demonstrates a multi-tenant platform control plane built with Workers for Platforms and Workers VPC.

## Conventions

- Use TypeScript for `app/` and `worker/`.
- Keep worker API routes in `worker/routes/index.ts` unless they clearly need extraction.
- Prefer the smallest correct change.
- Do not hardcode real account IDs, tunnel tokens, or service IDs in committed source.
- The admin UI is intentionally Cloudflare-flavored: Kumo + Tailwind + Hono backend.

## Key paths

- `worker/` — admin API, Access auth, Cloudflare API wrappers
- `app/` — admin UI
- `dispatcher/` — dynamic dispatch Worker
- `migrations/` — D1 schema
- `terraform/` — Cloudflare-side infrastructure scaffolding
