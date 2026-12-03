import React, { useState } from 'react';
import { View, Text, Image, Linking, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_NAME } from '../config';
import { distanceKm, kmLabel } from '../services/location';
import { colors } from '../theme';

/*
  Live delivery map (customer's order while it is on the way): the rider and, when known, where the order goes,
  on OpenStreetMap tiles (free, no key), zoomed so both fit. rider: { lat, lng, age_sec }, to: { lat, lng } | null
*/
const TILE = 256;
const world = (lat, lng, z) => {
  const n = 2 ** z * TILE;
  const r = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n };
};

export function RiderMap({ rider, to, height = 240 }) {
  const [w, setW] = useState(0);
  const pad = 56; // keep the pins away from the edges

  // Zoom: the closest view that still shows both pins (rider alone: street level)
  let zoom = 16;
  if (w && to) {
    for (zoom = 17; zoom > 3; zoom--) {
      const a = world(rider.lat, rider.lng, zoom);
      const b = world(to.lat, to.lng, zoom);
      if (Math.abs(a.x - b.x) <= w - pad * 2 && Math.abs(a.y - b.y) <= height - pad * 2) break;
    }
  }
  const pr = world(rider.lat, rider.lng, zoom);
  const pt = to ? world(to.lat, to.lng, zoom) : null;
  const cx = pt ? (pr.x + pt.x) / 2 : pr.x;
  const cy = pt ? (pr.y + pt.y) / 2 : pr.y;
  const left = cx - w / 2;
  const top = cy - height / 2;

  const tiles = [];
  if (w) {
    const n = 2 ** zoom;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        const wx = ((tx % n) + n) % n;
        tiles.push({ key: `${zoom}_${tx}_${ty}`, uri: `https://tile.openstreetmap.org/${zoom}/${wx}/${ty}.png`, x: tx * TILE - left, y: ty * TILE - top });
      }
    }
  }

  const km = to ? distanceKm(rider, to) : null;
  const ago = rider.age_sec < 60 ? 'just now' : `${Math.round(rider.age_sec / 60)} min ago`;
  const openMaps = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${rider.lat},${rider.lng}`);

  return (
    <View>
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={[st.map, { height }]}>
        {tiles.map((t) => (
          <Image key={t.key} source={{ uri: t.uri, headers: { 'User-Agent': `${APP_NAME.replace(/[^\w .-]/g, '')}/1.0 (shop app)` } }}
            style={{ position: 'absolute', left: t.x, top: t.y, width: TILE, height: TILE }} />
        ))}
        {!!w && pt && (
          <View pointerEvents="none" style={{ position: 'absolute', left: pt.x - left - 16, top: pt.y - top - 32 }}>
            <Ionicons name="home" size={18} color="#fff" style={st.homeDot} />
          </View>
        )}
        {!!w && (
          <View pointerEvents="none" style={[st.rider, { left: pr.x - left - 20, top: pr.y - top - 20 }]}>
            <Ionicons name="bicycle" size={22} color={colors.onBrand} />
          </View>
        )}
        <Text style={st.credit}>© OpenStreetMap</Text>
      </View>
      <View style={st.info}>
        <Ionicons name="navigate-circle" size={20} color={colors.success} />
        <Text style={st.infoText}>
          {km != null ? `Your rider is ${kmLabel(km)} away` : 'Your rider is on the way'} · updated {ago}
        </Text>
        <TouchableOpacity onPress={openMaps} hitSlop={8}><Text style={st.link}>Open map</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  map: { borderRadius: 12, overflow: 'hidden', backgroundColor: colors.background },
  rider: {
    position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 5,
  },
  homeDot: { backgroundColor: '#d93025', borderRadius: 16, padding: 7, overflow: 'hidden', borderWidth: 2, borderColor: '#fff' },
  credit: { position: 'absolute', right: 4, bottom: 2, fontSize: 9, color: '#333', backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 3 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  infoText: { flex: 1, color: colors.text, fontWeight: '700', fontSize: 13 },
  link: { color: colors.primary, fontWeight: '800', fontSize: 13 },
});
