/**
 * Where the Inbox's screens live (C-020, C-111): `/inbox` is the places and a place's conversations
 * (the place is the `view` in the address), `/inbox/search` is search, `/inbox/new` the new email,
 * `/inbox/drafts` and `/inbox/sent` the two folders of what she wrote, and `/inbox/<id>` is one
 * conversation, which keeps the place it was opened from so the list beside it stays.
 */

/** What follows `/inbox/` and is no conversation. */
const SCREENS = ['search', 'new', 'drafts', 'sent'];

/** The part after `/inbox/`: a conversation's ID, or a screen's name, or nothing. */
const partOf = (pathname: string): string => {
  const [, section, part] = pathname.replace(/\/$/, '').split('/');
  return section === 'inbox' ? (part ?? '') : '';
};

/** The conversation a path opens, or none. */
export const threadAt = (pathname: string): string => {
  const part = partOf(pathname);
  return SCREENS.includes(part) ? '' : part;
};

export const isThread = (pathname: string): boolean => threadAt(pathname) !== '';
export const isSearch = (pathname: string): boolean => partOf(pathname) === 'search';
/** The new email is open: beside the list, or over the section on a phone. */
export const isNew = (pathname: string): boolean => partOf(pathname) === 'new';

/** The special `view` that opens the list of places on a tablet or a phone. */
export const PLACES = 'views';

/** The folders that have a screen of their own: what she wrote. */
const FOLDERS = ['drafts', 'sent'];

/** The folder of what she wrote the path opens (`/inbox/drafts`, `/inbox/sent`), or none. */
export const folderAt = (pathname: string): string | undefined =>
  FOLDERS.find((folder) => folder === partOf(pathname));

/** The place open: none while searching, For me until another is chosen. */
export const inboxAt = (pathname: string, view?: string): string =>
  folderAt(pathname) ?? (isSearch(pathname) ? '' : view && view !== PLACES ? view : 'for-me');

export const inboxPath = (place: string): string =>
  FOLDERS.includes(place) ? `/inbox/${place}` : `/inbox?view=${place}`;
export const threadPath = (id: string, place: string): string => `/inbox/${id}?view=${place}`;
