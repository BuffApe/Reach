export const MARKETING_PLAYBOOKS = ['launch', 'beta-feedback'] as const;
export type MarketingPlaybook = (typeof MARKETING_PLAYBOOKS)[number];

export const BETA_FEEDBACK = 'beta-feedback';
export const BETA_JOINED = 'beta_joined';

export interface InvestorNumbers {
  paying: number;
  revenueCents: number;
}

export interface InvestorRecipient {
  id: string;
  name: string;
  email: string;
}

/** The reviewed edition and its delivery results, kept on the existing update record. */
export interface InvestorEdition {
  month: string;
  key: string;
  numbers: InvestorNumbers;
  from: string;
  people: InvestorRecipient[];
  lead: string;
  atMostCents: number;
  balanceCents: number | null;
  sentAt?: string;
}
