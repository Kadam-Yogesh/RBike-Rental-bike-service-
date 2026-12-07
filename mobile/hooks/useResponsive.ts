import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { getResponsiveMetrics, pickColumnCount, type ResponsiveMetrics } from '@/utils/responsive';

export interface ResponsiveState extends ResponsiveMetrics {
  columns: (compact?: number, medium?: number, expanded?: number) => number;
}

export function useResponsive(): ResponsiveState {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const metrics = getResponsiveMetrics(width, height);
    return {
      ...metrics,
      columns: (compact = 1, medium = 2, expanded = 3) =>
        pickColumnCount(metrics.breakpoint, compact, medium, expanded),
    };
  }, [width, height]);
}
