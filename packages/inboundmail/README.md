# inboundmail

Mail to a Reach address arrives (C-098). An open extension on BuffCore's inbound seam (R2): it answers
`onInboundMail`, reads each mail once and hands it to `channels` (`channels.take_mail`, by key) with the
addresses the provider delivered it to.

- **Reads:** the mail's sender, words, HTML and attachments (names, kinds, sizes), with the provider's spam
  and virus verdicts and the reply headers BuffCore read (`content`, `contact`).
- **Calls:** no host. It never goes outside the process; `hosts` is empty.
- **Keeps:** nothing. No table, no setting, no screen. Logs no address, subject or words.
- **Virus:** a mail the provider marks as a virus is not read and never reaches an inbox.
- **Unreadable:** a mail that is not a mail, or has no sender, is passed over (a retry would change nothing).
- **Parser:** [`postal-mime`](https://www.npmjs.com/package/postal-mime), the only place MIME is known
  (`src/parse.ts`).

How a mail gets here (the source, its proof, the 10 MB cap, the duplicate check) is BuffCore's:
Admin › Services › inbound. `receiveRawMail` in `@buffcore/modules/testing` posts a mail in tests.

Not built yet: the content of attachments stays out of BuffCore's uploads (see C-098's change file).
