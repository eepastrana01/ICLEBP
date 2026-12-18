import React, { useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  NavigationContainer,
  DefaultTheme as NavDefaultTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { PaperProvider, Text, ActivityIndicator } from 'react-native-paper';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import api from './src/lib/api';
import {
  appMD3Theme,
  MD3_COLORS,
  FLOATING_SHADOW,
  SOFT_SHADOW,
} from './src/theme/md3Theme';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { canAccessModule, type AppModuleId } from './src/types/models';
import { ScreenHeader } from './src/components/MD3Components';

import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import AgendaScreen from './src/screens/AgendaScreen';
import CarteleraScreen from './src/screens/CarteleraScreen';
import MembersScreen from './src/screens/MembersScreen';
import BirthdaysScreen from './src/screens/BirthdaysScreen';
import BaptismsScreen from './src/screens/BaptismsScreen';
import TeamScreen from './src/screens/TeamScreen';
import FinanceScreen from './src/screens/FinanceScreen';
import EventsScreen from './src/screens/EventsScreen';
import UsersScreen from './src/screens/UsersScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AppInfoScreen from './src/screens/AppInfoScreen';

const QUERY_CACHE_STORAGE_KEY = '@iclebp_fast_cache_v27';
const PERSISTED_KEYS = new Set([
  'actividades',
  'miembros',
  'finanzas',
  'eventos',
  'bautismos',
  'equipo',
]);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 3, // 3 minutes instant memory freshness
      gcTime: 1000 * 60 * 60 * 24, // 24 hours retention
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const navTheme = {
  ...NavDefaultTheme,
  colors: {
    ...NavDefaultTheme.colors,
    background: MD3_COLORS.background,
    card: '#FFFFFF',
    text: MD3_COLORS.onSurface,
    border: 'transparent',
  },
};

// ==================== FAST TAB ITEM ====================
const FluidTabButton = React.memo(function FluidTabButton({
  label,
  iconActive,
  iconInactive,
  isFocused,
  onPress,
}: {
  label: string;
  iconActive: string;
  iconInactive: string;
  isFocused: boolean;
  onPress: () => void;
}) {
  const progress = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(isFocused ? 1 : 0, {
      duration: 160,
      easing: Easing.out(Easing.cubic),
    });
  }, [isFocused, progress]);

  const iconWrapStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + progress.value * 0.05 }],
  }));

  const pillBgStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.78 + progress.value * 0.22 }],
  }));

  return (
    <Pressable
      onPress={() => {
        if (!isFocused) {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress();
      }}
      style={styles.tabBtn}
    >
      <View style={styles.tabIconContainer}>
        <Animated.View style={[styles.tabActivePill, pillBgStyle]} />
        <Animated.View style={iconWrapStyle}>
          <MaterialCommunityIcons
            name={(isFocused ? iconActive : iconInactive) as any}
            size={23}
            color={isFocused ? '#FFFFFF' : '#64748B'}
          />
        </Animated.View>
      </View>
      <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
});

const TAB_META_MAP: Record<
  string,
  { label: string; active: string; inactive: string }
> = {
  HoyTab: {
    label: 'Hoy',
    active: 'home-variant',
    inactive: 'home-variant-outline',
  },
  AgendaTab: {
    label: 'Agenda',
    active: 'calendar-check',
    inactive: 'calendar-check-outline',
  },
  IglesiaTab: {
    label: 'Iglesia',
    active: 'account-group',
    inactive: 'account-group-outline',
  },
  GestionTab: {
    label: 'Gestión',
    active: 'view-grid',
    inactive: 'view-grid-outline',
  },
};

function CustomFluidTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.floatingDockWrap,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View style={[styles.floatingDock, FLOATING_SHADOW]}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_META_MAP[route.name] || TAB_META_MAP.HoyTab;

          return (
            <FluidTabButton
              key={route.key}
              label={meta.label}
              iconActive={meta.active}
              iconInactive={meta.inactive}
              isFocused={isFocused}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

// ==================== STABLE TAB SCREEN WRAPPERS ====================
function useModuleNavigator(navigation: any) {
  return useCallback(
    (mod: AppModuleId) => {
      if (mod === 'inicio') navigation.navigate('HoyTab');
      else if (mod === 'agenda') navigation.navigate('AgendaTab');
      else if (mod === 'miembros') navigation.navigate('IglesiaTab');
      else navigation.navigate(mod);
    },
    [navigation]
  );
}

function HoyTabScreen({ navigation }: { navigation: any }) {
  const handleNav = useModuleNavigator(navigation);
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top']}>
      <HomeScreen onNavigate={handleNav} />
    </SafeAreaView>
  );
}

function AgendaTabScreen({ navigation }: { navigation: any }) {
  const handleNav = useModuleNavigator(navigation);
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top']}>
      <AgendaScreen onNavigate={handleNav} />
    </SafeAreaView>
  );
}

function IglesiaTabScreen({ navigation }: { navigation: any }) {
  const handleNav = useModuleNavigator(navigation);
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top']}>
      <MembersScreen onNavigate={handleNav} />
    </SafeAreaView>
  );
}

// ==================== MANAGEMENT HUB SCREEN (TAB 4) ====================
const HUB_GROUPS = [
  {
    section: 'Administración y Finanzas',
    items: [
      {
        id: 'finanzas' as AppModuleId,
        title: 'Tesorería y Finanzas',
        desc: 'Ingresos, egresos, balance y talonarios',
        icon: 'wallet-outline',
        color: '#059669',
        bg: '#ECFDF5',
      },
      {
        id: 'eventos' as AppModuleId,
        title: 'Rifas y Actividades',
        desc: 'Control de boletos, pagos y entregas',
        icon: 'ticket-confirmation-outline',
        color: '#D97706',
        bg: '#FFFBEB',
      },
    ],
  },
  {
    section: 'Ministerio y Documentos Oficiales',
    items: [
      {
        id: 'cartelera' as AppModuleId,
        title: 'Cartelera Mensual PDF',
        desc: 'Boletín visual listo para compartir o imprimir',
        icon: 'bulletin-board',
        color: '#1D4ED8',
        bg: '#EFF6FF',
      },
      {
        id: 'bautismos' as AppModuleId,
        title: 'Fe de Bautismo',
        desc: 'Actas sacramentales y certificados PDF',
        icon: 'script-text-outline',
        color: '#0284C7',
        bg: '#F0F9FF',
      },
      {
        id: 'cumpleaneros' as AppModuleId,
        title: 'Cumpleañeros del Mes',
        desc: 'Felicitaciones por WhatsApp y directorio',
        icon: 'cake-variant-outline',
        color: '#E11D48',
        bg: '#FFF1F2',
      },
      {
        id: 'equipo' as AppModuleId,
        title: 'Equipo Pastoral',
        desc: 'Liderazgo, directiva y ministerios',
        icon: 'shield-account-outline',
        color: '#7C3AED',
        bg: '#F5F3FF',
      },
    ],
  },
  {
    section: 'Sistema y Cuenta Personal',
    items: [
      {
        id: 'usuarios' as AppModuleId,
        title: 'Usuarios y Permisos',
        desc: 'Gestión de accesos por rol ministerial',
        icon: 'account-key-outline',
        color: '#BE123C',
        bg: '#FFF1F2',
      },
      {
        id: 'perfil' as AppModuleId,
        title: 'Mi Perfil y Seguridad',
        desc: 'Datos de contacto, contraseña y sesión',
        icon: 'account-circle-outline',
        color: '#0F172A',
        bg: '#F1F5F9',
      },
      {
        id: 'info' as AppModuleId,
        title: 'Acerca de la App',
        desc: 'Versión 2.7 Fluid Turbo y soporte',
        icon: 'information-outline',
        color: '#475569',
        bg: '#F8FAFC',
      },
    ],
  },
];

function GestionHubScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const navigateModule = useModuleNavigator(navigation);

  return (
    <SafeAreaView style={styles.screenSafe} edges={['top']}>
      <ScreenHeader
        title="Centro de Gestión"
        subtitle="Todos los módulos y herramientas oficiales"
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {HUB_GROUPS.map((grp) => {
          const visible = grp.items.filter((i) => canAccessModule(user, i.id));
          if (visible.length === 0) return null;
          return (
            <View key={grp.section} style={{ marginBottom: 20 }}>
              <Text style={styles.hubSectionLabel}>{grp.section}</Text>
              <View style={[styles.hubGroupCard, SOFT_SHADOW]}>
                {visible.map((it, idx) => (
                  <Pressable
                    key={it.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      navigateModule(it.id);
                    }}
                    style={({ pressed }) => [
                      styles.hubRow,
                      idx > 0 && styles.hubRowDivider,
                      pressed && { backgroundColor: '#F8FAFC' },
                    ]}
                  >
                    <View style={[styles.hubIcon, { backgroundColor: it.bg }]}>
                      <MaterialCommunityIcons
                        name={it.icon as any}
                        size={24}
                        color={it.color}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.hubTitle} numberOfLines={1}>
                        {it.title}
                      </Text>
                      <Text style={styles.hubDesc} numberOfLines={1}>
                        {it.desc}
                      </Text>
                    </View>
                    <View style={styles.chevronCircle}>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color="#64748B"
                      />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

// ==================== STABLE STACK SCREEN WRAPPERS ====================
function CarteleraStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <CarteleraScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function BirthdaysStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <BirthdaysScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function BaptismsStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <BaptismsScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function TeamStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <TeamScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function FinanceStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <FinanceScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function EventsStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <EventsScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function UsersStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <UsersScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function ProfileStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <ProfileScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

function InfoStackScreen({ navigation }: { navigation: any }) {
  return (
    <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
      <AppInfoScreen onBack={() => navigation.goBack()} />
    </SafeAreaView>
  );
}

// ==================== PERSISTENT MAIN TABS (0ms SWITCHING) ====================
function MainTabsScreen() {
  const { user } = useAuth();
  const canAgenda = canAccessModule(user, 'agenda');
  const canMiembros = canAccessModule(user, 'miembros');

  return (
    <Tab.Navigator
      tabBar={(props) => <CustomFluidTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: false, // Pre-mounts main tabs so switching is 0ms instantaneous
      }}
    >
      <Tab.Screen name="HoyTab" component={HoyTabScreen} />
      {canAgenda && <Tab.Screen name="AgendaTab" component={AgendaTabScreen} />}
      {canMiembros && <Tab.Screen name="IglesiaTab" component={IglesiaTabScreen} />}
      <Tab.Screen name="GestionTab" component={GestionHubScreen} />
    </Tab.Navigator>
  );
}

// ==================== PERSISTENT CACHE + BACKGROUND PREFETCHER ====================
function useFastDataWarmup() {
  const { user } = useAuth();

  // 1. Hydrate cached queries from disk on mount + persist updates silently
  useEffect(() => {
    let saveTimer: ReturnType<typeof setTimeout> | null = null;

    (async () => {
      try {
        const raw = await AsyncStorage.getItem(QUERY_CACHE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, any>;
          for (const key of Object.keys(parsed)) {
            if (PERSISTED_KEYS.has(key) && parsed[key] !== undefined) {
              queryClient.setQueryData([key], parsed[key]);
            }
          }
        }
      } catch {}
    })();

    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'success') return;
      const rootKey = event.query.queryKey[0];
      if (typeof rootKey !== 'string' || !PERSISTED_KEYS.has(rootKey)) return;

      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        try {
          const snapshot: Record<string, any> = {};
          for (const k of PERSISTED_KEYS) {
            const val = queryClient.getQueryData([k]);
            if (val !== undefined) snapshot[k] = val;
          }
          await AsyncStorage.setItem(
            QUERY_CACHE_STORAGE_KEY,
            JSON.stringify(snapshot)
          );
        } catch {}
      }, 900);
    });

    return () => {
      if (saveTimer) clearTimeout(saveTimer);
      unsubscribe();
    };
  }, []);

  // 2. Prefetch permitted core modules in background right after login/restore
  useEffect(() => {
    if (!user) return;

    const tasks: Array<Promise<unknown>> = [];
    if (canAccessModule(user, 'agenda')) {
      tasks.push(
        queryClient.prefetchQuery({
          queryKey: ['actividades'],
          queryFn: async () => (await api.get('/actividades')).data,
        })
      );
    }
    if (canAccessModule(user, 'miembros')) {
      tasks.push(
        queryClient.prefetchQuery({
          queryKey: ['miembros'],
          queryFn: async () => (await api.get('/miembros')).data,
        })
      );
    }
    if (canAccessModule(user, 'finanzas')) {
      tasks.push(
        queryClient.prefetchQuery({
          queryKey: ['finanzas'],
          queryFn: async () => (await api.get('/finanzas/datos')).data,
        })
      );
    }
    if (canAccessModule(user, 'eventos')) {
      tasks.push(
        queryClient.prefetchQuery({
          queryKey: ['eventos'],
          queryFn: async () => (await api.get('/eventos')).data,
        })
      );
    }
    if (canAccessModule(user, 'equipo')) {
      tasks.push(
        queryClient.prefetchQuery({
          queryKey: ['equipo'],
          queryFn: async () => (await api.get('/equipo')).data,
        })
      );
    }

    Promise.allSettled(tasks).catch(() => {});
  }, [user]);
}

