export type Breakpoint = 'compact' | 'medium' | 'expanded';

export const BREAKPOINTS = {
  verySmallMax: 379,
  compactMax: 599,
  mediumMax: 1023,
  expandedMin: 1024,
} as const;

export interface ResponsiveMetrics {
  width: number;
  height: number;
  breakpoint: Breakpoint;
  isVerySmall: boolean;
  isCompact: boolean;
  isMedium: boolean;
  isExpanded: boolean;
  contentMaxWidth: number;
  pagePadding: number;
  gutter: number;
  navMode: 'bottom' | 'rail' | 'sidebar';
}

export function getResponsiveMetrics(width: number, height: number): ResponsiveMetrics {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 390;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 844;
  const isVerySmall = safeWidth <= BREAKPOINTS.verySmallMax;
  const isCompact = safeWidth <= BREAKPOINTS.compactMax;
  const isExpanded = safeWidth >= BREAKPOINTS.expandedMin;
  const isMedium = !isCompact && !isExpanded;
  const breakpoint: Breakpoint = isExpanded ? 'expanded' : isMedium ? 'medium' : 'compact';

  return {
    width: safeWidth,
    height: safeHeight,
    breakpoint,
    isVerySmall,
    isCompact,
    isMedium,
    isExpanded,
    contentMaxWidth: isExpanded ? 1160 : isMedium ? 880 : 680,
    pagePadding: isExpanded ? 32 : isMedium ? 24 : isVerySmall ? 16 : 20,
    gutter: isExpanded ? 18 : isMedium ? 16 : 12,
    navMode: isExpanded ? 'sidebar' : isMedium ? 'rail' : 'bottom',
  };
}

export function pickColumnCount(
  breakpoint: Breakpoint,
  compact = 1,
  medium = 2,
  expanded = 3
): number {
  if (breakpoint === 'expanded') return expanded;
  if (breakpoint === 'medium') return medium;
  return compact;
}
