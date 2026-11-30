import { router } from 'expo-router';

export function openDomain(id: string) {
  router.push({ pathname: '/setup/domain', params: { domainId: id } });
}
