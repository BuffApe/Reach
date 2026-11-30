# Contributing to BuffApe Reach

Thank you for helping. Reach is built with BuffApe, so it follows the rules in [AGENTS.md](AGENTS.md), for people and AI agents alike.

## How we work

We're a small team with limited time to review, so:

- **Small fixes are welcome** as pull requests: a bug, a typo, a missing test, a clearer error.
- **For a feature, start a [discussion](https://github.com/buffape/reach/discussions/categories/ideas) first** and wait for an answer before writing code. Every change with screens starts in the prototype, so it's better to agree on it before the work is done.
- **Questions** go to [Discussions](https://github.com/buffape/reach/discussions) or [Discord](https://discord.gg/5fwtff8hAX), not issues.
- **Bugs** go in an [issue](https://github.com/buffape/reach/issues/new/choose), with the shortest steps that show it.
- **A problem in BuffApe** itself goes to [buffape/buffape](https://github.com/buffape/buffape).

## Sign-off

Sign off every commit (`git commit -s`). It certifies the [Developer Certificate of Origin](https://developercertificate.org/): that you wrote the change or have the right to submit it. Contributions are licensed under Apache-2.0, like the rest of Reach.

## Set up

You need Node 24.16 or newer, pnpm 9, Docker and Git. `pnpm bootstrap`, then `pnpm dev`, as the [README](README.md#run-it) says.

## Before a pull request

- `pnpm verify` passes (types, lint and file sizes, tests). New behavior comes with tests.
- A change to screens or looks comes with its prototype snapshot (`pnpm ape prototype snapshot`).
- No secrets, `.env` files or real personal data are included.

## Security

Report vulnerabilities privately, as [SECURITY.md](SECURITY.md) says.
