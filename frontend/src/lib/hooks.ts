"use client";

import { useEffect, useRef, useState } from "react";
import type { DependencyList, Dispatch, SetStateAction } from "react";


interface UseResourceResult<T> {
  data: T;
  error: string | null;
  isLoading: boolean;
  refetch: () => Promise<void>;
  setData: Dispatch<SetStateAction<T>>;
}


export function useResource<T>(
  initialData: T,
  loader: () => Promise<T>,
  deps: DependencyList = [],
): UseResourceResult<T> {
  const [data, setData] = useState<T>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const loaderRef = useRef(loader);

  loaderRef.current = loader;

  async function loadData() {
    try {
      setIsLoading(true);
      setError(null);
      const result = await loaderRef.current();
      setData(result);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to load data.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, isLoading, refetch: loadData, setData };
}
