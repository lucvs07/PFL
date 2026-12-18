import { useEffect, useState } from 'react';

/** Liga por `ms` quando `key` aparece ou muda; `null` desliga na hora. A mesma chave não dispara de novo. */
export function useBurst(key: string | null, ms: number): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (key === null) {
      setOn(false);
      return;
    }
    setOn(true);
    const id = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
  return on;
}