// ==================== ROOT NAVIGATOR ====================
function RootNavigator() {
  const { user, initializing } = useAuth();
  useFastDataWarmup();

  if (initializing) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={MD3_COLORS.primary} />
        <Text style={styles.loadingText}>Iniciando Planner Pastoral...</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: Platform.OS === 'android' ? 'slide_from_right' : 'default',
          animationDuration: 185,
          gestureEnabled: true,
          contentStyle: { backgroundColor: MD3_COLORS.background },
        }}
      >
        <Stack.Screen name="MainTabs" component={MainTabsScreen} />
        <Stack.Screen name="cartelera" component={CarteleraStackScreen} />
        <Stack.Screen name="cumpleaneros" component={BirthdaysStackScreen} />
        <Stack.Screen name="bautismos" component={BaptismsStackScreen} />
        <Stack.Screen name="equipo" component={TeamStackScreen} />
        <Stack.Screen name="finanzas" component={FinanceStackScreen} />
        <Stack.Screen name="eventos" component={EventsStackScreen} />
        <Stack.Screen name="usuarios" component={UsersStackScreen} />
        <Stack.Screen name="perfil" component={ProfileStackScreen} />
        <Stack.Screen name="info" component={InfoStackScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PaperProvider theme={appMD3Theme}>
            <AuthProvider>
              <StatusBar style="dark" />
              <RootNavigator />
            </AuthProvider>
          </PaperProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screenSafe: {
    flex: 1,
    backgroundColor: MD3_COLORS.background,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: MD3_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
  floatingDockWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  floatingDock: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  tabIconContainer: {
    width: 56,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 3,
  },
  tabActivePill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: MD3_COLORS.primary,
    borderRadius: 16,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  tabLabelActive: {
    color: MD3_COLORS.onSurface,
    fontWeight: '900',
  },
  hubSectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MD3_COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 9,
    marginLeft: 4,
  },
  hubGroupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    overflow: 'hidden',
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 13,
  },
  hubRowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.05)',
  },
  hubIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  hubDesc: {
    fontSize: 12.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  chevronCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F4F6FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
