/**
 * The console's guards on money and sending (PC-10): one reason field for every write the audit keeps (CONSOLE-03),
 * the refund's correction in place of a dead button (CONSOLE-02), and the pause over the rule's (CONSOLE-05).
 */
export default {
  'admin.reach.why': 'Why',
  'admin.reach.whyHelp': 'Only Reach’s staff read it; the audit keeps it.',
  'admin.reach.whyFirst': 'Say why first.',
  'admin.reach.money.refund.useMost': 'Use {amount}',
  'admin.reach.sending.pause.rule.title': 'Make {workspace}’s pause Reach’s?',
} satisfies Record<string, string>;
