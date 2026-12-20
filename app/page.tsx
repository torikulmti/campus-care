import { redirect } from 'next/navigation';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const view = typeof resolved.view === 'string' ? resolved.view : undefined;

  const targetPath =
    view === 'submit'
      ? '/submit'
      : view === 'manage'
        ? '/manage'
        : view === 'complaints'
          ? '/complaints'
          : view === 'assigned'
            ? '/assigned'
            : view === 'analytics'
              ? '/analytics'
              : view === 'team'
                ? '/team'
                : view === 'account'
                  ? '/account'
                  : '/dashboard';

  const forward = new URLSearchParams();
  for (const key of [
    'autostart',
    'guards',
    'status',
    'category',
    'priority',
    'ref',
    'q',
    'search',
  ]) {
    const val = resolved[key];
    if (typeof val === 'string' && val.length > 0) {
      forward.set(key, val);
    }
  }

  const query = forward.toString();
  redirect(query ? `${targetPath}?${query}` : targetPath);
}
