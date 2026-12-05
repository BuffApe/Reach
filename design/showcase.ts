// The design system's showcase: one scene per component, every state side by side, composed into
// the prototype (`prototype/scenes.ts`). It starts with BuffCore's own components in reach's
// theme: the app's (`@buffcore/ui`, views from `@buffcore/app-shell/showcase`) and the admin's
// (from `@buffcore/admin-shell/showcase`). Each component of reach's own, in
// `design/components/`, gets a scene here too, whose view is `<Component>Showcase` (exported from
// its surface's `src/prototype/views.ts`); `ape design check` holds every component to one.
import type { SceneInput } from '@buffcore/config';
import type * as admin from '../apps/admin/src/prototype/views.ts';
import type * as app from '../apps/app/src/prototype/views.ts';
import { DESK } from './components/DeskData.showcase.ts';

type Views = { app: typeof app; admin: typeof admin };

/** BuffCore's app components, each shown by its `<Name>Showcase` view. */
const appComponents = [
  'Banner',
  'BigChoice',
  'Button',
  'Chip',
  'DeviceCode',
  'Frame',
  'Icon',
  'NotificationList',
  'OptionList',
  'PinPad',
  'ProfileGate',
  'ProfilePicker',
  'SettingRow',
  'Sheet',
  'StepPath',
  'Switch',
  'Text',
  'TextField',
  'TimeSelect',
] as const;

/** BuffCore's admin components, each shown by its `<Name>Showcase` view. */
const adminComponents = [
  'ActionBar',
  'AdminFrame',
  'AuditLine',
  'Badge',
  'Banner',
  'Button',
  'Chip',
  'Choice',
  'ConfirmDialog',
  'CopyButton',
  'DataList',
  'DayBars',
  'EnvBadge',
  'Icon',
  'IconButton',
  'JsonView',
  'KV',
  'Markdown',
  'Meter',
  'Metrics',
  'Page',
  'Panel',
  'Rail',
  'Select',
  'SettingRow',
  'Sheet',
  'SparkBars',
  'Switch',
  'Tabs',
  'TextArea',
  'TextField',
  'States',
] as const;

const kebab = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

/** Reach's components drawn at a computer's width: the desk needs its four columns. */
const onDesktop: readonly string[] = ['ListDetail'];

/** The desk's sample content, as the scenes' data: shown as written, and cut off by design. */
const withDesk: readonly string[] = ['ConversationRow', 'ListDetail', 'ProfileHeader', 'SideRail'];

/** One component's scene: `design-ui-<name>` (app) or `design-admin-<name>`, with no props. */
const scene = (surface: 'app' | 'admin', name: string) =>
  ({
    key: `design-${surface === 'app' ? 'ui' : 'admin'}-${kebab(name)}`,
    title: `Design › ${surface === 'app' ? 'App' : 'Admin'} › ${name}`,
    surface,
    ...(surface === 'app' ? { frame: onDesktop.includes(name) ? 'desktop' : 'tablet' } : {}),
    view: `${name}Showcase`,
    props: withDesk.includes(name) ? { sample: DESK } : {},
  }) as SceneInput<Views>;

/** Reach's own app components (design/components), each shown by its `<Name>Showcase` view. */
const reachComponents = [
  'ApprovalCard',
  'BalanceChip',
  'Card',
  'ChoiceNav',
  'ChoiceRows',
  'Composer',
  'ConsentChip',
  'ConsentGrid',
  'ConversationRow',
  'Dial',
  'DraftCard',
  'EmptyState',
  'Face',
  'FactRows',
  'FilterBar',
  'Figure',
  'GateRow',
  'KeyboardSafe',
  'ListDetail',
  'MailBody',
  'MenuRows',
  'MessageBubble',
  'OwnerLine',
  'PlaybookTile',
  'ProfileHeader',
  'Recipe',
  'Results',
  'SearchField',
  'SelectableList',
  'SideRail',
  'StateLine',
  'StatusChip',
  'TabBar',
  'TemplatePicker',
  'Timeline',
  'Toast',
  'WorkspaceRow',
  'WritingField',
] as const;

export const showcase: SceneInput<Views>[] = [
  ...appComponents.map((name) => scene('app', name)),
  ...reachComponents.map((name) => scene('app', name)),
  ...adminComponents.map((name) => scene('admin', name)),
];
