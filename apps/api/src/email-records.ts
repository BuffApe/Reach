import { FakeRecordSource, type RecordSource, smtpSource } from 'channels-extension/record-source';

/**
 * The email service a domain's records come from (C-097). Development and tests use the fake one,
 * which gives SES's six made-up records and asks nothing of AWS. Production keeps the mail server's
 * (SPF and DMARC only) until SES's source is plugged in here: plan/changes/C-097's "Waits for
 * BuffCore".
 */
export const recordSourceFor = (production: boolean): RecordSource =>
  production ? smtpSource : new FakeRecordSource();
