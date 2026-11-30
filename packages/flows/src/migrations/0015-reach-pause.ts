import { defineMigration } from '@buffcore/db';

/**
 * Reach's own pause (C-130), held apart from the bounce rule's (C-016): who holds the pause (`rule` or `reach`, and
 * so who can lift it), the Reach operator who paused it, and their words, which are for Reach's staff only. The
 * rule's own columns are not touched, so a pause by Reach over the rule's leaves what the rule said as it was.
 */
export default defineMigration({
  name: '0015-reach-pause',
  up: `alter table "flows_send_pause" add column "held_by" text not null default 'rule';
alter table "flows_send_pause" add column "operator_id" uuid null;
alter table "flows_send_pause" add column "staff_reason" text null;
alter table "flows_send_pause" add constraint "flows_send_pause_held_by_check" check ("held_by" in ('rule', 'reach'));`,
  // Going back drops the three columns: a pause Reach held becomes the rule's pause, which its own members can lift.
  down: `alter table "flows_send_pause" drop constraint "flows_send_pause_held_by_check";
alter table "flows_send_pause" drop column "staff_reason";
alter table "flows_send_pause" drop column "operator_id";
alter table "flows_send_pause" drop column "held_by";`,
});
