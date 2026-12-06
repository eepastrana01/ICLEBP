import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Image,
  Linking,
} from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  canAccessModule,
  parseLocalDate,
  formatLempira,
  type AppModuleId,
  type Actividad,
  type Miembro,
  type FinanzasDatosResponse,
  type EventoEspecial,
} from '../types/models';

interface HomeScreenProps {
  onNavigate: (module: AppModuleId) => void;
}

const MODULE_CARDS: Array<{
  id: AppModuleId;
  title: string;
  subtitle: string;
  icon: string;
  bg: string;
  color: string;
}> = [
  {
    id: 'agenda',
    title: 'Agenda Pastoral',
    subtitle: 'Cultos y actividades',
    icon: 'calendar-check',
    bg: '#EFF6FF',
    color: '#1E3A8A',
  },
  {
    id: 'cartelera',
    title: 'Cartelera Mensual',
    subtitle: 'Boletín en PDF',
    icon: 'bulletin-board',
    bg: '#F1F5F9',
    color: '#0F172A',
  },
  {
    id: 'miembros',
    title: 'Miembros',
    subtitle: 'Directorio de iglesia',
    icon: 'account-group',
    bg: '#EEF2FF',
    color: '#3730A3',
  },
  {
    id: 'cumpleaneros',
    title: 'Cumpleañeros',
    subtitle: 'Aniversarios del mes',
    icon: 'cake-variant',
    bg: '#FFF1F2',
    color: '#BE123C',
  },
  {
    id: 'finanzas',
    title: 'Finanzas',
    subtitle: 'Ingresos y egresos',
    icon: 'wallet',
    bg: '#ECFDF5',
    color: '#047857',
  },
  {
    id: 'eventos',
    title: 'Rifas y Eventos',
    subtitle: 'Boletos y cobros',
    icon: 'ticket-confirmation',
    bg: '#FFFBEB',
    color: '#B45309',
  },
  {
    id: 'bautismos',
    title: 'Fe de Bautismo',
    subtitle: 'Actas y certificados',
    icon: 'script-text',
    bg: '#F0F9FF',
    color: '#0369A1',
  },
  {
    id: 'equipo',
    title: 'Equipo Pastoral',
    subtitle: 'Liderazgo y cargos',
    icon: 'shield-account',
    bg: '#F5F3FF',
    color: '#6D28D9',
  },
  {
    id: 'usuarios',
    title: 'Usuarios',
    subtitle: 'Cuentas y permisos',
    icon: 'account-key',
    bg: '#FEF2F2',
    color: '#991B1B',
  },
  {
    id: 'perfil',
    title: 'Mi Perfil',
    subtitle: 'Mis datos y clave',
    icon: 'account-circle',
    bg: '#F8FAFC',
    color: '#334155',
  },
];

