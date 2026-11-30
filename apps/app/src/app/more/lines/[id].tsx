import { useMe, useShell } from '@buffcore/app-shell';
import { listRights } from '@buffcore/contracts/identity';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  getLine,
  listDomains,
  listLines,
  listMessages,
  updateLine,
} from 'channels-extension/contract';
import { landsInReach } from 'channels-extension/domain-view';
import { grantSendAs, listSendAs, takeBackSendAs } from 'channels-extension/send-as-contract';
import { router, useLocalSearchParams } from 'expo-router';
import { getSite } from 'reach-extension/contract';
import {
  domainForLine,
  lineStatus,
  PURPOSES,
  purposeOf,
  storedPurpose,
} from 'reach-extension/lines-page';
import { useState } from 'react';
import { LineView } from '../../../screens/LineView.tsx';
import { hoursWords, messageTime } from '../../../screens/lines-words.ts';
import { openDomain } from '../../../screens/open-domain.ts';
import { firstOf, ownerOf, sendAsProps } from '../../../screens/send-as-data.ts';
import { membersOf, viewerRole } from '../../../screens/team-data.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';
import { useOnline } from '../../../screens/use-workspaces.ts';

/** The end chosen before she picks: 6 PM tomorrow, so a yes ends by itself unless she says otherwise. */
const DEFAULT_UNTIL = 'tomorrow';

/** How many of its latest messages a line's page shows. */
const RECENT = 10;

/**
 * One line (C-060): its address, whether it works yet, what it is for (she names it here), its
 * hours, what it can do, who has it and its recent messages. A line that keeps login codes private
 * says so, to its owner.
 */
export default function Line() {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const me = useMe();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const line = useRoute(api, getLine, { params: { id } });
  const domains = useRoute(api, listDomains, { query: { limit: 100 } });
  const messages = useRoute(api, listMessages, { query: { lineId: id, limit: RECENT } });
  const update = useAction(api, updateLine, [getLine.path, listLines.path]);
  const { accountId, role } = useWorkspace();
  const rights = useRoute(api, listRights, { params: { accountId } });
  const viewer = viewerRole(rights.data, me.user.id, role);
  const reads = viewer === 'watcher';
  const offline = !useOnline();
  const site = useRoute(api, getSite, {});

  const found = line.data?.line;
  // Who may send as someone is read for their own address only.
  const personal = Boolean(found?.personal);
  const sendAs = useRoute(api, listSendAs, { params: { id } }, { enabled: personal && !reads });
  const grant = useAction(api, grantSendAs, [listSendAs.path]);
  const takeBack = useAction(api, takeBackSendAs, [listSendAs.path]);
  const [picked, setPicked] = useState<string>(DEFAULT_UNTIL);
  const people = membersOf(rights.data, me.user, t('app.team.someone'));

  const domain = found ? domainForLine(found, domains.data?.items ?? []) : undefined;
  const status = lineStatus(domain);
  const held = status === 'held' ? domain : undefined;
  const lineOwner = found
    ? ownerOf(found, people, me.user.id, site.data?.profile?.businessName || undefined)
    : undefined;
  const codeOwner = people.find((p) => p.id === found?.ownerId);
  const acting = update.isError || grant.isError || takeBack.isError;
  const failed =
    line.isError ||
    domains.isError ||
    messages.isError ||
    rights.isError ||
    (personal && !reads && sendAs.isError) ||
    acting;
  const onRetry = () => {
    if (update.isError) update.reset();
    else if (grant.isError) grant.reset();
    else if (takeBack.isError) takeBack.reset();
    else {
      void line.refetch();
      void domains.refetch();
      void messages.refetch();
      void rights.refetch();
      if (personal && !reads) void sendAs.refetch();
    }
  };
  const business = site.data?.profile?.businessName || me.user.name;

  return (
    <LineView
      address={found?.address ?? ''}
      status={status}
      owner={lineOwner}
      readOnly={reads || Boolean(found && found.ownerId !== me.user.id)}
      held={
        held
          ? {
              domain: held.name,
              mailStillArrives: landsInReach(held),
              onFix: reads ? undefined : () => openDomain(held.id),
            }
          : undefined
      }
      sendAs={
        found?.personal && !reads
          ? sendAsProps({
              t,
              locale,
              now: new Date(),
              line: found,
              people,
              meId: me.user.id,
              grants: sendAs.data?.grants ?? [],
              uses: sendAs.data?.uses ?? [],
              picked,
              canInvite: viewer === 'owner',
              onUntil: setPicked,
              onGrant: (memberId, until) => {
                if (grant.isPending) return;
                grant.mutate({
                  params: { id },
                  body: { memberId, until: until ? until.toISOString() : null },
                });
              },
              onTakeBack: (grantId) => {
                if (takeBack.isPending) return;
                // After Take back no end is chosen: she picks one before the next yes.
                setPicked('');
                takeBack.mutate({ params: { id, grantId }, body: {} });
              },
              onInvite: () => router.push('/more/team/invite'),
            })
          : undefined
      }
      sign={
        found && !found.personal && !reads
          ? {
              writer: t('app.sendas.sign.writer', { name: firstOf(me.user.name), business }),
              own: business,
              address: found.address,
              selected: found.signAs,
              onSelect: (signAs) => {
                if (!update.isPending) update.mutate({ params: { id }, body: { signAs } });
              },
            }
          : undefined
      }
      purpose={purposeOf(found?.purpose ?? '')}
      purposes={PURPOSES.map((purpose) => ({
        id: purpose,
        label:
          purpose === 'own' && lineOwner?.kind === 'mate'
            ? t('app.line.purpose.theirs', { name: lineOwner.first })
            : t(`app.line.purpose.${purpose}`),
      }))}
      hours={hoursWords(t, locale, found?.hours ?? null)}
      can={t('app.line.can.email')}
      loginCodes={Boolean(found?.privateCodes)}
      codesBy={
        found?.ownerId === me.user.id
          ? undefined
          : codeOwner
            ? firstOf(codeOwner.name)
            : t('app.team.someone')
      }
      messages={(messages.data?.items ?? []).map((m) => ({
        id: m.id,
        direction: m.direction,
        who: m.peer,
        subject: m.subject || m.body.slice(0, 80),
        time: messageTime(locale, m.createdAt),
      }))}
      load={
        line.isPending || domains.isPending || messages.isPending || rights.isPending
          ? 'loading'
          : failed
            ? 'error'
            : 'ready'
      }
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more/lines'))}
      offline={offline}
      onRetry={onRetry}
      onPurpose={(chosen) => {
        const purpose = PURPOSES.find((p) => p === chosen);
        if (!purpose || update.isPending) return;
        update.mutate({ params: { id }, body: { purpose: storedPurpose(purpose) } });
      }}
    />
  );
}
