# HanCodeAi Agent Instructions

HanCodeAi is a standalone, self-hosted HTTP API. Work only inside this repository.

## Safety

- Never read parent directories or copy files from another project at runtime.
- Keep passwords, cookies, API keys, and session secrets only in `.env` or the runtime environment.
- Never print secret values in logs, tests, screenshots, summaries, or commits.
- Keep the default host binding on `127.0.0.1`; do not open firewall ports.
- Do not modify Nginx, Caddy, DNS, certificates, system services, or unrelated containers without explicit user approval.
- Do not add telemetry, remote activation, author-hosted dependencies, proxy bridges, or callbacks.

## Development

- Use Node.js 22+ and Python 3.12+.
- Write a failing test before changing behavior.
- Run `npm run verify` before reporting completion.
- Public examples must use invented usernames, IDs, hosts, and empty credential placeholders.

## Installation

- Prefer Docker Compose.
- Default to `127.0.0.1:3927` unless the user selects another local port.
- Never overwrite an existing `.env` or data directory.
- After installation, run `scripts/check.sh` and report only non-sensitive status.
