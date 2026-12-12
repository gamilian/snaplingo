import type { Provider } from '../../stores/providerStore';

export function getTranslationProviderDisplayName(
  providerId: string,
  providers: Provider[],
  translate: (name: string) => string = name => name,
): string {
  const provider = providers.find(item => item.id === providerId);
  if (!provider?.name) return providerId;
  return provider.isBuiltin ? translate(provider.name) : provider.name;
}
