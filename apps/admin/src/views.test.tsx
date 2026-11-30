import { EmptyState } from '@buffcore/admin-shell';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

// The console's views render alone, props in and UI out: test each of reach's own views like
// this, with its states (the ape-admin-screen skill).
it("renders the console's components", () => {
  render(<EmptyState title="Nothing here yet" />);
  expect(screen.getByText('Nothing here yet')).toBeTruthy();
});
