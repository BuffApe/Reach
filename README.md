<div align="center">

<img src=".github/readme/icon.png" width="88" height="88" alt="BuffApe Reach">&nbsp;&nbsp;<a href="https://github.com/buffape/buffape"><img src=".github/readme/buffape.png" width="88" height="88" alt="BuffApe"></a>

# BuffApe Reach

**Email for founders and small teams: one shared inbox, updates to the people who signed up, and an AI that sorts and drafts.**

[Website](https://buffape.com) · [Run it](#run-it) · [BuffApe](https://github.com/buffape/buffape) · [Discussions](https://github.com/buffape/reach/discussions) · [Español](README.es.md)

[![Built with BuffApe](https://img.shields.io/badge/built%20with-BuffApe-f5c542)](https://github.com/buffape/buffape) [![CI](https://github.com/buffape/reach/actions/workflows/ci.yml/badge.svg)](https://github.com/buffape/reach/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.webp">
  <img src=".github/readme/hero-light.webp" width="1280" alt="Reach's shared inbox on a computer, with the same thread open on a phone: a team's conversations by person, a private team note, and a reply that shows its checks and cost before sending.">
</picture>

Reach is a product we're building with [BuffApe](https://github.com/buffape/buffape), in the open. It's in development: everything below is built and tested, and a hosted Reach is coming. Until then, run it yourself.

## What's built

- **A shared inbox.** Everyone's addresses in one place: assign, hold, snooze, add a private note, mention a teammate, set a reminder.
- **An AI that sorts and drafts.** It says what each email is and drafts the reply. You read it and send it.
- **People and consent.** Import your list, and Reach keeps track of who agreed to hear from you and who opted out.
- **Updates.** Write one, see the checks and the cost before it goes, schedule it, undo it, and read the results.
- **Playbooks.** Welcome, waitlist, investor and trial emails that run on their own once you turn them on.
- **Your own address.** Send from your domain, and keep using Gmail or Outlook alongside it.
- **A team.** Roles and invitations, a prepaid balance through Stripe, and privacy export and delete.

The pictures here come from Reach's prototype, with sample data. Every screen above is in it: 925 scenes, checked in light and dark.

## Run it

You need Node 24.16 or newer, pnpm 9, Docker and Git.

```sh
pnpm bootstrap   # install, start Postgres, Redis and storage, migrate, seed
pnpm dev         # the API on 4700, the console on 4701, the web app on 4702
pnpm ape ui      # the studio, on 4710
```

| Who | Where | Sign in |
|---|---|---|
| The Owner | `http://127.0.0.1:4701` | `owner@example.test` / `owner-dev-password` (sets up two-step sign-in on the first visit) |
| A member | `http://127.0.0.1:4702` | `member@example.test` / `member-dev-password` |

Both people are synthetic. `pnpm ape seed desk` adds sample conversations, and the emails Reach "sends" in development are at `http://127.0.0.1:4700/dev/emails`.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/readme/home-dark.webp">
        <img src=".github/readme/home-light.webp" alt="Reach's home: the next step to take, and how many people are in.">
      </picture>
      <p><b>One next step at a time.</b> Home says what to do next, nothing more.</p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset=".github/readme/results-dark.webp">
        <img src=".github/readme/results-light.webp" alt="An update's results: delivered, opened, clicked, replied, bounced and what it cost.">
      </picture>
      <p><b>Honest results.</b> What was delivered, opened and clicked, and what it cost.</p>
    </td>
  </tr>
</table>

## Deploy your own

```sh
pnpm ape server setup deploy@203.0.113.10   # prepares a plain Ubuntu server
pnpm ape deploy deploy@203.0.113.10         # ships Reach to it
```

Then, once: create the first Owner on the server (`ssh -t <server> sudo docker compose -f /srv/reach/compose.yml run --rm ape owner add <your email>`, which asks for the password), sign in, and turn on an email service in Admin › Services. The `ape-deploy` skill in `.claude/skills/` has every step.

## Status

In development, and not yet used by real customers. The server setup and deploy are proven on a staging server. A hosted Reach is coming; [Discussions](https://github.com/buffape/reach/discussions) is the place to tell us what you need from it.

## Contributing

We're a small team with limited time to review. Small fixes are welcome. For a feature, start a [discussion](https://github.com/buffape/reach/discussions/categories/ideas) first. Sign off your commits (`git commit -s`). [CONTRIBUTING.md](CONTRIBUTING.md) has the rest, and [Discord](https://discord.gg/5fwtff8hAX) is open for questions.

## Security

Please report a vulnerability privately, never in a public issue: see [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE). © 2026 BuffApe.

## Trademarks and forks

The license covers the code, not the names. "BuffApe", "BuffApe Reach" and the ape mark are BuffApe's trademarks. Fork freely, and give your fork its own name: [TRADEMARK.md](TRADEMARK.md).
