import { BUFFCORE_VERSION, defineExtension } from '@buffcore/server';

/** What a test's product grants the stand-in: nothing. */
export const STAND_IN_GRANT = { package: 'channels-extension', reads: [], hosts: [] };

/**
 * A stand-in for `channels` in a test that composes Reach without it: it declares only the event
 * Reach listens to (C-041), so Reach starts, and has no routes, so everything Reach asks of
 * `channels` still answers "missing".
 */
export const channelsEvent = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the channels package: it declares the status event and does nothing else.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  events: {
    'channels.message_status': {
      subject: 'message',
      props: {
        account: 'id',
        channel: ['email', 'phone', 'push', 'in_app'],
        direction: ['out', 'in'],
        status: ['queued', 'sent', 'delivered', 'bounced', 'complained', 'received'],
      },
    },
  },
});
