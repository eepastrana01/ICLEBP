import React, { useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Image,
  Linking,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  canAccessModule,
  canWriteModule,
  parseLocalDate,
  formatLempira,
  type AppModuleId,
  type Actividad,
  type Miembro,
  type FinanzasDatosResponse,
  type EventoEspecial,
} from '../types/models';
import { SpringPressable, FluidProgressBar } from '../components/MD3Components';

interface HomeScreenProps {
  onNavigate: (module: AppModuleId) => void;
}

export default function HomeScreen({ onNavigate }: HomeScreenProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const now = new Date();
  const currMonth = now.getMonth();
  const currYear = now.getFullYear();
  const todayDay = now.getDate();

  const canSeeAgenda = canAccessModule(user, 'agenda');
  const canWriteAgenda = canWriteModule(user, 'agenda');
  const canSeeMiembros = canAccessModule(user, 'miembros');
  const canSeeFinanzas = canAccessModule(user, 'finanzas');
  const canSeeEventos = canAccessModule(user, 'eventos');
  const canSeeBautismos = canAccessModule(user, 'bautismos');

  const greetingPrefix = useMemo(() => {
    const h = now.getHours();
    if (h < 12) return 'Buenos días';
    if (h < 18) return 'Buenas tardes';
    return 'Buenas noches';
  }, [now]);

  const firstName = useMemo(() => {
    const raw = user?.nombre_completo || user?.username || 'Hermano';
    return raw.split(' ')[0];
  }, [user]);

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

  const toggleActMutation = useMutation({
    mutationFn: ({ id, completado }: { id: number; completado: boolean }) =>
      api.put(`/actividades/${id}`, { completado }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
    },
  });

  const onRefresh = () => {
    if (canSeeAgenda) refAct();
    if (canSeeMiembros) refMbr();
    if (canSeeFinanzas) refFin();
    if (canSeeEventos) refEvt();
  };

  const todayFormatted = `${DAY_NAMES_FULL[now.getDay()]} ${todayDay} de ${MONTH_NAMES[
    currMonth
  ].toLowerCase()}`;

  const { proximasActividades, monthProgressPct, totalMes, completadasMes } = useMemo(() => {
    const startOfToday = new Date(currYear, currMonth, todayDay).getTime();
    const inMonth = actividades.filter((a) => {
      const d = parseLocalDate(a.fecha);
      return d.getFullYear() === currYear && d.getMonth() === currMonth;
    });
    const doneCount = inMonth.filter((a) => a.completado).length;
    const pct = inMonth.length > 0 ? Math.round((doneCount / inMonth.length) * 100) : 0;

    const upcoming = actividades
      .filter((a) => {
        if (a.completado || !a.fecha) return false;
        return parseLocalDate(a.fecha).getTime() >= startOfToday;
      })
      .sort((a, b) => parseLocalDate(a.fecha).getTime() - parseLocalDate(b.fecha).getTime())
      .slice(0, 4);

    return {
      proximasActividades: upcoming,
      monthProgressPct: pct,
      totalMes: inMonth.length,
      completadasMes: doneCount,
    };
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

  const { saldoCaja, ingMes, egMes } = useMemo(() => {
    const txs = finanzasData?.transacciones || [];
    let saldo = 0;
    let ing = 0;
    let eg = 0;
    txs.forEach((tx) => {
      const d = parseLocalDate(tx.fecha);
      const isCur = d.getMonth() === currMonth && d.getFullYear() === currYear;
      if (tx.tipo === 'ingreso') {
        saldo += tx.monto;
        if (isCur) ing += tx.monto;
      } else {
        saldo -= tx.monto;
        if (isCur) eg += tx.monto;
      }
    });
    return { saldoCaja: saldo, ingMes: ing, egMes: eg };
  }, [finanzasData, currMonth, currYear]);

  const activeRifas = useMemo(() => eventos.filter((e) => e.activo), [eventos]);

  const quickDock = useMemo(() => {
    const list: Array<{
      id: AppModuleId;
      label: string;
      icon: string;
      color: string;
      bg: string;
    }> = [
      {
        id: 'cartelera',
        label: 'Cartelera',
        icon: 'bulletin-board',
        color: '#1D4ED8',
        bg: '#EFF6FF',
      },
      {
        id: 'cumpleaneros',
        label: 'Cumpleaños',
        icon: 'cake-variant-outline',
        color: '#E11D48',
        bg: '#FFF1F2',
      },
      {
        id: 'eventos',
        label: 'Rifas',
        icon: 'ticket-confirmation-outline',
        color: '#D97706',
        bg: '#FFFBEB',
      },
      {
        id: 'bautismos',
        label: 'Bautismos',
        icon: 'script-text-outline',
        color: '#0284C7',
        bg: '#F0F9FF',
      },
      {
        id: 'equipo',
        label: 'Equipo',
        icon: 'shield-account-outline',
        color: '#7C3AED',
        bg: '#F5F3FF',
      },
    ];
    return list.filter((x) => canAccessModule(user, x.id)).slice(0, 4);
  }, [user]);

  const sendBirthdayGreeting = (nombre: string) => {
    const msg = `¡Feliz cumpleaños, estimado(a) ${nombre}! La Iglesia Cristiana Luterana El Buen Pastor da gracias a Dios por su vida y pide ricas bendiciones en este nuevo año.`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(msg)}`);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={r1 || r2 || r3}
          onRefresh={onRefresh}
          tintColor={MD3_COLORS.secondary}
        />
      }
    >
      {/* Top Bar Compacta y Elegante */}
      <Animated.View entering={FadeInDown.duration(260)} style={styles.topRow}>
        <View style={styles.topBrandLeft}>
          <View style={[styles.miniLogoBox, SOFT_SHADOW]}>
            <Image
              source={require('../../assets/logo.png')}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text style={styles.dateCaption}>{todayFormatted}</Text>
            <Text style={styles.greetingTitle}>
              {greetingPrefix}, {firstName}
            </Text>
          </View>
        </View>

        <SpringPressable
          haptic
          onPress={() => onNavigate('perfil')}
          style={[styles.profileOrb, SOFT_SHADOW]}
        >
          <Text style={styles.profileOrbText}>
            {(user?.username || 'US').substring(0, 2).toUpperCase()}
          </Text>
        </SpringPressable>
      </Animated.View>

      {/* Atmospheric Luxury Hero Card */}
      <Animated.View entering={FadeInDown.duration(320).delay(50)}>
        <LinearGradient
          colors={['#0B1120', '#172554', '#1E3A8A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          {canSeeFinanzas ? (
            <SpringPressable haptic scaleDown={0.985} onPress={() => onNavigate('finanzas')}>
              <View style={styles.heroTopHeader}>
                <Text style={styles.heroEyebrow}>TESORERÍA CONGREGACIONAL</Text>
                <View style={styles.heroArrowPill}>
                  <Text style={styles.heroArrowText}>Abrir</Text>
                  <MaterialCommunityIcons name="arrow-top-right" size={15} color="#FFFFFF" />
                </View>
              </View>
              <Text style={styles.heroBalance}>{formatLempira(saldoCaja)}</Text>

              <View style={styles.heroSplitRow}>
                <View style={styles.heroGlassStat}>
                  <MaterialCommunityIcons name="trending-up" size={17} color="#6EE7B7" />
                  <View>
                    <Text style={styles.heroStatLbl}>Ingresos mes</Text>
                    <Text style={[styles.heroStatVal, { color: '#A7F3D0' }]}>
                      +{formatLempira(ingMes)}
                    </Text>
                  </View>
                </View>
                <View style={styles.heroGlassStat}>
                  <MaterialCommunityIcons name="trending-down" size={17} color="#FDA4AF" />
                  <View>
                    <Text style={styles.heroStatLbl}>Egresos mes</Text>
                    <Text style={[styles.heroStatVal, { color: '#FECDD3' }]}>
                      -{formatLempira(egMes)}
                    </Text>
                  </View>
                </View>
              </View>
            </SpringPressable>
          ) : (
            <View>
              <Text style={styles.heroEyebrow}>IGLESIA CRISTIANA LUTERANA</Text>
              <Text style={[styles.heroBalance, { fontSize: 23, marginTop: 4 }]}>
                El Buen Pastor • ICLEBP
              </Text>
              <Text style={{ color: '#CBD5E1', fontSize: 13.5, marginTop: 4 }}>
                «El Señor es mi pastor; nada me faltará.» — Salmo 23:1
              </Text>
            </View>
          )}

          {canSeeAgenda && totalMes > 0 && (
            <View style={styles.heroProgressBox}>
              <View style={styles.heroProgressHeader}>
                <Text style={styles.heroProgressLabel}>
                  Avance de Agenda ({MONTH_NAMES[currMonth]})
                </Text>
                <Text style={styles.heroProgressPct}>
                  {completadasMes}/{totalMes} ({monthProgressPct}%)
                </Text>
              </View>
              <FluidProgressBar progress={monthProgressPct} color="#60A5FA" height={6} />
            </View>
          )}
        </LinearGradient>
      </Animated.View>

      {/* Quick Actions Sculpted Dock */}
      {quickDock.length > 0 && (
        <Animated.View
          entering={FadeInDown.duration(320).delay(100)}
          style={styles.quickDockRow}
        >
          {quickDock.map((q) => (
            <SpringPressable
              key={q.id}
              haptic
              scaleDown={0.93}
              onPress={() => onNavigate(q.id)}
              style={styles.quickDockItem}
            >
              <View style={[styles.quickIconSquircle, SOFT_SHADOW, { backgroundColor: '#FFFFFF' }]}>
                <View style={[styles.quickIconTint, { backgroundColor: q.bg }]}>
                  <MaterialCommunityIcons name={q.icon as any} size={24} color={q.color} />
                </View>
              </View>
              <Text style={styles.quickDockLabel} numberOfLines={1}>
                {q.label}
              </Text>
            </SpringPressable>
          ))}
        </Animated.View>
      )}

      {/* Bento Summary Pills (Miembros / Rifas Activas / Bautismos) */}
      <Animated.View
        entering={FadeInDown.duration(320).delay(140)}
        style={styles.bentoRow}
      >
        {canSeeMiembros && (
          <SpringPressable
            haptic
            onPress={() => onNavigate('miembros')}
            style={[styles.bentoCard, SOFT_SHADOW, { flex: 1 }]}
          >
            <View style={[styles.bentoBadge, { backgroundColor: '#EEF2FF' }]}>
              <MaterialCommunityIcons name="account-group" size={20} color="#4338CA" />
            </View>
            <Text style={styles.bentoNumber}>{miembros.length}</Text>
            <Text style={styles.bentoTitle}>Miembros activos</Text>
          </SpringPressable>
        )}

        {canSeeEventos && (
          <SpringPressable
            haptic
            onPress={() => onNavigate('eventos')}
            style={[styles.bentoCard, SOFT_SHADOW, { flex: 1 }]}
          >
            <View style={[styles.bentoBadge, { backgroundColor: '#FFFBEB' }]}>
              <MaterialCommunityIcons name="ticket-confirmation" size={20} color="#D97706" />
            </View>
            <Text style={styles.bentoNumber}>{activeRifas.length}</Text>
            <Text style={styles.bentoTitle}>Rifas en curso</Text>
          </SpringPressable>
        )}

        {!canSeeEventos && canSeeBautismos && (
          <SpringPressable
            haptic
            onPress={() => onNavigate('bautismos')}
            style={[styles.bentoCard, SOFT_SHADOW, { flex: 1 }]}
          >
            <View style={[styles.bentoBadge, { backgroundColor: '#F0F9FF' }]}>
              <MaterialCommunityIcons name="script-text" size={20} color="#0284C7" />
            </View>
            <Text style={styles.bentoNumber}>PDF</Text>
            <Text style={styles.bentoTitle}>Fe de Bautismo</Text>
          </SpringPressable>
        )}
      </Animated.View>

      {/* Próximas Actividades (Interactivas en sitio) */}
      {canSeeAgenda && (
        <Animated.View
          entering={FadeInDown.duration(320).delay(180)}
          style={[styles.sectionPanel, SOFT_SHADOW]}
        >
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>Próximas Actividades</Text>
              <Text style={styles.panelSubtitle}>Agenda pastoral inmediata</Text>
            </View>
            <SpringPressable
              haptic
              onPress={() => onNavigate('agenda')}
              style={styles.pillLink}
            >
              <Text style={styles.pillLinkTxt}>Ver todo</Text>
            </SpringPressable>
          </View>

          {proximasActividades.length === 0 ? (
            <View style={styles.emptyInlineBox}>
              <MaterialCommunityIcons name="check-decagram-outline" size={26} color="#10B981" />
              <Text style={styles.emptyInlineText}>
                Todo al día. No hay actividades pendientes próximas.
              </Text>
            </View>
          ) : (
            proximasActividades.map((act, idx) => {
              const d = parseLocalDate(act.fecha);
              return (
                <Animated.View
                  key={act.id}
                  layout={LinearTransition.springify().damping(20)}
                  style={[styles.actRow, idx > 0 && styles.rowBorder]}
                >
                  <View style={styles.dateSquircle}>
                    <Text style={styles.dateSqDay}>{DAY_NAMES_SHORT[d.getDay()]}</Text>
                    <Text style={styles.dateSqNum}>
                      {String(d.getDate()).padStart(2, '0')}
                    </Text>
                  </View>

                  <SpringPressable
                    onPress={() => onNavigate('agenda')}
                    style={{ flex: 1 }}
                  >
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {act.actividad}
                    </Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {MONTH_NAMES[d.getMonth()]}
                      {act.detalles ? ` • ${act.detalles}` : ' • Actividad congregacional'}
                    </Text>
                  </SpringPressable>

                  {canWriteAgenda && (
                    <SpringPressable
                      haptic
                      scaleDown={0.86}
                      onPress={() =>
                        toggleActMutation.mutate({ id: act.id, completado: true })
                      }
                      style={styles.quickCompleteBtn}
                    >
                      <MaterialCommunityIcons
                        name="check"
                        size={19}
                        color={MD3_COLORS.tertiary}
                      />
                    </SpringPressable>
                  )}
                </Animated.View>
              );
            })
          )}
        </Animated.View>
      )}

      {/* Celebraciones de Cumpleaños del Mes */}
      {canSeeMiembros && cumpleanerosProximos.length > 0 && (
        <Animated.View
          entering={FadeInDown.duration(320).delay(220)}
          style={[styles.sectionPanel, SOFT_SHADOW]}
        >
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>Cumpleaños Cercanos</Text>
              <Text style={styles.panelSubtitle}>Felicita con un toque por WhatsApp</Text>
            </View>
            <SpringPressable
              haptic
              onPress={() => onNavigate('cumpleaneros')}
              style={[styles.pillLink, { backgroundColor: '#FFF1F2' }]}
            >
              <Text style={[styles.pillLinkTxt, { color: '#E11D48' }]}>Mes completo</Text>
            </SpringPressable>
          </View>

          {cumpleanerosProximos.map((c, idx) => {
            const isToday = c.day === todayDay;
            return (
              <View
                key={c.miembro.id}
                style={[styles.actRow, idx > 0 && styles.rowBorder]}
              >
                <View
                  style={[
                    styles.bdaySquircle,
                    isToday && { backgroundColor: '#E11D48' },
                  ]}
                >
                  <Text
                    style={[
                      styles.bdayNum,
                      isToday && { color: '#FFFFFF' },
                    ]}
                  >
                    {String(c.day).padStart(2, '0')}
                  </Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {c.miembro.nombre}
                  </Text>
                  <Text style={styles.itemSub}>
                    {isToday ? '¡Cumple años hoy!' : `${c.day} de ${MONTH_NAMES[c.month].toLowerCase()}`} • {c.age} años
                  </Text>
                </View>

                <SpringPressable
                  haptic
                  scaleDown={0.92}
                  onPress={() => sendBirthdayGreeting(c.miembro.nombre)}
                  style={styles.waPill}
                >
                  <MaterialCommunityIcons name="whatsapp" size={18} color="#FFFFFF" />
                  <Text style={styles.waPillTxt}>Felicitar</Text>
                </SpringPressable>
              </View>
            );
          })}
        </Animated.View>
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
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 120,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  topBrandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  miniLogoBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 6,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  dateCaption: {
    fontSize: 12.5,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
    textTransform: 'capitalize',
  },
  greetingTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.4,
  },
  profileOrb: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: MD3_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileOrbText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  heroCard: {
    borderRadius: 28,
    padding: 22,
    marginBottom: 18,
  },
  heroTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroEyebrow: {
    color: '#93C5FD',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroArrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  heroArrowText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  heroBalance: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: 4,
  },
  heroSplitRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  heroGlassStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  heroStatLbl: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '600',
  },
  heroStatVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  heroProgressBox: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  heroProgressLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  heroProgressPct: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  quickDockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
    gap: 10,
  },
  quickDockItem: {
    flex: 1,
    alignItems: 'center',
  },
  quickIconSquircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    marginBottom: 7,
  },
  quickIconTint: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDockLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  bentoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  bentoBadge: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  bentoNumber: {
    fontSize: 24,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.5,
  },
  bentoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  sectionPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  panelSubtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  pillLink: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
  },
  pillLinkTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  emptyInlineBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    padding: 14,
    borderRadius: 16,
  },
  emptyInlineText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
  },
  actRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 11,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.045)',
  },
  dateSquircle: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateSqDay: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  dateSqNum: {
    fontSize: 18,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  itemSub: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  quickCompleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bdaySquircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bdayNum: {
    fontSize: 18,
    fontWeight: '900',
    color: '#E11D48',
  },
  waPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#15803D',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 13,
  },
  waPillTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
