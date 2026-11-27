import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
export function VehicleArt({ color = '#16A34A', compact = false }: { color?: string; compact?: boolean }) {
  return <Svg width="100%" height={compact ? 100 : 155} viewBox="0 0 360 210" accessibilityLabel="Illustration of a scooter">
    <Ellipse cx="180" cy="177" rx="135" ry="9" fill="#111827" opacity="0.06" />
    <Circle cx="91" cy="149" r="31" fill="#1E293B" /><Circle cx="91" cy="149" r="17" fill="#CBD5E1" /><Circle cx="91" cy="149" r="7" fill="#64748B" />
    <Circle cx="275" cy="149" r="31" fill="#1E293B" /><Circle cx="275" cy="149" r="17" fill="#CBD5E1" /><Circle cx="275" cy="149" r="7" fill="#64748B" />
    <Path d="M60 137 Q65 99 108 95 L151 95 Q163 100 163 129 L222 129 L244 67 L268 68 L283 130 L255 133 Q250 114 238 115 L224 151 L133 151 Q124 115 91 118 Z" fill={color} />
    <Path d="M158 130 L211 130 L235 79 L248 81 L228 148 L163 148Z" fill="#0F172A" opacity="0.12" />
    <Path d="M239 70 L233 50 L261 49 L267 70" fill={color} /><Rect x="242" y="52" width="17" height="12" rx="5" fill="#F8FAFC" />
    <Path d="M250 49 L245 35 L228 35" stroke="#334155" strokeWidth="5" strokeLinecap="round" fill="none" /><Path d="M259 49 L276 31" stroke="#334155" strokeWidth="3" fill="none" /><Ellipse cx="280" cy="28" rx="12" ry="6" fill="#334155" />
    <Rect x="86" y="83" width="78" height="15" rx="7" fill="#1E293B" /><Path d="M73 112 Q110 97 137 114" stroke="#FFF" opacity="0.5" strokeWidth="3" fill="none" />
    <Rect x="61" y="114" width="10" height="9" rx="2" fill="#FB923C" /><Path d="M173 151 L168 165" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
  </Svg>;
}
