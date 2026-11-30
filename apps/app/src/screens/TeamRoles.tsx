import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';

/** The roles, in plain words. */
export type TeamRole = 'owner' | 'teammate' | 'watcher';

/** The role she can give: Teammate or Watcher, each with one sentence of what they may do. */
export function RoleChoice(p: {
  role: TeamRole;
  onRole: (role: TeamRole) => void;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <>
      <Text variant="title">{t('app.team.roleQuestion')}</Text>
      <Card>
        <ChoiceRows
          label={t('app.team.roleQuestion')}
          options={(['teammate', 'watcher'] as const).map((id) => ({
            id,
            label: t(`app.team.role.${id}`),
            sub: t(`app.team.pick.${id}`),
          }))}
          selected={p.role}
          onSelect={(id) => (p.disabled ? undefined : p.onRole(id as TeamRole))}
        />
      </Card>
    </>
  );
}
