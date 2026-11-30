import { usePhone } from '@buffcore/ui';
import { Bubble } from '../thread/Bubble.tsx';
import { Folded, Mail } from '../thread/Mail.tsx';
import type { MessageBubbleProps } from '../thread/types.ts';

export type { Channel, MessageBubbleProps, MessageShape } from '../thread/types.ts';

/**
 * One message in a thread. On a computer it is a mail block (a 32 px face, the name, "to maya@",
 * the time, then the words) or, when it is older, one folded line. On a phone it is a bubble:
 * theirs at the start on the panel, ours at the end on `us`, the face beside the last of a group.
 * A voicemail says so and shows its length and summary; an email shows its subject.
 */
export function MessageBubble(p: MessageBubbleProps) {
  const phone = usePhone();
  const shape = p.shape ?? (phone ? 'bubble' : 'mail');
  if (shape === 'bubble') return <Bubble {...p} />;
  return shape === 'folded' ? <Folded {...p} /> : <Mail {...p} />;
}
