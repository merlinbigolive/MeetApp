import React from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

type Props = {
  onPlayLudo: () => void;
  onPlayChess: () => void;
};

export default function GamesScreen({ onPlayLudo, onPlayChess }: Props) {
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>MEEi Games</Text>
            <Text style={styles.subtitle}>Play together. Keep it friendly.</Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="game-controller-outline" size={23} color="#A8D8FF" />
          </View>
        </View>

        <View style={styles.notice}>
          <Ionicons name="shield-checkmark-outline" size={17} color="#8BD7B5" />
          <Text style={styles.noticeText}>Free to play · No Diamonds · No betting · No voice calls</Text>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Choose a game</Text>
          <Text style={styles.sectionHint}>Two games, one place</Text>
        </View>

        <View style={styles.gameCard}>
          <View style={[styles.art, styles.ludoArt]}>
            <View style={styles.ludoGrid}>
              <View style={[styles.ludoCell, { backgroundColor: '#FF647C' }]} />
              <View style={[styles.ludoCell, { backgroundColor: '#F5F7FC' }]} />
              <View style={[styles.ludoCell, { backgroundColor: '#F5C85B' }]} />
              <View style={[styles.ludoCell, { backgroundColor: '#F5F7FC' }]} />
              <View style={[styles.ludoCenter]}><Ionicons name="grid-outline" size={31} color="#172033" /></View>
              <View style={[styles.ludoCell, { backgroundColor: '#F5F7FC' }]} />
              <View style={[styles.ludoCell, { backgroundColor: '#65D6A3' }]} />
              <View style={[styles.ludoCell, { backgroundColor: '#F5F7FC' }]} />
              <View style={[styles.ludoCell, { backgroundColor: '#68A9FF' }]} />
            </View>
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.gameTitle}>Ludo</Text>
              <Text style={styles.freeTag}>FREE</Text>
            </View>
            <Text style={styles.description}>Bring four players together for a classic Ludo match.</Text>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}><Ionicons name="people-outline" size={15} color="#A8B7CC" /><Text style={styles.metaText}>4 players</Text></View>
              <View style={styles.metaItem}><Ionicons name="chatbubble-ellipses-outline" size={15} color="#A8B7CC" /><Text style={styles.metaText}>Text chat</Text></View>
            </View>
            <Pressable accessibilityRole="button" onPress={onPlayLudo} style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}>
              <Text style={styles.playText}>Play Now</Text><Ionicons name="arrow-forward" size={17} color="#07111E" />
            </Pressable>
          </View>
        </View>

        <View style={styles.gameCard}>
          <View style={[styles.art, styles.chessArt]}>
            <View style={styles.chessBoard}>
              {Array.from({ length: 16 }, (_, i) => (
                <View key={i} style={[styles.chessSquare, (Math.floor(i / 4) + i % 4) % 2 === 0 ? styles.chessLight : styles.chessDark]}>
                  {i === 1 || i === 2 ? <Text style={{ fontSize: 24, color: "#182337", fontWeight: "900" }}>♞</Text> : null}
                  {i === 13 || i === 14 ? <Text style={{ fontSize: 23, color: "#E9F1FF", fontWeight: "900" }}>♟</Text> : null}
                </View>
              ))}
            </View>
          </View>
          <View style={styles.cardBody}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.gameTitle}>Chess</Text>
              <Text style={styles.freeTag}>FREE</Text>
            </View>
            <Text style={styles.description}>Challenge one opponent in a focused game of strategy.</Text>
            <View style={styles.metaRow}>
              <View style={styles.metaItem}><Ionicons name="people-outline" size={15} color="#A8B7CC" /><Text style={styles.metaText}>2 players</Text></View>
              <View style={styles.metaItem}><Ionicons name="chatbubble-ellipses-outline" size={15} color="#A8B7CC" /><Text style={styles.metaText}>Text chat</Text></View>
            </View>
            <Pressable accessibilityRole="button" onPress={onPlayChess} style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}>
              <Text style={styles.playText}>Play Now</Text><Ionicons name="arrow-forward" size={17} color="#07111E" />
            </Pressable>
          </View>
        </View>

        <View style={styles.footer}>
          <Ionicons name="information-circle-outline" size={17} color="#8FA3BD" />
          <Text style={styles.footerText}>Online matchmaking and live rooms will activate after the secure game backend is connected. No fake opponents or demo matches.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0D14' },
  content: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 28, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  title: { color: '#F4F7FC', fontSize: 25, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: '#9BA9BD', fontSize: 12, marginTop: 5 },
  headerIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: '#152235', borderWidth: 1, borderColor: '#263D58', alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 13, backgroundColor: '#10221F', borderWidth: 1, borderColor: '#24473F' },
  noticeText: { color: '#B9D8CE', fontSize: 11, fontWeight: '700', flexShrink: 1 },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 3 },
  sectionTitle: { color: '#F4F7FC', fontSize: 17, fontWeight: '900' },
  sectionHint: { color: '#8593A8', fontSize: 11 },
  gameCard: { overflow: 'hidden', borderRadius: 20, backgroundColor: '#121925', borderWidth: 1, borderColor: '#263246' },
  art: { height: 148, alignItems: 'center', justifyContent: 'center' },
  ludoArt: { backgroundColor: '#192337' },
  ludoGrid: { width: 114, height: 114, borderRadius: 14, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', borderWidth: 3, borderColor: '#E8EEF8' },
  ludoCell: { width: '33.333%', height: '33.333%' },
  ludoCenter: { position: 'absolute', width: 38, height: 38, borderRadius: 12, backgroundColor: '#E8EEF8', top: 35, left: 35, alignItems: 'center', justifyContent: 'center' },
  chessArt: { backgroundColor: '#1D2939' },
  chessBoard: { width: 116, height: 116, flexDirection: 'row', flexWrap: 'wrap', borderWidth: 2, borderColor: '#E7EDF7', borderRadius: 5, overflow: 'hidden' },
  chessSquare: { width: '25%', height: '25%', alignItems: 'center', justifyContent: 'center' },
  chessLight: { backgroundColor: '#DCE6F3' },
  chessDark: { backgroundColor: '#66809D' },
  cardBody: { padding: 16, gap: 10 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gameTitle: { color: '#F4F7FC', fontSize: 20, fontWeight: '900' },
  freeTag: { color: '#9CE5C5', fontSize: 10, fontWeight: '900', letterSpacing: 1, backgroundColor: '#17372F', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  description: { color: '#A8B7CC', fontSize: 12, lineHeight: 18 },
  metaRow: { flexDirection: 'row', gap: 18, marginTop: 1 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: '#A8B7CC', fontSize: 11, fontWeight: '600' },
  playButton: { marginTop: 5, minHeight: 46, borderRadius: 13, backgroundColor: '#A8D8FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  playText: { color: '#07111E', fontSize: 13, fontWeight: '900' },
  footer: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 4, paddingTop: 3 },
  footerText: { flex: 1, color: '#8FA3BD', fontSize: 11, lineHeight: 17 },
});
