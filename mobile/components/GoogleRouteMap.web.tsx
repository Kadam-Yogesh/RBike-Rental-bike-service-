import { Linking, Pressable, View } from 'react-native';
import { Txt, useTheme } from './ui';
import type { RideRoute } from '@/types';

export function GoogleRouteMap({ route: _route, from, to }: { route: RideRoute; from: string; to: string }) {
  const c = useTheme();
  const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=driving`;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(url)}
      style={{ minHeight: 120, justifyContent: 'center', alignItems: 'center', borderRadius: 16, backgroundColor: c.soft, padding: 18 }}
    >
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Txt weight="bold">Open route in Google Maps</Txt>
        <Txt size={12} color={c.muted}>{from} → {to}</Txt>
      </View>
    </Pressable>
  );
}
