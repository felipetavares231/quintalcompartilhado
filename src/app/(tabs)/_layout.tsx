import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Shadow } from '@/constants/theme';
import { useAuth } from '@/context/auth';

export default function TabsLayout() {
  const { session } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.border, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: Colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Mapa', tabBarIcon: ({ color, size }) => <Ionicons name="map-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="trocas"
        options={{ title: 'Trocas', tabBarIcon: ({ color, size }) => <Ionicons name="swap-horizontal" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="novo"
        options={{
          title: '',
          tabBarAccessibilityLabel: 'Anunciar fruta',
          tabBarButton: () => (
            <View style={styles.maisContainer}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Anunciar fruta"
                onPress={() => router.push(session ? '/anunciar' : '/login')}
                style={({ pressed }) => [styles.mais, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
                <Ionicons name="add" size={32} color={Colors.white} />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="conversas"
        options={{ title: 'Conversas', tabBarIcon: ({ color, size }) => <Ionicons name="chatbubble-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color as string} size={size} /> }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  maisContainer: { flex: 1, alignItems: 'center' },
  mais: {
    width: 58,
    height: 58,
    borderRadius: 29,
    marginTop: -22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: Colors.background,
    ...Shadow.card,
  },
});
