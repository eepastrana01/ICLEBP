import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal as RNModal,
  Pressable,
} from 'react-native';
import { Text, TextInput, TouchableRipple } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, CATEGORY_META } from '../theme/md3Theme';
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

  const [modalOpen, setModalOpen] = useState(false);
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
    onError: () => showToast('No se pudo cambiar el estado de la actividad', 'error'),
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
      setModalOpen(false);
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
    setModalOpen(true);
  };

  const openEdit = (item: Actividad) => {
    setEditingItem(item);
    setFecha(item.fecha.split('T')[0]);
    setTitulo(item.actividad);
    setDetalles(item.detalles || '');
    setCategoria(item.categoria || detectCategoryFromTitle(item.actividad));
    setModalOpen(true);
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
        subtitle={`Planificación anual ${selectedYear}`}
        rightActionIcon={canWrite ? 'plus' : 'bulletin-board'}
        rightActionLabel={canWrite ? 'Nueva' : 'Cartelera'}
        onRightAction={canWrite ? openCreate : () => onNavigate('cartelera')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        {/* Acceso rápido a Cartelera Mensual + Selector de Año */}
        <View style={styles.topBarRow}>
          <View style={styles.yearControl}>
            <TouchableRipple
              borderless
              style={styles.yearBtn}
              onPress={() => setSelectedYear((y) => y - 1)}
            >
              <MaterialCommunityIcons name="chevron-left" size={24} color={MD3_COLORS.onSurface} />
            </TouchableRipple>
            <Text style={styles.yearLabel}>{selectedYear}</Text>
            <TouchableRipple
              borderless
              style={styles.yearBtn}
              onPress={() => setSelectedYear((y) => y + 1)}
            >
              <MaterialCommunityIcons name="chevron-right" size={24} color={MD3_COLORS.onSurface} />
            </TouchableRipple>
          </View>

          <TouchableRipple
            borderless
            onPress={() => onNavigate('cartelera')}
            style={styles.carteleraShortcut}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <MaterialCommunityIcons
                name="file-pdf-box"
                size={22}
                color={MD3_COLORS.secondary}
              />
              <Text style={styles.carteleraShortcutText}>Cartelera PDF</Text>
            </View>
          </TouchableRipple>
        </View>

        {/* Buscador claro */}
        <TextInput
          mode="outlined"
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar culto o actividad..."
          style={styles.searchInput}
          outlineStyle={{ borderRadius: 16, borderColor: MD3_COLORS.outlineVariant }}
          left={<TextInput.Icon icon="magnify" />}
          right={
            search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : null
          }
        />

        {/* Filtro Segmentado Material Design 3 */}
        <View style={styles.segmentedBar}>
          {(
            [
              { key: 'pendientes', label: 'Pendientes' },
              { key: 'todas', label: 'Todas' },
              { key: 'completadas', label: 'Completadas' },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <TouchableRipple
                key={tab.key}
                borderless
                onPress={() => setStatusFilter(tab.key)}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {tab.label}
                </Text>
              </TouchableRipple>
            );
          })}
        </View>

        {/* Listado por Mes */}
        {groupedByMonth.length === 0 ? (
          <EmptyState
            icon="calendar-blank-outline"
            title="Sin actividades para mostrar"
            subtitle={
              statusFilter === 'pendientes'
                ? 'No hay actividades pendientes en este período.'
                : 'No se encontraron actividades con este filtro.'
            }
          />
        ) : (
          groupedByMonth.map((group) => (
            <View key={group.monthIndex} style={styles.monthSection}>
              <View style={styles.monthHeaderRow}>
                <Text style={styles.monthTitle}>{MONTH_NAMES[group.monthIndex]}</Text>
                <View style={styles.monthCountBadge}>
                  <Text style={styles.monthCountText}>
                    {group.items.length} {group.items.length === 1 ? 'actividad' : 'actividades'}
                  </Text>
                </View>
              </View>

              {group.items.map((act) => {
                const d = parseLocalDate(act.fecha);
                const catKey = act.categoria || detectCategoryFromTitle(act.actividad);
                const catMeta = CATEGORY_META[catKey] || CATEGORY_META.otro;

                return (
                  <View
                    key={act.id}
                    style={[styles.actCard, act.completado && styles.actCardDone]}
                  >
                    <View style={styles.actMainRow}>
                      {/* Checkbox Circular Táctil de 46dp */}
                      {canWrite && (
                        <TouchableRipple
                          borderless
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
                            size={24}
                            color={act.completado ? '#FFFFFF' : MD3_COLORS.outline}
                          />
                        </TouchableRipple>
                      )}

                      {/* Insignia de Fecha Sobria MD3 */}
                      <View style={styles.dateBox}>
                        <Text style={styles.dateBoxDay}>{DAY_NAMES_SHORT[d.getDay()]}</Text>
                        <Text style={styles.dateBoxNum}>
                          {String(d.getDate()).padStart(2, '0')}
                        </Text>
                      </View>

                      {/* Contenido */}
                      <View style={{ flex: 1 }}>
                        <View style={styles.catChip}>
                          <View
                            style={[styles.catDot, { backgroundColor: catMeta.dot }]}
                          />
                          <Text style={styles.catChipLabel}>{catMeta.label}</Text>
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
                      </View>
                    </View>

                    {canWrite && (
                      <View style={styles.cardFooterActions}>
                        <TouchableRipple
                          borderless
                          onPress={() => openEdit(act)}
                          style={styles.smallActionChip}
                        >
                          <View style={styles.smallActionInner}>
                            <MaterialCommunityIcons
                              name="pencil-outline"
                              size={18}
                              color={MD3_COLORS.onSurface}
                            />
                            <Text style={styles.smallActionText}>Editar</Text>
                          </View>
                        </TouchableRipple>

                        <TouchableRipple
                          borderless
                          onPress={() => setDeleteTarget(act)}
                          style={[
                            styles.smallActionChip,
                            { backgroundColor: MD3_COLORS.errorContainer },
                          ]}
                        >
                          <View style={styles.smallActionInner}>
                            <MaterialCommunityIcons
                              name="trash-can-outline"
                              size={18}
                              color={MD3_COLORS.error}
                            />
                            <Text
                              style={[styles.smallActionText, { color: MD3_COLORS.error }]}
                            >
                              Eliminar
                            </Text>
                          </View>
                        </TouchableRipple>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      {/* Modal Crear / Editar Actividad */}
      <RNModal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Editar Actividad' : 'Nueva Actividad'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <DatePickerField
                label="Fecha de la actividad"
                value={fecha}
                onChange={setFecha}
              />

              <Text style={styles.inputLabel}>Nombre de la actividad</Text>
              <TextInput
                mode="outlined"
                value={titulo}
                onChangeText={setTitulo}
                placeholder="Ej. Culto Dominical de Adoración"
                style={styles.modalInput}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.inputLabel}>Categoría</Text>
              <View style={styles.catGrid}>
                {Object.entries(CATEGORY_META).map(([key, meta]) => {
                  const active = categoria === key;
                  return (
                    <TouchableRipple
                      key={key}
                      borderless
                      onPress={() => setCategoria(key)}
                      style={[
                        styles.catSelectChip,
                        active && {
                          backgroundColor: MD3_COLORS.primary,
                          borderColor: MD3_COLORS.primary,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MaterialCommunityIcons
                          name={meta.icon as any}
                          size={18}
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
                    </TouchableRipple>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Detalles u horario (Opcional)</Text>
              <TextInput
                mode="outlined"
                value={detalles}
                onChangeText={setDetalles}
                placeholder="Ej. 9:30 AM • Traer ofrenda especial"
                multiline
                numberOfLines={2}
                style={styles.modalInput}
                outlineStyle={{ borderRadius: 16 }}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setModalOpen(false)}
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
                      showToast('Escribe el nombre de la actividad', 'error');
                      return;
                    }
                    saveMutation.mutate();
                  }}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </RNModal>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Eliminar actividad"
        message={`¿Seguro que deseas eliminar "${deleteTarget?.actividad}" de la agenda?`}
        confirmLabel="Sí, eliminar"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { padding: 16, paddingBottom: 36 },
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 4,
  },
  yearBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearLabel: {
    fontSize: 18,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    paddingHorizontal: 12,
  },
  carteleraShortcut: {
    backgroundColor: MD3_COLORS.secondaryContainer,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 50,
    justifyContent: 'center',
  },
  carteleraShortcutText: {
    fontSize: 14,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
    fontSize: 16,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    padding: 4,
    marginBottom: 18,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
    color: MD3_COLORS.onSurfaceVariant,
  },
  segmentTextActive: {
    color: MD3_COLORS.onSurface,
    fontWeight: '800',
  },
  monthSection: {
    marginBottom: 20,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  monthCountBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  monthCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
  },
  actCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 15,
    marginBottom: 10,
  },
  actCardDone: {
    backgroundColor: '#F8FAFC',
    opacity: 0.78,
  },
  actMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.8,
    borderColor: MD3_COLORS.outline,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    backgroundColor: MD3_COLORS.tertiary,
    borderColor: MD3_COLORS.tertiary,
  },
  dateBox: {
    width: 56,
    height: 56,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBoxDay: {
    fontSize: 11,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
  },
  dateBoxNum: {
    fontSize: 20,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 6,
    marginBottom: 4,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  catChipLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  actTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    lineHeight: 22,
  },
  actTitleDone: {
    textDecorationLine: 'line-through',
    color: MD3_COLORS.textMuted,
  },
  actDetails: {
    fontSize: 14,
    color: MD3_COLORS.onSurfaceVariant,
    marginTop: 3,
    lineHeight: 19,
  },
  cardFooterActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  smallActionChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 12,
    justifyContent: 'center',
  },
  smallActionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    fontSize: 16,
    marginBottom: 14,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  catSelectChip: {
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
  },
  catSelectText: {
    fontSize: 14,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
});
