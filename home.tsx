import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { theme } from './theme';

export default function Home() {
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.brand}>MEEi</Text>
      <Text style={s.sub}>Social, Live, Fun</Text>
      <View style={s.hero}>
        <Text style={s.heroTitle}>Welcome to MEEi</Text>
        <Text style={s.muted}>Your feed, chats and communities are here.</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingTop: 60, gap: 16 },
  brand: { color: theme.text, fontSize: 30, fontWeight: '900' },
  sub: { color: theme.muted, marginTop: -12 },
  hero: { backgroundColor: theme.panel, borderColor: theme.border, borderWidth: 1, borderRadius: 22, padding: 22, gap: 8 },
  heroTitle: { color: theme.text, fontSize: 22, fontWeight: '800' },
  muted: { color: theme.muted },
});
