import type { CampusBackendPlugin } from '../../ports/contracts';
import { createLocalAdminAdapter } from './local-admin-adapter';
import { createLocalAuthAdapter } from './local-auth-adapter';
import { createLocalComplaintRepository } from './local-complaint-repository';

export function createLocalBackendPlugin(): CampusBackendPlugin {
  return {
    id: 'local',
    label: 'Local Campus Sandbox',
    auth: createLocalAuthAdapter(),
    complaints: createLocalComplaintRepository(),
    admin: createLocalAdminAdapter(),
  };
}
