// The console's rail as Reach's staff meet it (C-127): the scenes' RailScene and the frame every
// console scene is drawn in (CONSOLE-22) read the same sections. Catalog keys, never words.
/**
 * Reach's rail, read from BuffCore's published docs, since its core sections aren't exported:
 * Overview first with no title (core-sections.d.ts), then the product's own sections, ungrouped
 * (Workspaces, C-128), then BuffCore's groups Members, Product and System (CHANGELOG 0.7.3), with
 * the sections for Reach's features (`ai`, `push`; CHANGELOG 0.6.0) and their labels
 * (`admin.rail.*`). Which group each section sits in and the icons are our reading; the console
 * draws the real rail (`createAdmin`), and a request asks BuffCore for a scene that draws it.
 */
export const rail = [
  { key: 'overview', items: [{ id: 'overview', label: 'admin.rail.overview', icon: 'layers' }] },
  {
    key: 'workspaces',
    items: [
      { id: 'workspaces', label: 'admin.reach.workspaces.title', icon: 'users' },
      // Top-ups across workspaces, and refunds (C-129).
      { id: 'money', label: 'admin.reach.money.title', icon: 'credit-card' },
      // Each workspace's sending, worst first, and its pause (C-130).
      { id: 'sending', label: 'admin.reach.sending.title', icon: 'send' },
    ],
  },
  {
    key: 'people',
    title: 'admin.rail.people',
    group: 'admin.rail.group.members',
    items: [{ id: 'accounts', label: 'admin.rail.accounts', icon: 'user' }],
  },
  {
    key: 'inbox',
    title: 'admin.rail.inbox',
    group: 'admin.rail.group.product',
    items: [
      { id: 'safety', label: 'admin.rail.safety', icon: 'shield-check' },
      { id: 'support', label: 'admin.rail.support', icon: 'message-square' },
      { id: 'alerts', label: 'admin.rail.alerts', icon: 'bell' },
      { id: 'reviews', label: 'admin.rail.reviews', icon: 'list-checks' },
    ],
  },
  {
    key: 'content',
    title: 'admin.rail.content',
    group: 'admin.rail.group.product',
    items: [{ id: 'translations', label: 'admin.rail.contentTranslations', icon: 'globe' }],
  },
  {
    key: 'ai',
    title: 'admin.rail.ai',
    group: 'admin.rail.group.product',
    items: [{ id: 'ai-calls', label: 'admin.rail.aiCalls', icon: 'sparkles' }],
  },
  {
    key: 'operations',
    title: 'admin.rail.operations',
    group: 'admin.rail.group.system',
    items: [
      { id: 'status', label: 'admin.rail.status', icon: 'monitor' },
      { id: 'errors', label: 'admin.rail.errors', icon: 'triangle-alert' },
    ],
  },
  {
    key: 'admin',
    title: 'admin.rail.admin',
    group: 'admin.rail.group.system',
    items: [
      { id: 'operators', label: 'admin.rail.operators', icon: 'key-round' },
      { id: 'invites', label: 'admin.rail.invites', icon: 'user-plus' },
      { id: 'audit', label: 'admin.rail.audit', icon: 'file-text' },
      { id: 'environment', label: 'admin.rail.environment', icon: 'settings' },
    ],
  },
];
