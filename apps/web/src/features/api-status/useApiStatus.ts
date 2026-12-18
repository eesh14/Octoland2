import { useEffect, useState } from 'react';
import type { HealthResponse } from '@octoland/contracts';

export type ApiState = 'checking' | 'online' | 'offline';

export function useApiStatus(): ApiState {
  const [apiState, setApiState] = useState<ApiState>('checking');

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4000);

    fetch('/api/health', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`API returned ${response.status}`);
        const health = (await response.json()) as HealthResponse;
        if (health.status !== 'ok') throw new Error('API is not healthy');
        setApiState('online');
      })
      .catch(() => {
        if (!controller.signal.aborted) setApiState('offline');
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return apiState;
}
