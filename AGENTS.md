# HanCodeAi Agent Instructions

HanCodeAi is a standalone, self-hosted web workbench with an HTTP API. Work only inside this repository.

## Safety

- Never read parent directories or copy files from another project at runtime.
- Keep deployment secrets in `.env`; keep AI keys and platform cookies only in the webpage-managed local `data/settings.json`. Never put them in source files.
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
- Installation is not complete until the user has been guided to the HanCodeAi webpage. Ask the user to sign in and personally enter AI and platform credentials under Settings.
- Never ask the user to paste an API key or Cookie into chat, a shell command, a log, or a summary. The agent must not enter or read those values.
- Explain that missing Luogu, VJudge, or AtCoder credentials disables the corresponding workflows, and missing AI connection/model settings disables the related AI workflows.
- For a remote server, recommend SSH local port forwarding to the loopback listener; do not expose the port or change host infrastructure.
