import { View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import type { RideRoute } from '@/types';
import { decodePolyline } from '@/utils/polyline';
import { Txt, useTheme } from './ui';

export function GoogleRouteMap({ route, from, to }: { route: RideRoute; from: string; to: string }) {
  const c = useTheme();
  let coordinates;
  try {
    coordinates = decodePolyline(route.encodedPolyline);
  } catch {
    return <View style={{ minHeight: 120, justifyContent: 'center', alignItems: 'center' }}><Txt>Route map data is unavailable.</Txt></View>;
  }
  if (coordinates.length < 2) return <View style={{ minHeight: 120, justifyContent: 'center', alignItems: 'center' }}><Txt>Route map data is unavailable.</Txt></View>;

  const latitudes = coordinates.map(point => point.latitude);
  const longitudes = coordinates.map(point => point.longitude);
  const latitudeDelta = Math.max(0.01, (Math.max(...latitudes) - Math.min(...latitudes)) * 1.4);
  const longitudeDelta = Math.max(0.01, (Math.max(...longitudes) - Math.min(...longitudes)) * 1.4);

  return (
    <View style={{ height: 190, overflow: 'hidden', borderRadius: 16 }}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        initialRegion={{
          latitude: (route.origin.latitude + route.destination.latitude) / 2,
          longitude: (route.origin.longitude + route.destination.longitude) / 2,
          latitudeDelta,
          longitudeDelta
        }}
        toolbarEnabled={false}
        showsUserLocation={false}
      >
        <Polyline coordinates={coordinates} strokeColor={c.primary} strokeWidth={5} />
        <Marker coordinate={route.origin} title={from} pinColor={c.warning} />
        <Marker coordinate={route.destination} title={to} pinColor={c.primary} />
      </MapView>
    </View>
  );
}
