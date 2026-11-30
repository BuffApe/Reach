import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { FirstEmailView } from './FirstEmailView.tsx';
import { GetStartedView, type GetStartedViewProps } from './GetStartedView.tsx';
import { ImportSourceView } from './ImportSourceView.tsx';
import { SizeProvider } from './size.tsx';
import { UnderstoodView } from './UnderstoodView.tsx';

/** Render a view with the app's real words, at a phone's size. */
function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};

const start: GetStartedViewProps = {
  step: 'code',
  email: 'maya@lumennotes.example',
  code: '',
  onProvider: noop,
  onChooseEmail: noop,
  onEmail: noop,
  onSendCode: noop,
  onCode: noop,
  onConfirm: noop,
  onResend: noop,
  onBack: noop,
};

describe('Get started', () => {
  it('says what Reach does and what it costs, in two lines', () => {
    show(<GetStartedView {...start} step="choose" />);
    expect(
      screen.getByText("Your team's email and the people you write to, in one place."),
    ).toBeTruthy();
    expect(screen.getByText('Free to use. You pay only for what you send.')).toBeTruthy();
  });

  it('offers three ways in as rows in ink, each going its way', () => {
    const onProvider = vi.fn();
    const onChooseEmail = vi.fn();
    show(
      <GetStartedView
        {...start}
        step="choose"
        onProvider={onProvider}
        onChooseEmail={onChooseEmail}
      />,
    );
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Apple' }));
    expect(onProvider.mock.calls).toEqual([['google'], ['apple']]);
    fireEvent.click(screen.getByRole('button', { name: /^Use your email/ }));
    expect(onChooseEmail).toHaveBeenCalledOnce();
  });

  it('says it in Spanish too', () => {
    show(<GetStartedView {...start} step="choose" />, 'es');
    expect(screen.getByText('Usarlo es gratis. Solo pagas lo que envías.')).toBeTruthy();
  });

  it('goes on by itself at the sixth digit, and not before', () => {
    const onConfirm = vi.fn();
    const onCode = vi.fn();
    show(<GetStartedView {...start} onCode={onCode} onConfirm={onConfirm} />);
    const field = screen.getByLabelText('Six-digit code');
    fireEvent.change(field, { target: { value: '12345' } });
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '123456' } });
    expect(onCode).toHaveBeenLastCalledWith('123456');
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('What we understood', () => {
  it('lets her change the name and how she sounds, as well as the line', () => {
    const onName = vi.fn();
    const onTone = vi.fn();
    show(
      <UnderstoodView
        name="Lumen Notes"
        line="Notes that sort themselves."
        tone="Warm and plain"
        questions={[]}
        source="website"
        readCost="$0.02"
        onName={onName}
        onLine={noop}
        onTone={onTone}
        onConfirm={noop}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Lumen Notes'), { target: { value: 'Lumen' } });
    fireEvent.change(screen.getByDisplayValue('Warm and plain'), { target: { value: 'Brisk' } });
    expect(onName).toHaveBeenCalledWith('Lumen');
    expect(onTone).toHaveBeenCalledWith('Brisk');
  });
});

describe('The welcome card', () => {
  it('shows its subject, and says Free once', () => {
    show(
      <FirstEmailView
        subject="Welcome to Lumen Notes"
        draft="Hi, and welcome."
        to="maya@lumennotes.example"
        cost="Free"
        status="draft"
        onSend={noop}
        onChange={noop}
        onDone={noop}
      />,
    );
    expect(screen.getByText('Welcome to Lumen Notes')).toBeTruthy();
    expect(screen.getAllByText('Free')).toHaveLength(1);
    expect(screen.getByText('Nothing is sent until you tap Send it to yourself.')).toBeTruthy();
  });
});

describe('Bringing people in', () => {
  it('never says test mode on the Stripe choice', () => {
    show(<ImportSourceView onClose={noop} onSource={noop} />);
    expect(screen.getByText('Your customers.')).toBeTruthy();
    expect(screen.queryByText(/test mode/i)).toBeNull();
  });
});
