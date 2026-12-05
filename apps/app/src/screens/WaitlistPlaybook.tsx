import { errorText, useShell } from '@buffcore/app-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { router } from 'expo-router';
import { listPlaybooks } from 'flows-extension/contract';
import {
  getWaitlist,
  inviteWaitlist,
  saveWaitlistReward,
  setWaitlist,
} from 'flows-extension/waitlist-contract';
import { useState } from 'react';
import { PlaybookView } from './PlaybookView.tsx';
import { type PlaybooksGo, useListRows } from './playbooks-list-data.ts';
import { copyText, shareText } from './share.ts';
import { loadOf } from './topics.ts';
import { useWaitlistWelcome } from './use-waitlist-welcome.ts';
import { useOwner, useWorkspace } from './use-workspace.ts';
import { useOnline } from './use-workspaces.ts';
import { waitlistParts } from './waitlist-parts-data.ts';
import { waitlistSteps } from './waitlist-words.ts';

const paths = [getWaitlist.path, listPlaybooks.path];
const noop = () => {};

export function WaitlistPlaybook({ go }: { go: PlaybooksGo }) {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const { isOwner, role } = useWorkspace();
  const owner = useOwner();
  const online = useOnline();
  const desk = useListRows(go, 'waitlist');
  const read = useRoute(api, getWaitlist, {}, { refetchInterval: 15_000 });
  const toggle = useAction(api, setWaitlist, paths);
  const reward = useAction(api, saveWaitlistReward, paths);
  const invite = useAction(api, inviteWaitlist, paths);
  const [friends, setFriends] = useState<boolean>();
  const [cap, setCap] = useState<boolean>();
  const [preview, setPreview] = useState(false);
  const [mail, setMail] = useState(false);
  const [copied, setCopied] = useState<'link' | 'embed'>();
  const [letting, setLetting] = useState<string>();
  const [draft, setDraft] = useState<string>();
  const [warn, setWarn] = useState<{ count: number; version: number }>();
  const list = read.data;
  const welcome = useWaitlistWelcome(list, role !== 'watcher' && online);
  const byFriends = friends ?? list?.moveByFriends ?? true;
  const capped = cap ?? list?.capAt250 ?? false;
  const editable = role !== 'watcher' && online;
  const open = list?.state === 'on';
  const balance = list?.balanceCents == null ? '—' : formatMoney(locale, list.balanceCents, 'USD');
  const onToggle = () => {
    if (!editable || toggle.isPending) return;
    toggle.mutate({ body: { open: !open, moveByFriends: byFriends, capAt250: capped } });
  };
  const choose = (id: string, value: string) => {
    if (!editable || open) return;
    if (id === 'moves') setFriends(value === 'friends');
    if (id === 'cap') setCap(value === '250');
  };
  const primary =
    list && editable && list.state === 'ready'
      ? {
          label: t('app.waitlist.open'),
          onPress: onToggle,
          hint: t('app.waitlist.hint', { address: list.url }),
        }
      : list && isOwner && open && !list.sendingInvites && list.waiting > 0
        ? {
            label: t('app.waitlist.letIn'),
            onPress: () => setLetting(''),
            hint: t('app.waitlist.letHint', {
              n: new Intl.NumberFormat(locale).format(list.waiting),
            }),
          }
        : undefined;
  const copy = async (what: 'link' | 'embed', value: string) => {
    if (await copyText(value)) setCopied(what);
    else await shareText(value, t('app.waitlist.page.title'));
  };
  const retry = () => {
    toggle.reset();
    void read.refetch();
    desk.refetch();
  };
  return (
    <>
      <PlaybookView
        name={t('app.starters.ready.waitlist.name')}
        line={t('app.waitlist.detail')}
        who={t('app.waitlist.step.who')}
        words={t('app.waitlist.step.words')}
        cost={t('app.waitlist.cost', { balance })}
        gate={t('app.waitlist.gate')}
        status={list?.state ?? 'ready'}
        steps={list ? waitlistSteps(t, list, byFriends, capped) : []}
        offline={!online}
        load={loadOf(read.isPending, read.isError || toggle.isError)}
        list={desk.props}
        listLoad={loadOf(desk.pending, desk.failed)}
        next={open && !list?.confirmed && !list?.pending ? t('app.waitlist.next') : undefined}
        offNote={list?.state === 'off' ? t('app.waitlist.offNote') : undefined}
        lockedNote={t('app.waitlist.locked')}
        fixedRecipe
        noToggle={!editable || toggle.isPending}
        primaryAction={primary}
        onReadStep={(id) => {
          if (id === 'confirm') setMail(true);
        }}
        onBack={go.onBack}
        onRetry={retry}
        onToggle={onToggle}
        onAdd={noop}
        onEdit={noop}
        onMove={noop}
        onRemove={noop}
        onChoose={choose}
        waitlist={
          list
            ? {
                ...waitlistParts(t, locale, list, {
                  owner: isOwner,
                  ownerName: owner?.first,
                  online,
                  preview,
                  copied,
                  onPreview: setPreview,
                  onCopy: (what, value) => void copy(what, value),
                  byFriends,
                  onAddMoney: go.onAddMoney,
                  onPause: () => router.push('/'),
                  reward:
                    draft === undefined
                      ? undefined
                      : {
                          value: draft,
                          onChange: setDraft,
                          warn: warn
                            ? t('app.waitlist.reward.warn', {
                                n: new Intl.NumberFormat(locale).format(warn.count),
                                reward: list.reward,
                              })
                            : undefined,
                          disabled: reward.isPending || !online,
                          error: reward.error ? errorText(reward.error, t) : undefined,
                          onClose: () => {
                            setDraft(undefined);
                            setWarn(undefined);
                            reward.reset();
                          },
                          onSave: () =>
                            reward.mutate(
                              {
                                body: { reward: draft, ...(warn ? { version: warn.version } : {}) },
                              },
                              {
                                onSuccess: (result) => {
                                  if (result.changed) {
                                    setDraft(undefined);
                                    setWarn(undefined);
                                  } else setWarn(result);
                                },
                              },
                            ),
                        },
                  onReward: () => setDraft(list.reward),
                  letIn:
                    letting === undefined
                      ? undefined
                      : {
                          value: letting,
                          onChange: setLetting,
                          pending: invite.isPending,
                          error: invite.error ? errorText(invite.error, t) : undefined,
                          onClose: () => {
                            setLetting(undefined);
                            invite.reset();
                          },
                          onSend: (count) =>
                            invite.mutate(
                              { body: { count, lineVersion: list.lineVersion } },
                              {
                                onSuccess: () => setLetting(undefined),
                                onError: () => void read.refetch(),
                              },
                            ),
                        },
                }),
                // Welcome them when they join (C-136): its line, and its sheet before it is made.
                welcome,
              }
            : undefined
        }
      />
      {mail && list ? (
        <Sheet
          open
          title={list.confirmation.subject}
          closeLabel={t('app.waitlist.close')}
          onClose={() => setMail(false)}
          footer={<Button onPress={() => setMail(false)}>{t('app.waitlist.close')}</Button>}
        >
          <Text>{list.confirmation.body}</Text>
        </Sheet>
      ) : null}
    </>
  );
}
