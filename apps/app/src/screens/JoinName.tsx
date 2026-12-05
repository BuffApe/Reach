import { useT } from '@buffcore/i18n/react';
import { TextField } from '@buffcore/ui';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { WaitlistPageViewProps } from './WaitlistPageView.tsx';

/**
 * Their first name, beside their email on the waitlist page (C-136), which they may leave empty:
 * its hint says so. The same quiet box as the email's, with no label over it (the label is read
 * aloud), so the two read as one form. Her welcome greets them by it, or by its fallback. The page
 * is on the web, where the field asks the browser for their given name (`autocomplete`), as
 * `CodeWell` marks its code: BuffCore's `TextField` takes no autofill hint yet.
 */
export function JoinName({ p, preview }: { p: WaitlistPageViewProps; preview?: boolean }) {
  const t = useT();
  const ref = useRef<View>(null);
  const shown = Boolean(p.onFirstName);
  useEffect(() => {
    if (!shown) return;
    const box = ref.current as unknown as Partial<Element> | null;
    box?.querySelector?.('input')?.setAttribute('autocomplete', 'given-name');
  }, [shown]);
  if (!shown) return null;
  return (
    <View ref={ref} style={styles.field}>
      <TextField
        label={t('app.wlpage.firstName')}
        variant="quiet"
        placeholder={t('app.wlpage.firstName')}
        value={p.firstName ?? ''}
        onChange={p.onFirstName}
        onSubmit={p.onJoin}
        disabled={p.offline || preview}
      />
    </View>
  );
}

/** "You're on the list, Priya": their name when they gave one, else the plain title. */
export function placeTitle(t: (key: string, v?: Record<string, string>) => string, name?: string) {
  const first = name?.trim();
  return first ? t('app.wlpage.confirmed.named', { name: first }) : t('app.wlpage.confirmed.title');
}

const styles = StyleSheet.create((theme) => ({
  /** The email field's box, as `JoinBody` draws it. */
  field: {
    justifyContent: 'center',
    minHeight: theme.size['control-lg'],
    overflow: 'hidden',
    borderRadius: theme.radius['radius-control'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
