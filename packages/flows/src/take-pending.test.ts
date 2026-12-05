import { describe, expect, it } from 'vitest';
import flows from './server.ts';
import { TAKE_EVERY, TAKE_JOB, takePendingJob } from './take-pending.ts';

// BuffCore's `JobDef.every` is "a cron pattern, in UTC" (module.d.ts), written with five fields in its
// documentation (EXTENSIONS.md: `every: '0 12 * * 1'`): minute, hour, day of month, month, day of week.
// A sixth field for seconds (C-135's first `*/5 * * * * *`) was never run by the worker.
const FIELD = /^(\*|\d+(-\d+)?)(\/\d+)?(,(\*|\d+(-\d+)?)(\/\d+)?)*$/;
const RANGES: [number, number][] = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 7],
];

/** Whether a pattern is the documented five-field cron, each number in its field's range. */
function isFiveFieldCron(pattern: string): boolean {
  const fields = pattern.trim().split(/\s+/);
  if (fields.length !== 5) return false;
  return fields.every((field, i) => {
    if (!FIELD.test(field)) return false;
    const [low, high] = RANGES[i] as [number, number];
    return (field.match(/\d+/g) ?? []).every((n, j, all) => {
      // A step (`*/5`) is a count, not a value in the field.
      const isStep = field.includes(`/${n}`) && j === all.length - 1;
      return isStep ? Number(n) > 0 : Number(n) >= low && Number(n) <= high;
    });
  });
}

describe('the worker runs the take on its schedule (C-135, fixed in C-138)', () => {
  it('knows the documented form from what the worker never ran', () => {
    expect(isFiveFieldCron('0 12 * * 1')).toBe(true);
    expect(isFiveFieldCron('0 3 * * *')).toBe(true);
    expect(isFiveFieldCron('*/15 9-17 * * 1-5')).toBe(true);
    expect(isFiveFieldCron('*/5 * * * * *')).toBe(false);
    expect(isFiveFieldCron('every 5 seconds')).toBe(false);
    expect(isFiveFieldCron('60 * * * *')).toBe(false);
  });

  it('takes what waits every minute, the shortest the worker keeps', () => {
    expect(takePendingJob.name).toBe(TAKE_JOB);
    expect(takePendingJob.every).toBe(TAKE_EVERY);
    expect(TAKE_EVERY).toBe('* * * * *');
  });

  it('schedules every flows job on a pattern the worker runs', () => {
    const scheduled = (flows.jobs ?? []).filter((job) => job.every !== undefined);
    expect(scheduled.map((job) => job.name)).toContain(TAKE_JOB);
    for (const job of scheduled) expect(isFiveFieldCron(job.every ?? ''), job.name).toBe(true);
  });
});
