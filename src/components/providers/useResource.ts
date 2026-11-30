"use client";
import { useEffect, useState } from "react";

/** Supply a stable loader. Hide results immediately when the query identity changes. */
export function useResource<T>(
  load: () => Promise<T>,
  version = 0,
): { data?: T; error?: string } {
  const [result, setResult] = useState<{
    load: typeof load;
    version: number;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) setResult({ load, version, data });
      },
      (err) => {
        if (active)
          setResult({
            load,
            version,
            error:
              err instanceof Error
                ? err.message
                : "Error al consultar los datos.",
          });
      },
    );
    return () => {
      active = false;
    };
  }, [load, version]);
  return result?.load === load && result.version === version ? result : {};
}
