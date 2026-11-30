/** Updates (C-013): the plain draft Reach writes from her own words, and why a change is refused. */
export default {
  'flows.update.plain.body':
    'Hi there,\n\n{text}\n\nIf you have any questions, just reply to this email.',
  'flows.errors.notYourTopic': 'That topic is not one of yours, so an update cannot be about it.',
  'flows.errors.updateGone':
    'This update has already gone past a draft, so it cannot be changed here. Undo it first.',
  'flows.errors.updateBlocked':
    'This update cannot go: nobody would get it, too many people have not agreed, or a check says to wait. The card says which.',
  'flows.errors.updateNoLine':
    'The email line this update goes from is not there or is not on, so nothing was sent. Choose a line and try again.',
  'flows.errors.updateNotUndoable':
    'There is nothing to undo: this update is a draft, or it has already gone to everyone.',
  'flows.errors.updateNotHeld':
    'This update is not held for the balance, so there is nothing to release.',
  'flows.errors.sendingPaused':
    'Sending is paused because too many emails bounced or were marked as spam, so this update cannot go yet. Resume sending on its results first.',
  // Reach's team holds the pause (C-130): its words on the approve refusal and the resume 409, and where to write.
  // Never why, never the rule's cause, never an accusation.
  'flows.errors.pausedByReach':
    'Reach’s team paused your sending, so this update waits. Write to us at {support}.',
  'flows.errors.updateStillShort':
    'Your balance still does not cover this update, so it stays held. Add money and try again.',
};
