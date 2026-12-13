import React, { useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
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
  withSpring,
  FadeIn,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
  appMD3Theme,
  MD3_COLORS,
  FLOATING_SHADOW,
  SOFT_SHADOW,
  SPRING_SNAPPY,
} from './src/theme/md3Theme';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { canAccessModule, type AppModuleId } from './src/types/models';
import { ScreenHeader, SpringPressable } from './src/components/MD3Components';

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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 45,
      retry: 1,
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

// ==================== SPRING TAB ITEM ====================
function FluidTabButton({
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
  const scale = useSharedValue(isFocused ? 1.05 : 1);
  const pillScale = useSharedValue(isFocused ? 1 : 0.6);
  const pillOpacity = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    scale.value = withSpring(isFocused ? 1.06 : 1, SPRING_SNAPPY);
    pillScale.value = withSpring(isFocused ? 1 : 0.7, SPRING_SNAPPY);
    pillOpacity.value = withSpring(isFocused ? 1 : 0, SPRING_SNAPPY);
  }, [isFocused, scale, pillScale, pillOpacity]);

  const iconWrapStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const pillBgStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    transform: [{ scaleX: pillScale.value }, { scaleY: pillScale.value }],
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
            size={24}
            color={isFocused ? '#FFFFFF' : '#64748B'}
          />
        </Animated.View>
      </View>
      <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function CustomFluidTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const metaMap: Record<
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
          const meta = metaMap[route.name] || metaMap.HoyTab;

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

// ==================== MANAGEMENT HUB SCREEN (TAB 4) ====================
function GestionHubScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();

  const navigateModule = (mod: AppModuleId) => {
    if (mod === 'inicio') navigation.navigate('HoyTab');
    else if (mod === 'agenda') navigation.navigate('AgendaTab');
    else if (mod === 'miembros') navigation.navigate('IglesiaTab');
    else navigation.navigate(mod);
  };

  const groups = [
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
          desc: 'Versión 2.6 Fluid Edition y soporte',
          icon: 'information-outline',
          color: '#475569',
          bg: '#F8FAFC',
        },
      ],
    },
  ];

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
        {groups.map((grp) => {
          const visible = grp.items.filter((i) => canAccessModule(user, i.id));
          if (visible.length === 0) return null;
          return (
            <View key={grp.section} style={{ marginBottom: 22 }}>
              <Text style={styles.hubSectionLabel}>{grp.section}</Text>
              <View style={[styles.hubGroupCard, SOFT_SHADOW]}>
                {visible.map((it, idx) => (
                  <SpringPressable
                    key={it.id}
                    haptic
                    scaleDown={0.98}
                    onPress={() => navigateModule(it.id)}
                  >
                    <View
                      style={[
                        styles.hubRow,
                        idx > 0 && styles.hubRowDivider,
                      ]}
                    >
                      <View style={[styles.hubIcon, { backgroundColor: it.bg }]}>
                        <MaterialCommunityIcons
                          name={it.icon as any}
                          size={24}
                          color={it.color}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.hubTitle}>{it.title}</Text>
                        <Text style={styles.hubDesc}>{it.desc}</Text>
                      </View>
                      <View style={styles.chevronCircle}>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={20}
                          color="#64748B"
                        />
                      </View>
                    </View>
                  </SpringPressable>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

// ==================== PERSISTENT MAIN TABS ====================
function MainTabsScreen({ navigation }: { navigation: any }) {
  const { user } = useAuth();
  const canAgenda = canAccessModule(user, 'agenda');
  const canMiembros = canAccessModule(user, 'miembros');

  const handleModuleNav = (mod: AppModuleId) => {
    if (mod === 'inicio') navigation.navigate('MainTabs', { screen: 'HoyTab' });
    else if (mod === 'agenda') navigation.navigate('MainTabs', { screen: 'AgendaTab' });
    else if (mod === 'miembros') navigation.navigate('MainTabs', { screen: 'IglesiaTab' });
    else navigation.navigate(mod);
  };

  return (
    <Tab.Navigator
      tabBar={(props) => <CustomFluidTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: true,
      }}
    >
      <Tab.Screen name="HoyTab">
        {() => (
          <SafeAreaView style={styles.screenSafe} edges={['top']}>
            <HomeScreen onNavigate={handleModuleNav} />
          </SafeAreaView>
        )}
      </Tab.Screen>

      {canAgenda && (
        <Tab.Screen name="AgendaTab">
          {() => (
            <SafeAreaView style={styles.screenSafe} edges={['top']}>
              <AgendaScreen onNavigate={handleModuleNav} />
            </SafeAreaView>
          )}
        </Tab.Screen>
      )}

      {canMiembros && (
        <Tab.Screen name="IglesiaTab">
          {() => (
            <SafeAreaView style={styles.screenSafe} edges={['top']}>
              <MembersScreen onNavigate={handleModuleNav} />
            </SafeAreaView>
          )}
        </Tab.Screen>
      )}

      <Tab.Screen name="GestionTab" component={GestionHubScreen} />
    </Tab.Navigator>
  );
}

// ==================== ROOT NAVIGATOR ====================
function RootNavigator() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return (
      <Animated.View entering={FadeIn.duration(220)} style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={MD3_COLORS.primary} />
        <Text style={styles.loadingText}>Preparando Planner Pastoral...</Text>
      </Animated.View>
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
          gestureEnabled: true,
          contentStyle: { backgroundColor: MD3_COLORS.background },
        }}
      >
        <Stack.Screen name="MainTabs" component={MainTabsScreen} />

        <Stack.Screen name="cartelera">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <CarteleraScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="cumpleaneros">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <BirthdaysScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="bautismos">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <BaptismsScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="equipo">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <TeamScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="finanzas">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <FinanceScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="eventos">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <EventsScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="usuarios">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <UsersScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="perfil">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <ProfileScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>

        <Stack.Screen name="info">
          {({ navigation }) => (
            <SafeAreaView style={styles.screenSafe} edges={['top', 'bottom']}>
              <AppInfoScreen onBack={() => navigation.goBack()} />
            </SafeAreaView>
          )}
        </Stack.Screen>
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
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: 28,
    paddingVertical: 8,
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
    width: 58,
    height: 34,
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
    borderRadius: 17,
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
    fontSize: 12.5,
    fontWeight: '800',
    color: MD3_COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 10,
    marginLeft: 4,
  },
  hubGroupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    overflow: 'hidden',
  },
  hubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 14,
  },
  hubRowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.045)',
  },
  hubIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  hubDesc: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  chevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F4F6FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
