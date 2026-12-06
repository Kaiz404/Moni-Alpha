'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { setShell, useShell } from '@/components/shell/shell-store';

/** Takes `openSplit` to its first bill on Activity from anywhere; the side panel shows the split there, so Moni chat closes. */
export function SplitRoute() {
  const { split } = useShell();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!split?.go) return;
    const target = `/activity/${split.billIds[0]}`;
    setShell({ split: { ...split, go: false } });
    const params = new URLSearchParams(window.location.search);
    const docked = params.has('pane');
    params.delete('pane');
    // Activity's filters stay; anywhere else the split starts on the whole list.
    const query = pathname.startsWith('/activity') ? params.toString() : '';
    if (pathname !== target || docked) router.push(`${target}${query ? `?${query}` : ''}`, { scroll: false });
  }, [split, pathname, router]);
  return null;
}
