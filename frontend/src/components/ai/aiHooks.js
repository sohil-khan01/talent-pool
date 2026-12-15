import { useCallback, useEffect, useRef, useState } from 'react';
import { handleAPIError } from '../../utils/api';

/**
 * Runs one async AI call and tracks loading / error / data.
 * A newer call replaces an older one, and an answer that arrives after unmount is ignored.
 */
export function useAiTask() {
  const [state, setState] = useState({ loading: false, error: '', data: null });
  const latest = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = useCallback(async (fn) => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await fn();
      if (alive.current && id === latest.current) setState({ loading: false, error: '', data });
      return data;
    } catch (err) {
      if (alive.current && id === latest.current) setState((s) => ({ ...s, loading: false, error: handleAPIError(err) }));
      return null;
    }
  }, []);
  const reset = useCallback(() => { latest.current += 1; setState({ loading: false, error: '', data: null }); }, []);
  return { ...state, run, reset };
}
