import init from './0001-init.ts';
import sendingDomain from './0002-sending-domain.ts';
import sendAs from './0003-send-as.ts';
import domainRecords from './0004-domain-records-from-the-service.ts';
import forwardedFrom from './0005-forwarded-from.ts';
import receiveMail from './0006-receive-mail.ts';
import keepProvider from './0007-keep-provider.ts';
import lastReadyAt from './0008-last-ready-at.ts';
import messageOpens from './0009-message-opens.ts';
import recordsFollowTheService from './0010-records-follow-the-service.ts';

export default [
  init,
  sendingDomain,
  sendAs,
  domainRecords,
  forwardedFrom,
  receiveMail,
  keepProvider,
  lastReadyAt,
  messageOpens,
  recordsFollowTheService,
];
