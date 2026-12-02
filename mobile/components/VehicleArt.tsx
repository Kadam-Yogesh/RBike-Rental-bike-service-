import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useTheme } from './ui';
export function VehicleArt({ color, compact = false }: { color?: string; compact?: boolean }) {
  const c = useTheme();
  const body = color || c.primary;
  return <Svg width="100%" height={compact ? 100 : 155} viewBox="0 0 360 210" accessibilityLabel="Illustration of a scooter">
    <Ellipse cx="180" cy="177" rx="135" ry="9" fill={c.deep} opacity="0.12" />
    <Circle cx="91" cy="149" r="31" fill={c.deep} /><Circle cx="91" cy="149" r="17" fill={c.line} /><Circle cx="91" cy="149" r="7" fill={c.muted} />
    <Circle cx="275" cy="149" r="31" fill={c.deep} /><Circle cx="275" cy="149" r="17" fill={c.line} /><Circle cx="275" cy="149" r="7" fill={c.muted} />
    <Path d="M60 137 Q65 99 108 95 L151 95 Q163 100 163 129 L222 129 L244 67 L268 68 L283 130 L255 133 Q250 114 238 115 L224 151 L133 151 Q124 115 91 118 Z" fill={body} />
    <Path d="M158 130 L211 130 L235 79 L248 81 L228 148 L163 148Z" fill={c.deep} opacity="0.12" />
    <Path d="M239 70 L233 50 L261 49 L267 70" fill={body} /><Rect x="242" y="52" width="17" height="12" rx="5" fill={c.card} />
    <Path d="M250 49 L245 35 L228 35" stroke={c.deep} strokeWidth="5" strokeLinecap="round" fill="none" /><Path d="M259 49 L276 31" stroke={c.deep} strokeWidth="3" fill="none" /><Ellipse cx="280" cy="28" rx="12" ry="6" fill={c.deep} />
    <Rect x="86" y="83" width="78" height="15" rx="7" fill={c.deep} /><Path d="M73 112 Q110 97 137 114" stroke={c.card} opacity="0.5" strokeWidth="3" fill="none" />
    <Rect x="61" y="114" width="10" height="9" rx="2" fill={c.warning} /><Path d="M173 151 L168 165" stroke={c.deep} strokeWidth="4" strokeLinecap="round" />
  </Svg>;
}
