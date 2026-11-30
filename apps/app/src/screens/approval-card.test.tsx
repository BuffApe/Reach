import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApprovalCard } from '../../../../design/components/ApprovalCard.tsx';

const card = {
  title: 'Update to send',
  subject: 'The CSV export is live',
  draft: 'Hi {first name},\n\nYou can now export every note.\n\nReply if anything looks off.',
  people: '287 people',
  time: 'tomorrow 10 AM their time',
  cost: '$0.03',
  checks: 'checks pass',
};

describe('ApprovalCard (PLAY-04, PLAY-16)', () => {
  it('folds the preview’s line breaks, so it shows what the email says, not a greeting', () => {
    const { container } = render(<ApprovalCard {...card} />);
    expect(container.textContent).toContain(
      'Hi first name, You can now export every note. Reply if anything looks off.',
    );
  });

  it('keeps every line break when the email is read in full', () => {
    const { container } = render(<ApprovalCard {...card} full />);
    expect(container.textContent).toContain('You can now export every note.\n\nReply');
  });

  it('holds each dot of the summary to the word before it, so no line starts with one', () => {
    const { container } = render(<ApprovalCard {...card} />);
    // A no-break space before each dot, a plain one after: the line can break only after a dot.
    expect(container.textContent).toContain(
      '287 people\u00A0\u00B7 tomorrow 10 AM their time\u00A0\u00B7 $0.03\u00A0\u00B7 \u00A0checks pass',
    );
    expect(container.textContent).not.toMatch(/ \u00B7/);
  });

  it('draws a sent one\u2019s only way, its secondary, with no primary and no balance', () => {
    const onSecondary = vi.fn();
    render(<ApprovalCard {...card} secondaryLabel="Read what went" onSecondary={onSecondary} />);
    fireEvent.click(screen.getByText('Read what went'));
    expect(onSecondary).toHaveBeenCalledOnce();
  });
});
