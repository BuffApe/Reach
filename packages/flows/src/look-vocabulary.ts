/** The words of layouts and signatures (C-088): how bold the frame is, where its logo comes from, who signs. */

/** How bold the frame is: a strong bar, a light tint, or a thin line. */
export const STYLES = ['bold', 'soft', 'plain'] as const;
export type Style = (typeof STYLES)[number];

/** Where a layout's logo comes from: the site profile, or a file the owner picked. */
export const LOGO_FROM = ['site', 'file'] as const;
export type LogoFrom = (typeof LOGO_FROM)[number];

/** A signature belongs to a person, or to a line (a shared address such as support@). */
export const SIGNATURE_KINDS = ['person', 'line'] as const;
export type SignatureKind = (typeof SIGNATURE_KINDS)[number];

/** How long a layout's name, a logo file's name and a signature may be. */
export const LAYOUT_NAME_MAX = 120;
export const LOGO_FILE_MAX = 200;
export const SIGNATURE_MAX = 2000;

/** The most domains and lines a screen lists: the first page `channels` answers. */
export const LOOK_PAGE = 100;
