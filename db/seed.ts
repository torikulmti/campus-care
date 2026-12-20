import 'dotenv/config';
import { runDemoSeed } from '@/lib/server/repositories/seed.repository';
import { getPgPool } from './index';

async function main() {
  const result = await runDemoSeed();
  console.log('Smart Campus IS PostgreSQL seed completed.', result);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await getPgPool().end();
  });
