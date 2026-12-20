import { getClientAppConfig } from '@/config/app.config';
import { createHttpBackendPlugin } from '../adapters/http/http-adapter';
import { createLocalBackendPlugin } from '../adapters/local/local-adapter';
import type { CampusBackendPlugin, DataProviderId } from '../ports/contracts';

const pluginCache = new Map<DataProviderId, CampusBackendPlugin>();

/**
 * Plugin Registry (Composition Root).
 * UI components NEVER import database SDKs directly—they obtain the active
 * CampusBackendPlugin through CampusDataProvider, which resolves adapters here.
 */
export function getBackendPlugin(
  providerId: DataProviderId
): CampusBackendPlugin {
  const cached = pluginCache.get(providerId);
  if (cached) {
    return cached;
  }

  let plugin: CampusBackendPlugin;
  switch (providerId) {
    case 'http': {
      const cfg = getClientAppConfig();
      plugin = createHttpBackendPlugin(cfg.apiBaseUrl);
      break;
    }
    case 'local':
    default:
      plugin = createLocalBackendPlugin();
      break;
  }

  pluginCache.set(providerId, plugin);
  return plugin;
}

export function getConfiguredCloudProviderId(): DataProviderId {
  return getClientAppConfig().dataProvider;
}
