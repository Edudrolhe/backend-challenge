
export interface ProviderIdentityPort {
  resolve(): { providerId: string } | null;
}