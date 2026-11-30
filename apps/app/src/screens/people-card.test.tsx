import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PeopleCard } from './PeopleCard.tsx';
import { agreedOf } from './update-words.ts';

describe('PeopleCard (SEND-08)', () => {
  it('opens a named person, with or without a reason under the name', () => {
    const onPerson = vi.fn();
    render(
      <PeopleCard
        title="Finished"
        rows={[
          { id: 'p1', name: 'Kofi Mensah' },
          { id: 'p2', name: 'Ana Ruiz', note: 'Paid on Nov 18, 2026' },
        ]}
        onPerson={onPerson}
      />,
    );
    expect(screen.getByText('Finished')).toBeTruthy();
    expect(screen.getByText('Paid on Nov 18, 2026')).toBeTruthy();
    fireEvent.click(screen.getByText('Kofi Mensah'));
    expect(onPerson).toHaveBeenLastCalledWith('p1');
  });

  it('shows the rest in place, and a count with no names behind it only as words', () => {
    const first = render(
      <PeopleCard
        rows={[{ id: 'p1', name: 'Kofi Mensah' }]}
        more="and 1 more"
        rest={[{ id: 'p2', name: 'Ines Duarte' }]}
      />,
    );
    expect(screen.queryByText('Ines Duarte')).toBeNull();
    fireEvent.click(screen.getByText('and 1 more'));
    expect(screen.getByText('Ines Duarte')).toBeTruthy();
    expect(screen.queryByText('and 1 more')).toBeNull();
    first.unmount();
    render(<PeopleCard rows={[{ id: 'p1', name: 'Kofi Mensah' }]} more="and 11 more" />);
    fireEvent.click(screen.getByText('and 11 more'));
    expect(screen.getByText('and 11 more')).toBeTruthy();
  });
});

describe('agreedOf', () => {
  it('says the rule as how many in how many have agreed', () => {
    expect(agreedOf(0.25)).toEqual({ need: 3, per: 4 });
    // A share that is no whole "1 in n" is said in hundreds.
    expect(agreedOf(0.3)).toEqual({ need: 70, per: 100 });
  });
});
