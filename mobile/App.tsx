import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  BackHandler,
  ScrollView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  PaperProvider,
  Text,
  TouchableRipple,
  ActivityIndicator,
} from 'react-native-paper';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { appMD3Theme, MD3_COLORS } from './src/theme/md3Theme';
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

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

type NavTab = 'inicio' | 'agenda' | 'miembros' | 'mas';

function MoreMenuScreen({ onNavigate }: { onNavigate: (mod: AppModuleId) => void }) {
  const { user } = useAuth();

  const items: Array<{
    id: AppModuleId;
    title: string;
    desc: string;
    icon: string;
    color: string;
    bg: string;
  }> = [
    {
      id: 'finanzas',
      title: 'Finanzas y Tesorería',
      desc: 'Ingresos, egresos, balance y talonarios',
      icon: 'wallet',
      color: '#047857',
      bg: '#ECFDF5',
    },
    {
      id: 'eventos',
      title: 'Rifas y Eventos',
      desc: 'Control de boletos, pagos y entregas',
      icon: 'ticket-confirmation',
      color: '#B45309',
      bg: '#FFFBEB',
    },
    {
      id: 'cartelera',
      title: 'Cartelera Mensual (PDF)',
      desc: 'Diseñar y compartir boletín de actividades',
      icon: 'bulletin-board',
      color: '#1E3A8A',
      bg: '#EFF6FF',
    },
    {
      id: 'cumpleaneros',
      title: 'Cumpleañeros del Mes',
      desc: 'Felicitar por WhatsApp y exportar lista',
      icon: 'cake-variant',
      color: '#BE123C',
      bg: '#FFF1F2',
    },
    {
      id: 'bautismos',
      title: 'Fe de Bautismo',
      desc: 'Registro sacramental y certificados oficiales',
      icon: 'script-text',
      color: '#0369A1',
      bg: '#F0F9FF',
    },
    {
      id: 'equipo',
      title: 'Equipo Pastoral',
      desc: 'Directiva, coordinadores y liderazgo',
      icon: 'shield-account',
      color: '#6D28D9',
      bg: '#F5F3FF',
    },
    {
      id: 'usuarios',
      title: 'Usuarios y Permisos',
      desc: 'Administrar cuentas de acceso',
      icon: 'account-key',
      color: '#991B1B',
      bg: '#FEF2F2',
    },
    {
      id: 'perfil',
      title: 'Mi Perfil y Cuenta',
      desc: 'Cambiar contraseña, teléfono o cerrar sesión',
      icon: 'account-circle',
      color: '#0F172A',
      bg: '#F1F5F9',
    },
    {
      id: 'info',
      title: 'Acerca de Planner Pastoral',
      desc: 'Versión móvil, compartir app y soporte',
      icon: 'information-outline',
      color: '#475569',
      bg: '#F8FAFC',
    },
  ];

  const allowed = items.filter((i) => canAccessModule(user, i.id));

  return (
    <View style={{ flex: 1, backgroundColor: MD3_COLORS.background }}>
      <ScreenHeader
        title="Todos los Módulos"
        subtitle="Selecciona la sección a la que deseas entrar"
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 36, gap: 10 }}>
        {allowed.map((it) => (
          <TouchableRipple
            key={it.id}
            borderless
            onPress={() => onNavigate(it.id)}
            style={styles.moreCard}
          >
            <View style={styles.moreRow}>
              <View style={[styles.moreIcon, { backgroundColor: it.bg }]}>
                <MaterialCommunityIcons
                  name={it.icon as any}
                  size={26}
                  color={it.color}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.moreTitle}>{it.title}</Text>
                <Text style={styles.moreDesc}>{it.desc}</Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={26}
                color={MD3_COLORS.outline}
              />
            </View>
          </TouchableRipple>
        ))}
      </ScrollView>
    </View>
  );
}

