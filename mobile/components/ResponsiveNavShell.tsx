import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt, useTheme, type IconName } from '@/components/ui';
import { useResponsive } from '@/hooks/useResponsive';

export interface NavItem {
  title: string;
  href: Href;
  icon: IconName;
  matchPath?: string;
}

function resolvePathname(href: Href): string {
  if (typeof href === 'string') return href.split('?')[0] || '/';
  return typeof href.pathname === 'string' ? href.pathname : '/';
}

export function ResponsiveNavShell({
  items,
  roleLabel,
  children,
}: {
  items: NavItem[];
  roleLabel?: string;
  children: ReactNode;
}) {
  const c = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const r = useResponsive();

  const isSelected = (item: NavItem) => {
    const target = item.matchPath || resolvePathname(item.href);
    return path === target;
  };

  if (r.navMode === 'bottom') {
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
        <View
          style={{
            backgroundColor: c.card,
            borderTopWidth: 1,
            borderColor: c.line,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 10),
          }}
        >
          <View style={{ width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row' }}>
            {items.map(item => {
              const selected = isSelected(item);
              return (
                <Pressable
                  key={item.title}
                  accessibilityRole="tab"
                  accessibilityLabel={item.title}
                  accessibilityState={{ selected }}
                  onPress={() => router.navigate(item.href)}
                  style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 44, justifyContent: 'center' }}
                >
                  <Icon name={item.icon} size={21} color={selected ? c.primary : c.muted} />
                  <Txt size={11} weight={selected ? 'bold' : 'medium'} color={selected ? c.primary : c.muted} lines={1}>
                    {item.title}
                  </Txt>
                  {selected ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: c.primary }} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    );
  }

  const sidebarWidth = r.navMode === 'sidebar' ? 240 : 88;
  const isRail = r.navMode === 'rail';

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: c.background }}>
      <View
        style={{
          width: sidebarWidth,
          backgroundColor: c.card,
          borderRightWidth: 1,
          borderColor: c.line,
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 20),
          paddingHorizontal: isRail ? 10 : 16,
          gap: 16,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="RBiKe home"
          onPress={() => router.navigate('/')}
          style={{
            paddingHorizontal: isRail ? 0 : 10,
            paddingVertical: 6,
            alignItems: isRail ? 'center' : 'flex-start',
            gap: 4,
          }}
        >
          <Txt size={isRail ? 20 : 26} weight="display" color={c.deep} style={{ fontStyle: 'italic' }}>
            {isRail ? 'RB' : 'RBiKe.'}
          </Txt>
          {!isRail && roleLabel ? (
            <Txt size={11} weight="semibold" color={c.muted}>
              {roleLabel}
            </Txt>
          ) : null}
        </Pressable>

        <View style={{ gap: 6, flex: 1 }}>
          {items.map(item => {
            const selected = isSelected(item);
            return (
              <Pressable
                key={item.title}
                accessibilityRole="tab"
                accessibilityLabel={item.title}
                accessibilityState={{ selected }}
                onPress={() => router.navigate(item.href)}
                style={({ pressed }) => ({
                  flexDirection: isRail ? 'column' : 'row',
                  alignItems: 'center',
                  justifyContent: isRail ? 'center' : 'flex-start',
                  gap: isRail ? 4 : 12,
                  minHeight: isRail ? 56 : 46,
                  paddingHorizontal: isRail ? 6 : 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: selected ? c.soft : 'transparent',
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <Icon name={item.icon} size={20} color={selected ? c.deep : c.muted} />
                <Txt
                  size={isRail ? 10 : 14}
                  weight={selected ? 'bold' : 'medium'}
                  color={selected ? c.deep : c.muted}
                  lines={1}
                >
                  {item.title}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}
