import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

const LIVE_MS = 5000;

const CACHE_KEY = 'config-cache';

const readCache = () => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || undefined; } catch { return undefined; }
};

const fetchConfig = async () => {
  const rs = await fetch(`${import.meta.env.VITE_API_ENDPOINT}/rest/configurations`);
  if (!rs.ok) throw new Error('Failed to fetch config');
  const data = await rs.json();
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
  return data;
};

// Cached config renders instantly; one shared background request refreshes it.
// live: keep the settings in step with changes made elsewhere (poll while the tab is visible, refetch on focus).
const useConfig = (enabled, cfg, { live = false } = {}) => {
  const queryClient = useQueryClient();

  // Another tab of this browser refreshed the settings: apply them here at once.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== CACHE_KEY || !e.newValue) return;
      try { queryClient.setQueryData(['config'], JSON.parse(e.newValue)); } catch { /* ignore */ }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [queryClient]);

  const { data = [], isLoading } = useQuery({
    queryKey: ['config'],
    queryFn: fetchConfig,
    initialData: readCache,
    initialDataUpdatedAt: 0,
    staleTime: live ? 0 : 5 * 60 * 1000,
    refetchInterval: live ? LIVE_MS : false,
    refetchOnWindowFocus: live,
    enabled,
  });

  const col = (Array.isArray(data) ? data : []).filter(d => d.config === cfg);

  return {
    data,
    isLoading,
    value: col.length === 0 ? false : col[0].value,
    txt: col.length === 0 ? "" : col[0].txt,
  };
};

export default useConfig;