function MainAppShell() {
  const { user, initializing } = useAuth();
  const [activeScreen, setActiveScreen] = useState<AppModuleId | 'mas'>('inicio');

  const navigateTo = useCallback((mod: AppModuleId) => {
    setActiveScreen(mod);
  }, []);

  const goBackToHome = useCallback(() => {
    setActiveScreen('inicio');
  }, []);

  // Botón físico Atrás de Android: regresar a Inicio en lugar de cerrar la app por accidente
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeScreen !== 'inicio') {
        setActiveScreen('inicio');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeScreen]);

  if (initializing) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={MD3_COLORS.primary} />
        <Text style={styles.loadingText}>Cargando Planner Pastoral...</Text>
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const canAgenda = canAccessModule(user, 'agenda');
  const canMiembros = canAccessModule(user, 'miembros');

  const activeBottomTab: NavTab =
    activeScreen === 'inicio'
      ? 'inicio'
      : activeScreen === 'agenda'
      ? 'agenda'
      : activeScreen === 'miembros'
      ? 'miembros'
      : 'mas';

  const renderContent = () => {
    switch (activeScreen) {
      case 'inicio':
        return <HomeScreen onNavigate={navigateTo} />;
      case 'agenda':
        return <AgendaScreen onNavigate={navigateTo} />;
      case 'cartelera':
        return <CarteleraScreen onBack={goBackToHome} />;
      case 'miembros':
        return <MembersScreen onNavigate={navigateTo} />;
      case 'cumpleaneros':
        return <BirthdaysScreen onBack={goBackToHome} />;
      case 'bautismos':
        return <BaptismsScreen onBack={goBackToHome} />;
      case 'equipo':
        return <TeamScreen onBack={goBackToHome} />;
      case 'finanzas':
        return <FinanceScreen onBack={goBackToHome} />;
      case 'eventos':
        return <EventsScreen onBack={goBackToHome} />;
      case 'usuarios':
        return <UsersScreen onBack={goBackToHome} />;
      case 'perfil':
        return <ProfileScreen onBack={goBackToHome} />;
      case 'info':
        return <AppInfoScreen onBack={goBackToHome} />;
      case 'mas':
      default:
        return <MoreMenuScreen onNavigate={navigateTo} />;
    }
  };

  const bottomTabs: Array<{
    key: NavTab;
    target: AppModuleId | 'mas';
    label: string;
    iconActive: string;
    iconInactive: string;
    visible: boolean;
  }> = [
    {
      key: 'inicio',
      target: 'inicio',
      label: 'Inicio',
      iconActive: 'home-variant',
      iconInactive: 'home-variant-outline',
      visible: true,
    },
    {
      key: 'agenda',
      target: 'agenda',
      label: 'Agenda',
      iconActive: 'calendar-check',
      iconInactive: 'calendar-check-outline',
      visible: canAgenda,
    },
    {
      key: 'miembros',
      target: 'miembros',
      label: 'Miembros',
      iconActive: 'account-group',
      iconInactive: 'account-group-outline',
      visible: canMiembros,
    },
    {
      key: 'mas',
      target: 'mas',
      label: 'Módulos',
      iconActive: 'view-grid',
      iconInactive: 'view-grid-outline',
      visible: true,
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={{ flex: 1 }}>{renderContent()}</View>

      {/* Material Design 3 Bottom Navigation Bar (Alta visibilidad para adultos mayores) */}
      <View style={styles.bottomBar}>
        {bottomTabs
          .filter((t) => t.visible)
          .map((tab) => {
            const isSelected = activeBottomTab === tab.key;
            return (
              <TouchableRipple
                key={tab.key}
                borderless
                onPress={() => setActiveScreen(tab.target)}
                style={styles.navItem}
              >
                <View style={styles.navItemInner}>
                  <View
                    style={[
                      styles.navPill,
                      isSelected && styles.navPillActive,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={(isSelected ? tab.iconActive : tab.iconInactive) as any}
                      size={25}
                      color={
                        isSelected
                          ? MD3_COLORS.onPrimaryContainer
                          : MD3_COLORS.onSurfaceVariant
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.navLabel,
                      isSelected && styles.navLabelActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </View>
              </TouchableRipple>
            );
          })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={appMD3Theme}>
          <AuthProvider>
            <StatusBar style="dark" />
            <MainAppShell />
          </AuthProvider>
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: MD3_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '700',
    color: MD3_COLORS.onSurfaceVariant,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: MD3_COLORS.outlineVariant,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 6,
  },
  navItem: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 4,
  },
  navItemInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  navPill: {
    width: 64,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  navPillActive: {
    backgroundColor: MD3_COLORS.primaryContainer,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.onSurfaceVariant,
  },
  navLabelActive: {
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  moreCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  moreIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  moreDesc: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    marginTop: 2,
  },
});
