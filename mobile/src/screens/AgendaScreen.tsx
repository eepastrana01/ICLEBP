import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  ScrollView,
  Pressable,
  RefreshControl,
  Platform,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, CATEGORY_META, SOFT_SHADOW } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  DAY_NAMES_SHORT,
  canWriteModule,
  parseLocalDate,
  toIsoDateString,
  detectCategoryFromTitle,
  type Actividad,
  type AppModuleId,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  DatePickerField,
  ConfirmDialog,
  EmptyState,
  FluidSegmentedControl,
  FluidInput,
  SmoothSheet,
  SkeletonList,
} from '../components/MD3Components';

interface AgendaScreenProps {
  onNavigate: (module: AppModuleId) => void;
}

type AgendaRowItem =
  | { type: 'header'; key: string; monthIndex: number; count: number }
  | { type: 'activity'; key: string; item: Actividad };

// ==================== MEMOIZED UNIFORM ACTIVITY CARD ====================
const AgendaActivityCard = React.memo(function AgendaActivityCard({
  act,
  canWrite,
  onToggle,
  onEdit,
  onDelete,
}: {
  act: Actividad;
  canWrite: boolean;
  onToggle: (act: Actividad) => void;
  onEdit: (act: Actividad) => void;
  onDelete: (act: Actividad) => void;
}) {
  const d = parseLocalDate(act.fecha);
  const catKey = act.categoria || detectCategoryFromTitle(act.actividad);
  const catMeta = CATEGORY_META[catKey] || CATEGORY_META.otro;

  return (
    <View
      style={[
        styles.actCard,
        SOFT_SHADOW,
        act.completado && styles.actCardDone,
      ]}
    >
      {/* Clean 4px Left Category Accent Bar */}
      <View style={[styles.cardAccentBar, { backgroundColor: catMeta.dot }]} />

      <View style={styles.actCardInner}>
        {/* Fixed-dimension Date Badge (never stretches or shrinks) */}
        <View style={[styles.dateBox, { backgroundColor: catMeta.bg }]}>
          <Text style={[styles.dateBoxDay, { color: catMeta.text }]}>
            {DAY_NAMES_SHORT[d.getDay()]}
          </Text>
          <Text style={[styles.dateBoxNum, { color: catMeta.text }]}>
            {String(d.getDate()).padStart(2, '0')}
          </Text>
        </View>

        {/* Uniform Full-Width Content Column */}
        <View style={styles.cardBodyCol}>
          <View style={styles.cardTopMetaRow}>
            <View style={[styles.catBadge, { backgroundColor: catMeta.bg }]}>
              <View style={[styles.catDot, { backgroundColor: catMeta.dot }]} />
              <Text
                style={[styles.catBadgeLabel, { color: catMeta.text }]}
                numberOfLines={1}
              >
                {catMeta.label}
              </Text>
            </View>

            {canWrite ? (
              <View style={styles.cardActionsCluster}>
                <Pressable
                  onPress={() => onToggle(act)}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.actionIconPill,
                    act.completado && styles.actionIconPillDone,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <MaterialCommunityIcons
                    name={act.completado ? 'check-bold' : 'check'}
                    size={17}
                    color={act.completado ? '#FFFFFF' : '#64748B'}
                  />
                </Pressable>

                <Pressable
                  onPress={() => onEdit(act)}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.actionIconPill,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="pencil-outline"
                    size={17}
                    color="#475569"
                  />
                </Pressable>

                <Pressable
                  onPress={() => onDelete(act)}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.actionIconPill,
                    styles.actionIconPillDanger,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={17}
                    color={MD3_COLORS.error}
                  />
                </Pressable>
              </View>
            ) : act.completado ? (
              <View style={styles.doneStaticPill}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={14}
                  color={MD3_COLORS.tertiary}
                />
                <Text style={styles.doneStaticText}>Realizada</Text>
              </View>
            ) : null}
          </View>

          <Pressable
            disabled={!canWrite}
            onPress={canWrite ? () => onEdit(act) : undefined}
            style={({ pressed }) => [pressed && canWrite && { opacity: 0.78 }]}
          >
            <Text
              style={[styles.actTitle, act.completado && styles.actTitleDone]}
              numberOfLines={2}
            >
              {act.actividad}
            </Text>

            <View style={styles.detailsRow}>
              <MaterialCommunityIcons
                name={act.detalles ? 'clock-time-four-outline' : 'calendar-check-outline'}
                size={13.5}
                color={MD3_COLORS.outline}
              />
              <Text style={styles.actDetails} numberOfLines={1}>
                {act.detalles?.trim() || `${MONTH_NAMES[d.getMonth()]} • Actividad congregacional`}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
});

export default function AgendaScreen({ onNavigate }: AgendaScreenProps) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'agenda');

  const now = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toIsoDateString(now), [now]);

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [viewMode, setViewMode] = useState<'lista' | 'calendario'>('lista');
  const [calendarMonth, setCalendarMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const [statusFilter, setStatusFilter] = useState<'pendientes' | 'todas' | 'completadas'>('pendientes');
  const [search, setSearch] = useState('');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Actividad | null>(null);
  const [fecha, setFecha] = useState(todayIso);
  const [titulo, setTitulo] = useState('');
  const [detalles, setDetalles] = useState('');
  const [categoria, setCategoria] = useState('culto');

  const [deleteTarget, setDeleteTarget] = useState<Actividad | null>(null);

  const {
    data: actividades = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<Actividad[]>({
    queryKey: ['actividades'],
    queryFn: async () => (await api.get('/actividades')).data,
  });

  // Optimistic 0ms toggle so marking activities completed feels instantaneous
  const toggleMutation = useMutation({
    mutationFn: ({ id, completado }: { id: number; completado: boolean }) =>
      api.put(`/actividades/${id}`, { completado }),
    onMutate: async ({ id, completado }) => {
      Haptics.selectionAsync().catch(() => {});
      await queryClient.cancelQueries({ queryKey: ['actividades'] });
      const previous = queryClient.getQueryData<Actividad[]>(['actividades']);
      if (previous) {
        queryClient.setQueryData<Actividad[]>(
          ['actividades'],
          previous.map((a) => (a.id === id ? { ...a, completado } : a))
        );
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['actividades'], context.previous);
      }
      showToast('No se pudo actualizar la actividad', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        fecha,
        actividad: titulo.trim(),
        detalles: detalles.trim() || null,
        categoria,
      };
      if (editingItem) {
        return api.put(`/actividades/editar/${editingItem.id}`, payload);
      }
      return api.post('/actividades', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      setSheetOpen(false);
      showToast(
        editingItem ? 'Actividad actualizada' : 'Actividad agregada a la agenda',
        'success'
      );
    },
    onError: (err: any) => {
      showToast(err.response?.data?.error || 'Error al guardar actividad', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/actividades/${id}`),
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: ['actividades'] });
      const previous = queryClient.getQueryData<Actividad[]>(['actividades']);
      if (previous) {
        queryClient.setQueryData<Actividad[]>(
          ['actividades'],
          previous.filter((a) => a.id !== id)
        );
      }
      setDeleteTarget(null);
      return { previous };
    },
    onSuccess: () => {
      showToast('Actividad eliminada', 'info');
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['actividades'], context.previous);
      }
      showToast('No se pudo eliminar la actividad', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
    },
  });

  const openCreate = useCallback(
    (presetIso?: string) => {
      setEditingItem(null);
      if (presetIso) {
        setFecha(presetIso);
      } else if (viewMode === 'calendario' && selectedDay) {
        const m = String(calendarMonth + 1).padStart(2, '0');
        const d = String(selectedDay).padStart(2, '0');
        setFecha(`${selectedYear}-${m}-${d}`);
      } else {
        setFecha(todayIso);
      }
      setTitulo('');
      setDetalles('');
      setCategoria('culto');
      setSheetOpen(true);
    },
    [viewMode, selectedDay, calendarMonth, selectedYear, todayIso]
  );

  const openEdit = useCallback((item: Actividad) => {
    setEditingItem(item);
    setFecha(item.fecha.split('T')[0]);
    setTitulo(item.actividad);
    setDetalles(item.detalles || '');
    setCategoria(item.categoria || detectCategoryFromTitle(item.actividad));
    setSheetOpen(true);
  }, []);

  const handleToggleItem = useCallback(
    (act: Actividad) => {
      toggleMutation.mutate({ id: act.id, completado: !act.completado });
    },
    [toggleMutation]
  );

  const handleDeletePrompt = useCallback((act: Actividad) => {
    setDeleteTarget(act);
  }, []);

  // Pre-parse year activities once for instant filtering & calendar dots
  const yearActivities = useMemo(() => {
    return actividades
      .map((item) => {
        const d = parseLocalDate(item.fecha);
        return {
          item,
          year: d.getFullYear(),
          month: d.getMonth(),
          day: d.getDate(),
          time: d.getTime(),
        };
      })
      .filter((x) => x.year === selectedYear)
      .sort((a, b) => a.time - b.time);
  }, [actividades, selectedYear]);

  // Activity count per month for month strip badges
  const monthCounts = useMemo(() => {
    const counts = new Array(12).fill(0);
    for (const x of yearActivities) {
      if (statusFilter === 'pendientes' && x.item.completado) continue;
      if (statusFilter === 'completadas' && !x.item.completado) continue;
      counts[x.month]++;
    }
    return counts;
  }, [yearActivities, statusFilter]);

  // Calendar 7-column matrix & day dots for calendarMonth
  const { calendarWeeks, dayDotsMap } = useMemo(() => {
    const daysInMonth = new Date(selectedYear, calendarMonth + 1, 0).getDate();
    const firstWeekday = new Date(selectedYear, calendarMonth, 1).getDay();

    const slots: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) slots.push(null);
    for (let d = 1; d <= daysInMonth; d++) slots.push(d);
    while (slots.length % 7 !== 0) slots.push(null);

    const weeks: Array<Array<number | null>> = [];
    for (let i = 0; i < slots.length; i += 7) {
      weeks.push(slots.slice(i, i + 7));
    }

    const dots: Record<number, string[]> = {};
    for (const x of yearActivities) {
      if (x.month !== calendarMonth) continue;
      if (statusFilter === 'pendientes' && x.item.completado) continue;
      if (statusFilter === 'completadas' && !x.item.completado) continue;
      const catKey = x.item.categoria || detectCategoryFromTitle(x.item.actividad);
      const color = (CATEGORY_META[catKey] || CATEGORY_META.otro).dot;
      if (!dots[x.day]) dots[x.day] = [];
      if (dots[x.day].length < 3) dots[x.day].push(color);
    }

    return { calendarWeeks: weeks, dayDotsMap: dots };
  }, [selectedYear, calendarMonth, yearActivities, statusFilter]);

  // Flattened virtualized rows for FlatList
  const flatRows = useMemo<AgendaRowItem[]>(() => {
    const q = search.trim().toLowerCase();
    const activeMonthFilter =
      viewMode === 'calendario' ? calendarMonth : selectedMonth;

    const filtered = yearActivities.filter((x) => {
      if (activeMonthFilter !== 'all' && x.month !== activeMonthFilter) return false;
      if (viewMode === 'calendario' && selectedDay !== null && x.day !== selectedDay) {
        return false;
      }
      if (statusFilter === 'pendientes' && x.item.completado) return false;
      if (statusFilter === 'completadas' && !x.item.completado) return false;
      if (
        q &&
        !x.item.actividad.toLowerCase().includes(q) &&
        !(x.item.detalles || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const rows: AgendaRowItem[] = [];
    let lastMonth = -1;
    const countsByMonth: Record<number, number> = {};
    for (const x of filtered) {
      countsByMonth[x.month] = (countsByMonth[x.month] || 0) + 1;
    }

    for (const x of filtered) {
      if (x.month !== lastMonth) {
        lastMonth = x.month;
        rows.push({
          type: 'header',
          key: `m-${x.month}`,
          monthIndex: x.month,
          count: countsByMonth[x.month],
        });
      }
      rows.push({
        type: 'activity',
        key: `a-${x.item.id}`,
        item: x.item,
      });
    }

    return rows;
  }, [
    yearActivities,
    search,
    viewMode,
    calendarMonth,
    selectedMonth,
    selectedDay,
    statusFilter,
  ]);

  const renderRow = useCallback(
    ({ item }: { item: AgendaRowItem }) => {
      if (item.type === 'header') {
        return (
          <View style={styles.monthHeaderRow}>
            <View style={styles.monthHeaderLeft}>
              <View style={styles.monthIndicatorDot} />
              <Text style={styles.monthTitle}>
                {MONTH_NAMES[item.monthIndex]}
                {viewMode === 'calendario' && selectedDay !== null
                  ? ` ${selectedDay}`
                  : ''}
              </Text>
            </View>
            <View style={styles.monthCountBadge}>
              <Text style={styles.monthCountText}>
                {item.count} {item.count === 1 ? 'actividad' : 'actividades'}
              </Text>
            </View>
          </View>
        );
      }

      return (
        <AgendaActivityCard
          act={item.item}
          canWrite={canWrite}
          onToggle={handleToggleItem}
          onEdit={openEdit}
          onDelete={handleDeletePrompt}
        />
      );
    },
    [canWrite, handleToggleItem, openEdit, handleDeletePrompt, viewMode, selectedDay]
  );

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Agenda Pastoral"
        subtitle={`Planificación ministerial ${selectedYear}`}
        rightActionIcon={canWrite ? 'plus' : 'bulletin-board'}
        rightActionLabel={canWrite ? 'Nueva' : 'Cartelera'}
        onRightAction={canWrite ? () => openCreate() : () => onNavigate('cartelera')}
      />

      <FlatList
        data={isLoading ? [] : flatRows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={MD3_COLORS.secondary}
          />
        }
        ListHeaderComponent={
          <View>
            {/* Symmetrical Top Toolbar: Year Stepper + View Mode + PDF */}
            <View style={styles.topBarRow}>
              <View style={[styles.yearControl, SOFT_SHADOW]}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedYear((y) => y - 1);
                  }}
                  style={({ pressed }) => [
                    styles.yearBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="chevron-left"
                    size={21}
                    color={MD3_COLORS.onSurface}
                  />
                </Pressable>
                <Text style={styles.yearLabel}>{selectedYear}</Text>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedYear((y) => y + 1);
                  }}
                  style={({ pressed }) => [
                    styles.yearBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={21}
                    color={MD3_COLORS.onSurface}
                  />
                </Pressable>
              </View>

              <View style={[styles.viewToggleGroup, SOFT_SHADOW]}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setViewMode('lista');
                    setSelectedDay(null);
                  }}
                  style={[
                    styles.viewToggleBtn,
                    viewMode === 'lista' && styles.viewToggleBtnActive,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="format-list-bulleted"
                    size={18}
                    color={viewMode === 'lista' ? '#FFFFFF' : MD3_COLORS.textMuted}
                  />
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setViewMode('calendario');
                    if (selectedMonth !== 'all') {
                      setCalendarMonth(selectedMonth);
                    }
                  }}
                  style={[
                    styles.viewToggleBtn,
                    viewMode === 'calendario' && styles.viewToggleBtnActive,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="calendar-month"
                    size={18}
                    color={
                      viewMode === 'calendario' ? '#FFFFFF' : MD3_COLORS.textMuted
                    }
                  />
                </Pressable>
              </View>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onNavigate('cartelera');
                }}
                style={({ pressed }) => [
                  styles.carteleraPill,
                  SOFT_SHADOW,
                  pressed && styles.btnPressed,
                ]}
              >
                <MaterialCommunityIcons
                  name="file-pdf-box"
                  size={20}
                  color={MD3_COLORS.secondary}
                />
                <Text style={styles.carteleraPillTxt}>Cartelera</Text>
              </Pressable>
            </View>

            {/* Horizontal Month Filter Strip */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.monthStrip}
            >
              {viewMode === 'lista' && (
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSelectedMonth('all');
                  }}
                  style={[
                    styles.monthPill,
                    selectedMonth === 'all' && styles.monthPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.monthPillText,
                      selectedMonth === 'all' && styles.monthPillTextActive,
                    ]}
                  >
                    Todo {selectedYear}
                  </Text>
                </Pressable>
              )}

              {MONTH_NAMES.map((mName, idx) => {
                const isSelected =
                  viewMode === 'calendario'
                    ? calendarMonth === idx
                    : selectedMonth === idx;
                const count = monthCounts[idx];

                return (
                  <Pressable
                    key={mName}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      if (viewMode === 'calendario') {
                        setCalendarMonth(idx);
                        setSelectedDay(null);
                      } else {
                        setSelectedMonth(idx);
                      }
                    }}
                    style={[
                      styles.monthPill,
                      isSelected && styles.monthPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.monthPillText,
                        isSelected && styles.monthPillTextActive,
                      ]}
                    >
                      {mName}
                    </Text>
                    {count > 0 && (
                      <View
                        style={[
                          styles.monthPillCount,
                          isSelected && styles.monthPillCountActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.monthPillCountTxt,
                            isSelected && { color: MD3_COLORS.primary },
                          ]}
                        >
                          {count}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Interactive 7-Column Calendar Card (when Calendario view is active) */}
            {viewMode === 'calendario' && (
              <View style={[styles.calendarCard, SOFT_SHADOW]}>
                <View style={styles.calTopHeader}>
                  <Pressable
                    onPress={() => {
                      setSelectedDay(null);
                      if (calendarMonth === 0) {
                        setSelectedYear((y) => y - 1);
                        setCalendarMonth(11);
                      } else {
                        setCalendarMonth((m) => m - 1);
                      }
                    }}
                    style={styles.calNavBtn}
                  >
                    <MaterialCommunityIcons
                      name="chevron-left"
                      size={20}
                      color={MD3_COLORS.onSurface}
                    />
                  </Pressable>

                  <View style={{ alignItems: 'center' }}>
                    <Text style={styles.calMonthHeading}>
                      {MONTH_NAMES[calendarMonth]} {selectedYear}
                    </Text>
                    <Text style={styles.calMonthSub}>
                      {selectedDay !== null
                        ? `Mostrando día ${selectedDay} • Toca de nuevo para ver todo el mes`
                        : 'Toca un día para filtrar o agendar'}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => {
                      setSelectedDay(null);
                      if (calendarMonth === 11) {
                        setSelectedYear((y) => y + 1);
                        setCalendarMonth(0);
                      } else {
                        setCalendarMonth((m) => m + 1);
                      }
                    }}
                    style={styles.calNavBtn}
                  >
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={20}
                      color={MD3_COLORS.onSurface}
                    />
                  </Pressable>
                </View>

                <View style={styles.calWeekHeader}>
                  {DAY_NAMES_SHORT.map((dName, idx) => (
                    <View key={idx} style={styles.calWeekCell}>
                      <Text
                        style={[
                          styles.calWeekText,
                          idx === 0 && { color: MD3_COLORS.secondary },
                        ]}
                      >
                        {dName.substring(0, 2)}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={{ gap: 6 }}>
                  {calendarWeeks.map((week, wIdx) => (
                    <View key={wIdx} style={styles.calWeekRow}>
                      {week.map((dayNum, cIdx) => {
                        if (dayNum === null) {
                          return <View key={`e-${cIdx}`} style={styles.calDayEmpty} />;
                        }
                        const active = selectedDay === dayNum;
                        const cellIso = `${selectedYear}-${String(
                          calendarMonth + 1
                        ).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                        const isToday = cellIso === todayIso;
                        const dots = dayDotsMap[dayNum] || [];

                        return (
                          <Pressable
                            key={dayNum}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setSelectedDay((prev) =>
                                prev === dayNum ? null : dayNum
                              );
                            }}
                            style={({ pressed }) => [
                              styles.calDayCell,
                              isToday && !active && styles.calDayToday,
                              active && styles.calDayActive,
                              pressed && styles.btnPressed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.calDayNum,
                                isToday &&
                                  !active && {
                                    color: MD3_COLORS.secondary,
                                    fontWeight: '900',
                                  },
                                active && { color: '#FFFFFF', fontWeight: '900' },
                              ]}
                            >
                              {dayNum}
                            </Text>
                            <View style={styles.calDotsRow}>
                              {dots.map((dotColor, dIdx) => (
                                <View
                                  key={dIdx}
                                  style={[
                                    styles.calDot,
                                    {
                                      backgroundColor: active
                                        ? '#FFFFFF'
                                        : dotColor,
                                    },
                                  ]}
                                />
                              ))}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </View>

                {canWrite && selectedDay !== null && (
                  <View style={styles.calQuickAddBar}>
                    <ActionButton
                      label={`Programar actividad el ${selectedDay} de ${MONTH_NAMES[
                        calendarMonth
                      ].toLowerCase()}`}
                      icon="plus-circle-outline"
                      variant="secondary"
                      compact
                      fullWidth
                      onPress={() => {
                        const m = String(calendarMonth + 1).padStart(2, '0');
                        const d = String(selectedDay).padStart(2, '0');
                        openCreate(`${selectedYear}-${m}-${d}`);
                      }}
                    />
                  </View>
                )}
              </View>
            )}

            {/* Search & Status Filter */}
            <FluidInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar culto, reunión o detalle..."
              icon="magnify"
              rightIcon={search ? 'close-circle' : undefined}
              onRightPress={() => setSearch('')}
              compact
            />

            <View style={{ marginBottom: 14 }}>
              <FluidSegmentedControl
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { key: 'pendientes', label: 'Pendientes' },
                  { key: 'todas', label: 'Todas' },
                  { key: 'completadas', label: 'Completadas' },
                ]}
              />
            </View>

            {isLoading && <SkeletonList count={4} />}
          </View>
        }
        ListEmptyComponent={
          !isLoading ? (
            <EmptyState
              icon="calendar-blank-outline"
              title="Sin actividades en esta vista"
              subtitle={
                viewMode === 'calendario' && selectedDay !== null
                  ? `No hay actividades registradas para el ${selectedDay} de ${MONTH_NAMES[
                      calendarMonth
                    ].toLowerCase()}.`
                  : statusFilter === 'pendientes'
                  ? 'Todo completado por ahora en este período.'
                  : 'No encontramos actividades con ese filtro.'
              }
            />
          ) : undefined
        }
      />

      <SmoothSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingItem ? 'Editar Actividad' : 'Nueva Actividad'}
        subtitle="Desliza hacia abajo o toca cerrar para salir"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setSheetOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Guardar"
                icon="check"
                loading={saveMutation.isPending}
                onPress={() => {
                  if (!titulo.trim()) {
                    showToast('Escribe el título de la actividad', 'error');
                    return;
                  }
                  saveMutation.mutate();
                }}
                fullWidth
              />
            </View>
          </View>
        }
      >
        <DatePickerField
          label="Fecha programada"
          value={fecha}
          onChange={setFecha}
        />

        <FluidInput
          label="Título de la actividad"
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ej. Culto Dominical de Adoración"
          icon="calendar-edit"
        />

        <Text style={styles.inputLabel}>Categoría</Text>
        <View style={styles.catGrid}>
          {Object.entries(CATEGORY_META).map(([key, meta]) => {
            const active = categoria === key;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setCategoria(key);
                }}
                style={({ pressed }) => [
                  styles.catSelectChip,
                  active && styles.catSelectChipActive,
                  pressed && styles.btnPressed,
                ]}
              >
                <MaterialCommunityIcons
                  name={meta.icon as any}
                  size={17}
                  color={active ? '#FFFFFF' : meta.dot}
                />
                <Text
                  style={[
                    styles.catSelectText,
                    active && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                  numberOfLines={1}
                >
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <FluidInput
          label="Detalles u horario (Opcional)"
          value={detalles}
          onChangeText={setDetalles}
          placeholder="Ej. 9:30 AM • Santa Cena"
          icon="text-short"
          multiline
        />
      </SmoothSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Eliminar actividad"
        message={`¿Deseas retirar "${deleteTarget?.actividad}" del calendario pastoral?`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MD3_COLORS.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 120,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  yearControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 3,
    height: 46,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  yearBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  yearLabel: {
    fontSize: 16,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    paddingHorizontal: 10,
  },
  viewToggleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    height: 46,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    gap: 2,
  },
  viewToggleBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewToggleBtnActive: {
    backgroundColor: MD3_COLORS.primary,
  },
  carteleraPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  carteleraPillTxt: {
    fontSize: 13,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  monthStrip: {
    gap: 7,
    paddingBottom: 12,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  monthPillActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  monthPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
  },
  monthPillTextActive: {
    color: '#FFFFFF',
  },
  monthPillCount: {
    backgroundColor: '#EEF2F7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  monthPillCountActive: {
    backgroundColor: '#FFFFFF',
  },
  monthPillCountTxt: {
    fontSize: 11,
    fontWeight: '900',
    color: '#475569',
  },
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  calTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  calNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#F4F6FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthHeading: {
    fontSize: 16.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  calMonthSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  calWeekHeader: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 6,
  },
  calWeekCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2,
  },
  calWeekText: {
    fontSize: 11,
    fontWeight: '800',
    color: MD3_COLORS.textMuted,
  },
  calWeekRow: {
    flexDirection: 'row',
    gap: 5,
  },
  calDayEmpty: {
    flex: 1,
    height: 44,
  },
  calDayCell: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.04)',
  },
  calDayToday: {
    backgroundColor: '#EFF6FF',
    borderColor: MD3_COLORS.secondary,
    borderWidth: 1.5,
  },
  calDayActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  calDayNum: {
    fontSize: 14,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  calDotsRow: {
    flexDirection: 'row',
    gap: 3,
    height: 6,
    alignItems: 'center',
    marginTop: 2,
  },
  calDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.5,
  },
  calQuickAddBar: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.06)',
  },
  monthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  monthHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MD3_COLORS.secondary,
  },
  monthTitle: {
    fontSize: 17.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.3,
  },
  monthCountBadge: {
    backgroundColor: '#E8EEF5',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  monthCountText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
  },
  actCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    marginBottom: 10,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  actCardDone: {
    opacity: 0.72,
    backgroundColor: '#FAFCFF',
  },
  cardAccentBar: {
    width: 4.5,
  },
  actCardInner: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 13,
    gap: 12,
  },
  dateBox: {
    width: 54,
    height: 58,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dateBoxDay: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  dateBoxNum: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 23,
  },
  cardBodyCol: {
    flex: 1,
    minWidth: 0,
  },
  cardTopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 5,
  },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    flexShrink: 1,
  },
  catDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  catBadgeLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardActionsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  actionIconPill: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconPillDone: {
    backgroundColor: MD3_COLORS.tertiary,
  },
  actionIconPillDanger: {
    backgroundColor: '#FFF1F2',
  },
  doneStaticPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  doneStaticText: {
    fontSize: 11,
    fontWeight: '800',
    color: MD3_COLORS.tertiary,
  },
  actTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    lineHeight: 20,
  },
  actTitleDone: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  actDetails: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
  },
  inputLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 8,
    marginLeft: 2,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  catSelectChip: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.04)',
  },
  catSelectChipActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  catSelectText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  btnPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.95 }],
  },
});
