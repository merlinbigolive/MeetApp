import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

type Props = { size: number };

/** Hand-built, dependency-free MEEi kitten mascot. All artwork is native vector-like UI. */
export default function MemU({ size }: Props) {
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(1900),
      Animated.timing(wave, { toValue: -1, duration: 150, useNativeDriver: true }),
      Animated.timing(wave, { toValue: 1, duration: 150, useNativeDriver: true }),
      Animated.timing(wave, { toValue: -1, duration: 150, useNativeDriver: true }),
      Animated.timing(wave, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.delay(1400),
    ]));
    loop.start();
    return () => loop.stop();
  }, [wave]);
  const waveRotation = wave.interpolate({ inputRange: [-1, 1], outputRange: ['-28deg', '28deg'] });
  return (
    <View style={[styles.stage, { width: size, height: size * 1.245 }]}>
      <View style={[styles.tail, { width: size * 0.23, height: size * 0.34, borderRadius: size * 0.2, left: size * 0.69, top: size * 0.58 }]} />
      <View style={[styles.body, { width: size * 0.76, height: size * 0.48, left: size * 0.12, top: size * 0.69, borderRadius: size * 0.27 }]} />
      <View style={[styles.hoodOpening, { width: size * 0.38, height: size * 0.19, left: size * 0.31, top: size * 0.73, borderRadius: size * 0.2 }]} />
      <View style={[styles.logoMark, { top: size * 0.91, left: size * 0.39 }]}>
        <Text style={[styles.logo, { fontSize: size * 0.075 }]}>MeMu</Text>
      </View>
      <View style={[styles.paw, { left: size * 0.17, top: size * 1.04, width: size * 0.19, height: size * 0.12, borderRadius: size * 0.1 }]} />
      <Animated.View style={[styles.wavePaw, { right: size * 0.035, top: size * 0.66, width: size * 0.17, height: size * 0.2, borderRadius: size * 0.12, transform: [{ rotate: waveRotation }] }]}>
        <View style={styles.waveHand} />
      </Animated.View>

      <View style={[styles.ear, { left: size * 0.12, top: size * 0.015, width: size * 0.28, height: size * 0.34, transform: [{ rotate: '-17deg' }] }]}>
        <View style={styles.innerEar} />
      </View>
      <View style={[styles.ear, { right: size * 0.12, top: size * 0.015, width: size * 0.28, height: size * 0.34, transform: [{ rotate: '17deg' }] }]}>
        <View style={styles.innerEar} />
      </View>
      <View style={[styles.head, { width: size * 0.88, height: size * 0.78, left: size * 0.06, top: size * 0.13, borderRadius: size * 0.42 }]}>
        <View style={[styles.foreheadShine, { width: size * 0.36, height: size * 0.11, left: size * 0.18, top: size * 0.075, borderRadius: size * 0.1 }]} />
        <View style={[styles.eye, { left: '23%', top: '43%' }]}><View style={styles.pupilShine} /></View>
        <View style={[styles.eye, { right: '23%', top: '43%' }]}><View style={styles.pupilShine} /></View>
        <View style={[styles.cheek, { left: '11%', top: '64%' }]} />
        <View style={[styles.cheek, { right: '11%', top: '64%' }]} />
        <View style={styles.muzzle}>
          <View style={styles.nose} />
          <View style={styles.mouthLeft} />
          <View style={styles.mouthRight} />
        </View>
        <View style={[styles.whisker, { left: '5%', top: '67%', transform: [{ rotate: '8deg' }] }]} />
        <View style={[styles.whisker, { left: '5%', top: '73%', transform: [{ rotate: '-8deg' }] }]} />
        <View style={[styles.whisker, { right: '5%', top: '67%', transform: [{ rotate: '-8deg' }] }]} />
        <View style={[styles.whisker, { right: '5%', top: '73%', transform: [{ rotate: '8deg' }] }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'relative', alignItems: 'center' },
  tail: { position: 'absolute', backgroundColor: '#F1D7C4', borderWidth: 5, borderColor: '#D8B9A4', transform: [{ rotate: '35deg' }] },
  body: { position: 'absolute', backgroundColor: '#171D25', borderWidth: 3, borderColor: '#0C1118', shadowColor: '#101820', shadowOpacity: 0.25, shadowRadius: 10, elevation: 7 },
  hoodOpening: { position: 'absolute', backgroundColor: '#303B43', borderWidth: 3, borderColor: '#0D141B' },
  logoMark: { position: 'absolute', alignItems: 'center' },
  logo: { color: '#8BEA39', fontWeight: '900', letterSpacing: 1.2 },
  paw: { position: 'absolute', backgroundColor: '#F2D9C8', borderWidth: 3, borderColor: '#D7B9A6' },
  wavePaw: { position: 'absolute', zIndex: 4, backgroundColor: '#171D25', borderWidth: 3, borderColor: '#0C1118', alignItems: 'center', justifyContent: 'center' },
  waveHand: { width: '70%', height: '66%', backgroundColor: '#F2D9C8', borderRadius: 30, borderWidth: 2, borderColor: '#D7B9A6' },
  ear: { position: 'absolute', zIndex: 1, backgroundColor: '#F3DCCB', borderWidth: 4, borderColor: '#D8BBA8', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, alignItems: 'center', justifyContent: 'center' },
  innerEar: { width: '55%', height: '62%', marginTop: '17%', backgroundColor: '#F49AAE', borderRadius: 30, opacity: 0.9 },
  head: { position: 'absolute', zIndex: 2, backgroundColor: '#F5E1D2', borderWidth: 4, borderColor: '#DCC1AF', shadowColor: '#7B5541', shadowOpacity: 0.22, shadowRadius: 9, elevation: 8 },
  foreheadShine: { position: 'absolute', backgroundColor: '#FFF5ED', opacity: 0.8 },
  eye: { position: 'absolute', width: '21%', height: '31%', borderRadius: 30, backgroundColor: '#087DDA', borderWidth: 2, borderColor: '#0754A0', overflow: 'hidden', shadowColor: '#28A9FF', shadowOpacity: 0.75, shadowRadius: 7, elevation: 5 },
  pupilShine: { position: 'absolute', width: '42%', height: '35%', left: '14%', top: '10%', borderRadius: 20, backgroundColor: '#FFFFFF' },
  cheek: { position: 'absolute', width: '22%', height: '10%', borderRadius: 30, backgroundColor: '#F58EA2', opacity: 0.78 },
  muzzle: { position: 'absolute', left: '38%', top: '66%', width: '24%', height: '22%', alignItems: 'center' },
  nose: { width: '19%', height: '17%', backgroundColor: '#FF8FAE', borderRadius: 7, transform: [{ rotate: '45deg' }], marginTop: 2, shadowColor: '#FF6F9B', shadowOpacity: 0.45, shadowRadius: 2, elevation: 2 },
  mouthLeft: { position: 'absolute', top: '28%', left: '25%', width: '28%', height: '30%', borderBottomWidth: 2.5, borderRightWidth: 2, borderColor: '#754A45', borderBottomRightRadius: 12 },
  mouthRight: { position: 'absolute', top: '28%', right: '25%', width: '28%', height: '30%', borderBottomWidth: 2.5, borderLeftWidth: 2, borderColor: '#754A45', borderBottomLeftRadius: 12 },
  whisker: { position: 'absolute', width: '20%', height: 1.5, backgroundColor: '#B99583' },
});
