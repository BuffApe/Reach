import { configureThemes } from '@buffcore/app-shell/themes';
import { theme } from '../../../design/theme.ts';
import { phoneTheme } from './fonts.ts';

/** reach's look: its theme in `design/theme.ts`, with its weights in whole hundreds on a phone. */
configureThemes(phoneTheme(theme));
