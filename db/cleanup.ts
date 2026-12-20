import 'dotenv/config';
import {
  ADMIN_CLEANUP_SCOPES,
  type AdminCleanupScope,
} from '@/lib/domain/constants';
import { runAdminCleanup } from '@/lib/server/repositories/cleanup.repository';
import { getPgPool } from './index';

function parseArgs(): AdminCleanupScope {
  const args = process.argv.slice(2);
  const scopeArg = args.find((arg) => arg.startsWith('--scope='));
  const scope = scopeArg?.slice('--scope='.length) as AdminCleanupScope;
  if (!scope || !ADMIN_CLEANUP_SCOPES.includes(scope)) {
    throw new Error(
      `Provide --scope=<${ADMIN_CLEANUP_SCOPES.join('|')}> and --yes.`
    );
  }
  if (!args.includes('--yes')) {
    throw new Error(
      `Confirmation required. Re-run with --yes to permanently delete (${scope}).`
    );
  }
  return scope;
}

async function main() {
  const scope = parseArgs();
  const result = await runAdminCleanup(scope);
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((err) => {
    console.error('Cleanup failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPgPool().end();
  });
