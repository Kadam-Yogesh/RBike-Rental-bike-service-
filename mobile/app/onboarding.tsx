import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Page, Button, Row, Txt, useTheme, SplitPane } from '@/components/ui';
import { VehicleArt } from '@/components/VehicleArt';
import { useResponsive } from '@/hooks/useResponsive';

const slides = [
  { eyebrow: '01 / YOUR EVERYDAY, REIMAGINED', title: 'Go your own way.', body: 'From a quick errand to a weekend escape. Find a bike that fits your plans.' },
  { eyebrow: '02 / GOOD COMPANY, GREAT JOURNEYS', title: 'Same route.\nNew possibilities.', body: 'Find people going your way. Share the journey, and make your commute count.' },
  { eyebrow: '03 / TURN YOUR KEYS INTO OPPORTUNITY', title: 'Ride. Share.\nEarn a little more.', body: 'Apply to become an owner or captain. Manage your bikes and opportunities in one place.' },
];

export default function Onboarding() {
  const [index, setIndex] = useState(0);
  const c = useTheme();
  const r = useResponsive();
  const slide = slides[index]!;

  return (
    <Page back={false}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt size={30} weight="display">RBiKe.</Txt>
        <Button title="Skip" variant="ghost" onPress={() => router.replace('/')} />
      </Row>
      <SplitPane
        minBreakpoint="medium"
        leftFlex={1}
        rightFlex={1.1}
        left={
          <View style={{ minHeight: r.isCompact ? 260 : 340, justifyContent: 'center', backgroundColor: c.soft, borderRadius: 32, padding: 20 }}>
            <VehicleArt color={index === 1 ? c.muted : c.primary} />
          </View>
        }
        right={
          <View style={{ gap: 16, justifyContent: 'center' }}>
            <Txt size={10} weight="bold" color={c.deep} style={{ letterSpacing: 2 }}>{slide.eyebrow}</Txt>
            <Txt size={r.isCompact ? 34 : 42} weight="display">{slide.title}</Txt>
            <Txt size={16} color={c.muted}>{slide.body}</Txt>
            <Row style={{ marginVertical: 12 }}>
              {slides.map((_, i) => (
                <View key={i} style={{ width: i === index ? 28 : 7, height: 7, borderRadius: 5, backgroundColor: i === index ? c.primary : c.line }} />
              ))}
            </Row>
            <Button title={index === 2 ? 'Let’s get started' : 'Continue'} icon="arrow-right" onPress={() => index === 2 ? router.replace('/auth') : setIndex(index + 1)} />
            <Button title="Explore RBiKe first" variant="ghost" onPress={() => router.replace('/')} />
          </View>
        }
      />
    </Page>
  );
}
