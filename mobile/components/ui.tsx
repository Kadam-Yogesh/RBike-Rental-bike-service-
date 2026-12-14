import React, { Children, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { fonts, palette, radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { useSession } from '@/store/session';
import { readable } from '@/utils/format';
import { errorMessage } from '@/services/api';

export type IconName = ComponentProps<typeof Feather>['name'];
export function useTheme() { const system = useColorScheme(); const mode = useSession(s => s.theme); return palette[mode === 'system' ? system === 'dark' ? 'dark' : 'light' : mode]; }
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) { const c = useTheme(); return <Feather name={name} size={size} color={color || c.ink} />; }
export function Txt({ children, size = 14, weight = 'regular', color, style, lines }: { children: ReactNode; size?: number; weight?: keyof typeof fonts; color?: string; style?: ComponentProps<typeof Text>['style']; lines?: number }) {
  const c = useTheme(); return <Text numberOfLines={lines} style={[{ fontFamily: fonts[weight], fontSize: size, lineHeight: size * 1.45, color: color || c.ink }, style]}>{children}</Text>;
}
export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) { return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>; }
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useTheme(); const content = <View style={[{ backgroundColor: c.card, borderRadius: radius.card, padding: 18, borderWidth: 1, borderColor: c.line, gap: 12 }, style]}>{children}</View>;
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>{content}</Pressable> : content;
}
export function Button({ title, onPress, icon, variant = 'primary', disabled, busy, style }: { title: string; onPress?: () => void; icon?: IconName; variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme(); const bg = variant === 'primary' ? c.primary : variant === 'danger' ? c.error : variant === 'secondary' ? c.soft : 'transparent';
  const color = variant === 'primary' ? c.background : variant === 'danger' ? '#FFFFFF' : c.deep;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={onPress} style={({ pressed }) => ([{ minHeight: 50, paddingHorizontal: 18, paddingVertical: 13, backgroundColor: bg, borderRadius: radius.small, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, opacity: disabled || busy ? 0.45 : pressed ? 0.75 : 1 }, style])}>{busy ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} size={18} color={color} /> : null}<Txt weight="semibold" color={color}>{title}</Txt></Pressable>;
}
export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  const c = useTheme(); return <View style={{ gap: 7 }}><Txt size={12} weight="semibold">{label}</Txt><TextInput accessibilityLabel={label} placeholderTextColor={c.muted} {...props} style={[{ minHeight: 52, backgroundColor: c.card, borderRadius: radius.small, borderWidth: 1, borderColor: error ? c.error : c.line, paddingHorizontal: 15, paddingVertical: 12, color: c.ink, fontFamily: fonts.regular, fontSize: 14 }, style]} />{error ? <Txt size={12} color={c.error}>{error}</Txt> : null}</View>;
}
export function Badge({ status }: { status: string }) { const c = useTheme(); const good = ['approved', 'verified', 'open', 'active', 'available'].includes(status); const bad = ['rejected', 'cancelled', 'expired'].includes(status); const color = good ? c.deep : bad ? c.error : c.warning; return <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: good ? c.soft : bad ? `${c.error}12` : `${c.warning}12` }}><Txt size={10} weight="semibold" color={color}>{readable(status)}</Txt></View>; }
export function Section({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) { const c = useTheme(); return <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><Txt size={19} weight="bold">{title}</Txt>{action && <Pressable accessibilityRole="button" onPress={onPress} hitSlop={10}><Txt size={12} weight="semibold" color={c.deep}>{action} →</Txt></Pressable>}</Row>; }
export function Notice({ children, warning = false }: { children: ReactNode; warning?: boolean }) { const c = useTheme(); return <Row style={{ alignItems: 'flex-start', backgroundColor: warning ? `${c.warning}12` : c.soft, borderRadius: 13, padding: 14 }}><Icon name={warning ? 'info' : 'shield'} color={warning ? c.warning : c.deep} size={17} /><Txt size={12} color={warning ? c.warning : c.deep} style={{ flex: 1 }}>{children}</Txt></Row>; }
export function Empty({ title = 'Nothing here yet', body = 'Your activity will appear here when it is available.', icon = 'inbox', action, onPress }: { title?: string; body?: string; icon?: IconName; action?: string; onPress?: () => void }) { const c = useTheme(); return <Card style={{ alignItems: 'center', paddingVertical: 30 }}><View style={{ padding: 18, borderRadius: 30, backgroundColor: c.soft }}><Icon name={icon} color={c.deep} size={26} /></View><Txt size={17} weight="bold">{title}</Txt><Txt color={c.muted} style={{ textAlign: 'center', maxWidth: 300 }}>{body}</Txt>{action && <Button title={action} onPress={onPress} variant="secondary" />}</Card>; }
export function DataState({ query, children, empty }: { query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }; children: ReactNode; empty?: boolean }) {
  const c = useTheme(); if (query.isPending) return <View accessibilityLabel="Loading content" style={{ gap: 12 }}>{[1, 2].map(i => <View key={i} style={{ height: 120, borderRadius: 22, backgroundColor: c.line, opacity: 0.5 }} />)}<ActivityIndicator color={c.primary} /></View>;
  if (query.isError) return <Empty title="We couldn’t load this" body={errorMessage(query.error)} icon="wifi-off" action="Try again" onPress={() => void query.refetch()} />;
  if (empty) return <Empty />; return <>{children}</>;
}
export function ResponsiveGrid({
  children,
  compact = 1,
  medium = 2,
  expanded = 3,
  gap,
  style,
}: {
  children: ReactNode;
  compact?: number;
  medium?: number;
  expanded?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const r = useResponsive();
  const cols = Math.max(1, r.columns(compact, medium, expanded));
  const cellGap = gap ?? r.gutter;
  const items = Children.toArray(children).filter(Boolean);
  if (cols === 1) {
    return <View style={[{ gap: cellGap }, style]}>{items}</View>;
  }
  const cellWidth = `${100 / cols}%` as const;
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -cellGap / 2, alignItems: 'stretch' }, style]}>
      {items.map((child, idx) => (
        <View
          key={React.isValidElement(child) && child.key != null ? String(child.key) : `grid-${idx}`}
          style={{ width: cellWidth, paddingHorizontal: cellGap / 2, marginBottom: cellGap }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}
export function SplitPane({
  left,
  right,
  leftFlex = 1.25,
  rightFlex = 1,
  minBreakpoint = 'expanded',
  gap,
}: {
  left: ReactNode;
  right: ReactNode;
  leftFlex?: number;
  rightFlex?: number;
  minBreakpoint?: 'medium' | 'expanded';
  gap?: number;
}) {
  const r = useResponsive();
  const paneGap = gap ?? r.gutter + 4;
  const sideBySide = minBreakpoint === 'medium' ? !r.isCompact : r.isExpanded;
  if (!sideBySide) {
    return (
      <View style={{ gap: paneGap }}>
        <View style={{ gap: paneGap }}>{left}</View>
        <View style={{ gap: paneGap }}>{right}</View>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: paneGap }}>
      <View style={{ flex: leftFlex, minWidth: 0, gap: paneGap }}>{left}</View>
      <View style={{ flex: rightFlex, minWidth: 0, gap: paneGap }}>{right}</View>
    </View>
  );
}
export function Page({ title, subtitle, children, back = true, right, scroll = true, maxWidth }: { title?: string; subtitle?: string; children: ReactNode; back?: boolean; right?: ReactNode; scroll?: boolean; maxWidth?: number }) {
  const c = useTheme(); const preview = useSession(s => s.preview); const r = useResponsive();
  const containerMaxWidth = maxWidth ?? r.contentMaxWidth;
  const body = <View style={{ width: '100%', maxWidth: containerMaxWidth, alignSelf: 'center', padding: r.pagePadding, gap: r.isCompact ? 18 : 22, paddingBottom: r.isCompact ? 34 : 48 }}>
    {title && <Row style={{ justifyContent: 'space-between', marginBottom: 4, flexWrap: 'wrap' }}><Row style={{ flex: 1, minWidth: 0 }}>{back && <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} hitSlop={12}><Icon name="arrow-left" /></Pressable>}<View style={{ flex: 1, minWidth: 0 }}><Txt size={r.isCompact ? 22 : 26} weight="bold">{title}</Txt>{subtitle && <Txt size={12} color={c.muted}>{subtitle}</Txt>}</View></Row>{right}</Row>}
    {preview && <Row style={{ justifyContent: 'space-between', backgroundColor: c.soft, borderRadius: 10, padding: 10 }}><Txt size={10} color={c.deep} weight="semibold" style={{ flex: 1 }}>DESIGN PREVIEW · SAMPLE DATA · READ ONLY</Txt><Pressable accessibilityRole="button" accessibilityLabel="Open screen gallery" onPress={() => router.push('/gallery')}><Icon name="grid" color={c.deep} size={16} /></Pressable></Row>}
    {children}</View>;
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.background }}>{scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>{body}</ScrollView> : body}</SafeAreaView>;
}
export function MenuItem({ icon, title, subtitle, onPress, trailing }: { icon: IconName; title: string; subtitle?: string; onPress: () => void; trailing?: ReactNode }) { const c = useTheme(); return <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingVertical: 13 }}><Row><View style={{ padding: 11, backgroundColor: c.soft, borderRadius: 12 }}><Icon name={icon} color={c.deep} size={19} /></View><View style={{ flex: 1, minWidth: 0 }}><Txt weight="semibold">{title}</Txt>{subtitle && <Txt size={11} color={c.muted}>{subtitle}</Txt>}</View>{trailing || <Icon name="chevron-right" size={17} color={c.muted} />}</Row></Pressable>; }
export function Check({ checked, onPress, label }: { checked: boolean; onPress: () => void; label: string }) { const c = useTheme(); return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onPress}><Row style={{ alignItems: 'flex-start' }}><View style={{ width: 22, height: 22, borderWidth: 1, borderColor: checked ? c.primary : c.muted, borderRadius: 6, backgroundColor: checked ? c.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{checked && <Icon name="check" size={15} color={c.background} />}</View><Txt size={12} color={c.muted} style={{ flex: 1 }}>{label}</Txt></Row></Pressable>; }
export function Chips<T extends string>({ values, value, onChange }: { values: readonly T[]; value: T; onChange: (value: T) => void }) { const c = useTheme(); return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{values.map(v => <Pressable accessibilityRole="button" accessibilityState={{ selected: value === v }} key={v} onPress={() => onChange(v)} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: value === v ? c.deep : c.line, backgroundColor: value === v ? c.deep : c.card }}><Txt size={12} weight="semibold" color={value === v ? c.background : c.muted}>{readable(v)}</Txt></Pressable>)}</ScrollView>; }
export function Divider() { const c = useTheme(); return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />; }