export default function HomeScreen({ onNavigate }: HomeScreenProps) {
  const { user } = useAuth();
  const now = new Date();
  const currMonth = now.getMonth();
  const currYear = now.getFullYear();
  const todayDay = now.getDate();

  const canSeeAgenda = canAccessModule(user, 'agenda');
  const canSeeMiembros = canAccessModule(user, 'miembros');
  const canSeeFinanzas = canAccessModule(user, 'finanzas');
  const canSeeEventos = canAccessModule(user, 'eventos');

  const {
    data: actividades = [],
    refetch: refAct,
    isRefetching: r1,
  } = useQuery<Actividad[]>({
    queryKey: ['actividades'],
    queryFn: async () => (await api.get('/actividades')).data,
    enabled: canSeeAgenda,
  });

  const {
    data: miembros = [],
    refetch: refMbr,
    isRefetching: r2,
  } = useQuery<Miembro[]>({
    queryKey: ['miembros'],
    queryFn: async () => (await api.get('/miembros')).data,
    enabled: canSeeMiembros,
  });

  const {
    data: finanzasData,
    refetch: refFin,
    isRefetching: r3,
  } = useQuery<FinanzasDatosResponse>({
    queryKey: ['finanzas'],
    queryFn: async () => (await api.get('/finanzas/datos')).data,
    enabled: canSeeFinanzas,
  });

  const { data: eventos = [], refetch: refEvt } = useQuery<EventoEspecial[]>({
    queryKey: ['eventos'],
    queryFn: async () => (await api.get('/eventos')).data,
    enabled: canSeeEventos,
  });

  const onRefresh = () => {
    if (canSeeAgenda) refAct();
    if (canSeeMiembros) refMbr();
    if (canSeeFinanzas) refFin();
    if (canSeeEventos) refEvt();
  };

  const todayFormatted = `${DAY_NAMES_FULL[now.getDay()]}, ${todayDay} de ${MONTH_NAMES[
    currMonth
  ].toLowerCase()} de ${currYear}`;

  const proximasActividades = useMemo(() => {
    const startOfToday = new Date(currYear, currMonth, todayDay).getTime();
    return actividades
      .filter((a) => {
        if (a.completado || !a.fecha) return false;
        const d = parseLocalDate(a.fecha);
        return d.getTime() >= startOfToday;
      })
      .sort((a, b) => parseLocalDate(a.fecha).getTime() - parseLocalDate(b.fecha).getTime())
      .slice(0, 3);
  }, [actividades, currYear, currMonth, todayDay]);

  const cumpleanerosProximos = useMemo(() => {
    return miembros
      .map((m) => {
        const d = parseLocalDate(m.fecha_nacimiento);
        return {
          miembro: m,
          month: d.getMonth(),
          day: d.getDate(),
          age: currYear - d.getFullYear(),
        };
      })
      .filter((x) => x.month === currMonth && x.day >= todayDay)
      .sort((a, b) => a.day - b.day)
      .slice(0, 4);
  }, [miembros, currMonth, currYear, todayDay]);

  const saldoCaja = useMemo(() => {
    const txs = finanzasData?.transacciones || [];
    return txs.reduce((acc, tx) => (tx.tipo === 'ingreso' ? acc + tx.monto : acc - tx.monto), 0);
  }, [finanzasData]);

  const eventosActivos = useMemo(() => eventos.filter((e) => e.activo).length, [eventos]);

  const visibleModules = useMemo(
    () => MODULE_CARDS.filter((m) => canAccessModule(user, m.id)),
    [user]
  );

  const sendBirthdayGreeting = (nombre: string) => {
    const msg = `¡Feliz cumpleaños, estimado(a) ${nombre}! La Iglesia Cristiana Luterana El Buen Pastor da gracias a Dios por su vida y pide ricas bendiciones en este nuevo año.`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(msg)}`);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={r1 || r2 || r3} onRefresh={onRefresh} />
      }
    >
      {/* Cabecera Institucional */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroLogoWrap}>
            <Image
              source={require('../../assets/logo.png')}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroDate}>{todayFormatted}</Text>
            <Text style={styles.heroGreeting}>
              Hola, {user?.nombre_completo || user?.username}
            </Text>
            <Text style={styles.heroRole}>
              Rol: {(user?.rol || 'miembro').toUpperCase()} • ICLEB
            </Text>
          </View>
        </View>

        {/* Resumen Rápido */}
        <View style={styles.kpiRow}>
          {canSeeMiembros && (
            <View style={styles.kpiPill}>
              <Text style={styles.kpiValue}>{miembros.length}</Text>
              <Text style={styles.kpiLabel}>Miembros</Text>
            </View>
          )}
          {canSeeAgenda && (
            <View style={styles.kpiPill}>
              <Text style={styles.kpiValue}>{proximasActividades.length}</Text>
              <Text style={styles.kpiLabel}>Próximas</Text>
            </View>
          )}
          {canSeeEventos && (
            <View style={styles.kpiPill}>
              <Text style={styles.kpiValue}>{eventosActivos}</Text>
              <Text style={styles.kpiLabel}>Rifas Activas</Text>
            </View>
          )}
        </View>

        {canSeeFinanzas && (
          <TouchableRipple
            borderless
            onPress={() => onNavigate('finanzas')}
            style={styles.balanceStrip}
          >
            <View style={styles.balanceStripInner}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <MaterialCommunityIcons name="cash-multiple" size={24} color="#A7F3D0" />
                <View>
                  <Text style={styles.balanceLabel}>Saldo Actual en Tesorería</Text>
                  <Text style={styles.balanceAmount}>{formatLempira(saldoCaja)}</Text>
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#FFFFFF" />
            </View>
          </TouchableRipple>
        )}
      </View>

      {/* MENÚ PRINCIPAL DE BOTONES GRANDES PARA ADULTOS MAYORES */}
      <Text style={styles.sectionTitle}>Módulos del Sistema</Text>
      <Text style={styles.sectionSubtitle}>
        Toca cualquier tarjeta para abrir el módulo deseado
      </Text>

      <View style={styles.moduleGrid}>
        {visibleModules.map((mod) => (
          <TouchableRipple
            key={mod.id}
            borderless
            onPress={() => onNavigate(mod.id)}
            style={styles.moduleCard}
          >
            <View style={styles.moduleCardInner}>
              <View style={[styles.moduleIconBox, { backgroundColor: mod.bg }]}>
                <MaterialCommunityIcons
                  name={mod.icon as any}
                  size={28}
                  color={mod.color}
                />
              </View>
              <Text style={styles.moduleTitle}>{mod.title}</Text>
              <Text style={styles.moduleSub}>{mod.subtitle}</Text>
            </View>
          </TouchableRipple>
        ))}
      </View>

      {/* PRÓXIMAS ACTIVIDADES */}
      {canSeeAgenda && (
        <View style={styles.panelCard}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>Próximas Actividades</Text>
            <TouchableRipple
              borderless
              onPress={() => onNavigate('agenda')}
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>Ver Agenda</Text>
            </TouchableRipple>
          </View>

          {proximasActividades.length === 0 ? (
            <Text style={styles.emptyInlineText}>
              No hay actividades pendientes próximas registradas.
            </Text>
          ) : (
            proximasActividades.map((act) => {
              const d = parseLocalDate(act.fecha);
              return (
                <TouchableRipple
                  key={act.id}
                  borderless
                  onPress={() => onNavigate('agenda')}
                  style={styles.listItem}
                >
                  <View style={styles.listItemInner}>
                    <View style={styles.dateBadgeSmall}>
                      <Text style={styles.dateBadgeDay}>
                        {DAY_NAMES_SHORT[d.getDay()]}
                      </Text>
                      <Text style={styles.dateBadgeNum}>
                        {String(d.getDate()).padStart(2, '0')}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{act.actividad}</Text>
                      <Text style={styles.itemSub}>
                        {MONTH_NAMES[d.getMonth()]} {d.getFullYear()}
                        {act.detalles ? ` • ${act.detalles}` : ''}
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={24}
                      color={MD3_COLORS.outline}
                    />
                  </View>
                </TouchableRipple>
              );
            })
          )}
        </View>
      )}

      {/* CUMPLEAÑEROS DE ESTE MES */}
      {canSeeMiembros && cumpleanerosProximos.length > 0 && (
        <View style={styles.panelCard}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>Próximos Cumpleaños</Text>
            <TouchableRipple
              borderless
              onPress={() => onNavigate('cumpleaneros')}
              style={styles.seeAllBtn}
            >
              <Text style={styles.seeAllText}>Ver Todos</Text>
            </TouchableRipple>
          </View>

          {cumpleanerosProximos.map((c) => {
            const isToday = c.day === todayDay;
            return (
              <View key={c.miembro.id} style={styles.birthdayRow}>
                <View
                  style={[
                    styles.bdayBadge,
                    isToday && { backgroundColor: '#BE123C' },
                  ]}
                >
                  <Text
                    style={[
                      styles.bdayBadgeNum,
                      isToday && { color: '#FFFFFF' },
                    ]}
                  >
                    {String(c.day).padStart(2, '0')}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>
                    {c.miembro.nombre} {isToday ? '(¡Hoy!)' : ''}
                  </Text>
                  <Text style={styles.itemSub}>
                    {c.day} de {MONTH_NAMES[c.month].toLowerCase()} • Cumple {c.age} años
                  </Text>
                </View>
                <TouchableRipple
                  borderless
                  onPress={() => sendBirthdayGreeting(c.miembro.nombre)}
                  style={styles.waMiniBtn}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <MaterialCommunityIcons name="whatsapp" size={20} color="#FFFFFF" />
                    <Text style={styles.waMiniText}>Felicitar</Text>
                  </View>
                </TouchableRipple>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MD3_COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  heroCard: {
    backgroundColor: MD3_COLORS.primary,
    borderRadius: 26,
    padding: 20,
    marginBottom: 22,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroLogoWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    padding: 6,
  },
  heroDate: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  heroGreeting: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
  },
  heroRole: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
    letterSpacing: 0.6,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  kpiPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  kpiValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  kpiLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  balanceStrip: {
    marginTop: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.35)',
    borderRadius: 16,
    padding: 14,
  },
  balanceStripInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: {
    color: '#D1FAE5',
    fontSize: 12,
    fontWeight: '700',
  },
  balanceAmount: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  sectionSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    marginTop: 2,
    marginBottom: 14,
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 22,
  },
  moduleCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
  },
  moduleCardInner: {
    alignItems: 'flex-start',
  },
  moduleIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  moduleTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  moduleSub: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    marginTop: 2,
  },
  panelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 18,
    marginBottom: 18,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  seeAllBtn: {
    backgroundColor: MD3_COLORS.surfaceVariant,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  emptyInlineText: {
    fontSize: 15,
    color: MD3_COLORS.onSurfaceVariant,
    paddingVertical: 8,
  },
  listItem: {
    borderRadius: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  listItemInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateBadgeSmall: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: MD3_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBadgeDay: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
  },
  dateBadgeNum: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  itemSub: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    marginTop: 2,
  },
  birthdayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  bdayBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bdayBadgeNum: {
    fontSize: 18,
    fontWeight: '900',
    color: '#BE123C',
  },
  waMiniBtn: {
    backgroundColor: '#15803D',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  waMiniText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
