import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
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
  SpringPressable,
  FluidSegmentedControl,
  FluidInput,
  SmoothSheet,
  SkeletonList,
} from '../components/MD3Components';

interface AgendaScreenProps {
  onNavigate: (module: AppModuleId) => void;
}

export default function AgendaScreen({ onNavigate }: AgendaScreenProps) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'agenda');

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState<'pendientes' | 'todas' | 'completadas'>('pendientes');
  const [search, setSearch] = useState('');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Actividad | null>(null);
  const [fecha, setFecha] = useState(toIsoDateString());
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

  const toggleMutation = useMutation({
    mutationFn: ({ id, completado }: { id: number; completado: boolean }) =>
      api.put(`/actividades/${id}`, { completado }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
    },
    onError: () => showToast('No se pudo actualizar la actividad', 'error'),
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['actividades'] });
      setDeleteTarget(null);
      showToast('Actividad eliminada', 'info');
    },
    onError: () => showToast('No se pudo eliminar la actividad', 'error'),
  });

  const openCreate = () => {
    setEditingItem(null);
    setFecha(toIsoDateString());
    setTitulo('');
    setDetalles('');
    setCategoria('culto');
    setSheetOpen(true);
  };

  const openEdit = (item: Actividad) => {
    setEditingItem(item);
    setFecha(item.fecha.split('T')[0]);
    setTitulo(item.actividad);
    setDetalles(item.detalles || '');
    setCategoria(item.categoria || detectCategoryFromTitle(item.actividad));
    setSheetOpen(true);
  };

  const groupedByMonth = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = actividades.filter((a) => {
      const d = parseLocalDate(a.fecha);
      if (d.getFullYear() !== selectedYear) return false;
      if (statusFilter === 'pendientes' && a.completado) return false;
      if (statusFilter === 'completadas' && !a.completado) return false;
      if (
        q &&
        !a.actividad.toLowerCase().includes(q) &&
        !(a.detalles || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const groups: Array<{ monthIndex: number; items: Actividad[] }> = [];
    for (let m = 0; m < 12; m++) {
      const items = filtered
        .filter((a) => parseLocalDate(a.fecha).getMonth() === m)
        .sort((a, b) => parseLocalDate(a.fecha).getTime() - parseLocalDate(b.fecha).getTime());
      if (items.length > 0) {
        groups.push({ monthIndex: m, items });
      }
    }
    return groups;
  }, [actividades, selectedYear, statusFilter, search]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Agenda Pastoral"
        subtitle={`Calendario ministerial ${selectedYear}`}
        rightActionIcon={canWrite ? 'plus' : 'bulletin-board'}
        rightActionLabel={canWrite ? 'Nueva' : 'Cartelera'}
        onRightAction={canWrite ? openCreate : () => onNavigate('cartelera')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={MD3_COLORS.secondary}
          />
        }
      >
        {/* Barra Superior: Año + Acceso a Cartelera PDF */}
        <View style={styles.topBarRow}>
          <View style={[styles.yearControl, SOFT_SHADOW]}>
            <SpringPressable
              haptic
              style={styles.yearBtn}
              onPress={() => setSelectedYear((y) => y - 1)}
            >
              <MaterialCommunityIcons name="chevron-left" size={22} color={MD3_COLORS.onSurface} />
            </SpringPressable>
            <Text style={styles.yearLabel}>{selectedYear}</Text>
            <SpringPressable
              haptic
              style={styles.yearBtn}
              onPress={() => setSelectedYear((y) => y + 1)}
            >
              <MaterialCommunityIcons name="chevron-right" size={22} color={MD3_COLORS.onSurface} />
            </SpringPressable>
          </View>

          <SpringPressable
            haptic
            onPress={() => onNavigate('cartelera')}
            style={[styles.carteleraPill, SOFT_SHADOW]}
          >
            <MaterialCommunityIcons
              name="bulletin-board"
              size={20}
              color={MD3_COLORS.secondary}
            />
            <Text style={styles.carteleraPillTxt}>Cartelera PDF</Text>
          </SpringPressable>
        </View>

        <FluidInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar culto o actividad..."
          icon="magnify"
          rightIcon={search ? 'close-circle' : undefined}
          onRightPress={() => setSearch('')}
          compact
        />

        <View style={{ marginBottom: 18 }}>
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

        {isLoading ? (
          <SkeletonList count={4} />
        ) : groupedByMonth.length === 0 ? (
          <EmptyState
            icon="calendar-blank-outline"
            title="Sin actividades en esta vista"
            subtitle={
              statusFilter === 'pendientes'
                ? 'Todo completado por ahora en este período.'
                : 'No encontramos actividades con ese filtro.'
            }
          />
        ) : (
          groupedByMonth.map((group, gIdx) => (
            <Animated.View
              key={group.monthIndex}
              entering={FadeInDown.duration(280).delay(Math.min(gIdx, 5) * 45)}
              layout={LinearTransition.springify().damping(22)}
              style={styles.monthSection}
            >
              <View style={styles.monthHeaderRow}>
                <Text style={styles.monthTitle}>{MONTH_NAMES[group.monthIndex]}</Text>
                <View style={styles.monthCountBadge}>
                  <Text style={styles.monthCountText}>{group.items.length}</Text>
                </View>
              </View>

              {group.items.map((act) => {
                const d = parseLocalDate(act.fecha);
                const catKey = act.categoria || detectCategoryFromTitle(act.actividad);
                const catMeta = CATEGORY_META[catKey] || CATEGORY_META.otro;

                return (
                  <Animated.View
                    key={act.id}
                    layout={LinearTransition.springify().damping(20)}
                    style={[
                      styles.actCard,
                      SOFT_SHADOW,
                      act.completado && styles.actCardDone,
                    ]}
                  >
                    <View style={styles.actMainRow}>
                      {canWrite && (
                        <SpringPressable
                          haptic
                          scaleDown={0.85}
                          onPress={() =>
                            toggleMutation.mutate({
                              id: act.id,
                              completado: !act.completado,
                            })
                          }
                          style={[
                            styles.checkCircle,
                            act.completado && styles.checkCircleDone,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={act.completado ? 'check' : 'circle-outline'}
                            size={22}
                            color={act.completado ? '#FFFFFF' : '#CBD5E1'}
                          />
                        </SpringPressable>
                      )}

                      <View style={[styles.dateBox, { backgroundColor: catMeta.bg }]}>
                        <Text style={[styles.dateBoxDay, { color: catMeta.text }]}>
                          {DAY_NAMES_SHORT[d.getDay()]}
                        </Text>
                        <Text style={[styles.dateBoxNum, { color: catMeta.text }]}>
                          {String(d.getDate()).padStart(2, '0')}
                        </Text>
                      </View>

                      <SpringPressable
                        onPress={canWrite ? () => openEdit(act) : undefined}
                        style={{ flex: 1 }}
                      >
                        <View style={styles.catChip}>
                          <View
                            style={[styles.catDot, { backgroundColor: catMeta.dot }]}
                          />
                          <Text style={[styles.catChipLabel, { color: catMeta.text }]}>
                            {catMeta.label}
                          </Text>
                        </View>

                        <Text
                          style={[
                            styles.actTitle,
                            act.completado && styles.actTitleDone,
                          ]}
                        >
                          {act.actividad}
                        </Text>

                        {act.detalles ? (
                          <Text style={styles.actDetails}>{act.detalles}</Text>
                        ) : null}
                      </SpringPressable>

                      {canWrite && (
                        <View style={{ gap: 6 }}>
                          <SpringPressable
                            haptic
                            onPress={() => openEdit(act)}
                            style={styles.miniIconBtn}
                          >
                            <MaterialCommunityIcons
                              name="pencil-outline"
                              size={18}
                              color="#475569"
                            />
                          </SpringPressable>
                          <SpringPressable
                            haptic
                            onPress={() => setDeleteTarget(act)}
                            style={[styles.miniIconBtn, { backgroundColor: '#FFF1F2' }]}
                          >
                            <MaterialCommunityIcons
                              name="trash-can-outline"
                              size={18}
                              color={MD3_COLORS.error}
                            />
                          </SpringPressable>
                        </View>
                      )}
                    </View>
                  </Animated.View>
                );
              })}
            </Animated.View>
          ))
        )}
      </ScrollView>

      <SmoothSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editingItem ? 'Editar Actividad' : 'Nueva Actividad'}
        subtitle="Planificación para el calendario congregacional"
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
              <SpringPressable
                key={key}
                haptic
                onPress={() => setCategoria(key)}
                style={[
                  styles.catSelectChip,
                  active && { backgroundColor: MD3_COLORS.primary },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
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
                  >
                    {meta.label}
                  </Text>
                </View>
              </SpringPressable>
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
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 120 },
  topBarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  yearControl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 4,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  yearBtn: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  yearLabel: {
    fontSize: 17.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    paddingHorizontal: 14,
  },
  carteleraPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 15,
    height: 48,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  carteleraPillTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  monthSection: {
    marginBottom: 22,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    marginLeft: 2,
  },
  monthTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.3,
  },
  monthCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 10,
  },
  monthCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  actCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 15,
    marginBottom: 11,
  },
  actCardDone: {
    opacity: 0.7,
  },
  actMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    backgroundColor: MD3_COLORS.tertiary,
    borderColor: MD3_COLORS.tertiary,
  },
  dateBox: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBoxDay: {
    fontSize: 10,
    fontWeight: '800',
  },
  dateBoxNum: {
    fontSize: 19,
    fontWeight: '900',
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  catDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  catChipLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  actTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    lineHeight: 21,
  },
  actTitleDone: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  actDetails: {
    fontSize: 13.5,
    color: MD3_COLORS.textMuted,
    marginTop: 2,
    lineHeight: 18,
  },
  miniIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: 13,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
  },
  catSelectText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
});
