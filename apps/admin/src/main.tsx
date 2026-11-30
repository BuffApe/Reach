// reach's admin console: BuffCore's shell plus reach's own sections and screens.
import { createAdmin, isPrototypePage, withConsoleSettings } from '@buffcore/admin-shell';
import './fonts.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { consoleOptions } from './options.ts';

// The server's addresses and environment, read when the console starts (`/console.json`), so one
// build runs anywhere; in development, these. The rest of the options are in options.ts.
const options = await withConsoleSettings(
  consoleOptions({
    apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4700',
    appUrl: import.meta.env.VITE_APP_URL ?? 'http://localhost:4702',
    environment: import.meta.env.DEV ? 'development' : 'production',
  }),
);

const root = createRoot(document.getElementById('root') as HTMLElement);

// Development only (and a version's static export, `ape prototype export`): the prototype viewer
// and the admin's scenes. Production builds drop this branch (`import.meta.env.DEV` is false
// there), and with it the viewer and the sample data.
if (import.meta.env.DEV && isPrototypePage(location.pathname)) {
  void import('./prototype/index.tsx').then(({ prototype }) => {
    const Prototype = prototype(options);
    root.render(
      <StrictMode>
        <Prototype />
      </StrictMode>,
    );
  });
} else {
  const Admin = createAdmin(options);
  root.render(
    <StrictMode>
      <Admin />
    </StrictMode>,
  );
}
