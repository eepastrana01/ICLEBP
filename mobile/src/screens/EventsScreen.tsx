import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Linking,
} from 'react-native';
import { Text, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
import {
  canWriteModule,
  toIsoDateString,
  formatLempira,
  type EventoEspecial,
  type EventoParticipante,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  DatePickerField,
  ConfirmDialog,
  EmptyState,
  FluidInput,
  FluidSegmentedControl,
  FluidProgressBar,
  SmoothSheet,
  SpringPressable,
  SkeletonList,
} from '../components/MD3Components';
import { shareEventoPdf } from '../lib/pdfGenerator';

export default function EventsScreen({ onBack }: { onBack?: () => void }) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'eventos');

  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<'todos' | 'pendientes' | 'pagados'>('todos');
  const [search, setSearch] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);

  const [evtSheetOpen, setEvtSheetOpen] = useState(false);
  const [editingEvt, setEditingEvt] = useState<EventoEspecial | null>(null);
  const [evtNombre, setEvtNombre] = useState('');
  const [evtTipo, setEvtTipo] = useState('rifa');
  const [evtPrecio, setEvtPrecio] = useState('50');
  const [evtMeta, setEvtMeta] = useState('');
  const [evtFecha, setEvtFecha] = useState(toIsoDateString());
  const [evtDesc, setEvtDesc] = useState('');
  const [deleteEvt, setDeleteEvt] = useState<EventoEspecial | null>(null);

  const [partSheetOpen, setPartSheetOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<EventoParticipante | null>(null);
  const [partNombre, setPartNombre] = useState('');
  const [partTel, setPartTel] = useState('');
  const [partCant, setPartCant] = useState('1');
  const [partNumeros, setPartNumeros] = useState('');
  const [partMonto, setPartMonto] = useState('');
  const [partPagado, setPartPagado] = useState(false);
  const [partEntregado, setPartEntregado] = useState(false);
  const [partNotas, setPartNotas] = useState('');
  const [deletePart, setDeletePart] = useState<EventoParticipante | null>(null);

  const {
    data: eventos = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<EventoEspecial[]>({
    queryKey: ['eventos'],
    queryFn: async () => (await api.get('/eventos')).data,
  });

  const activeEvento = useMemo(() => {
    if (eventos.length === 0) return null;
    if (selectedEventId) {
      const found = eventos.find((e) => e.id === selectedEventId);
      if (found) return found;
    }
    return eventos[0];
  }, [eventos, selectedEventId]);

  const activeId = activeEvento?.id || null;

  const {
    data: participantes = [],
    refetch: refPart,
    isRefetching: isRefPart,
  } = useQuery<EventoParticipante[]>({
    queryKey: ['eventos', activeId, 'participantes'],
    queryFn: async () => {
      if (!activeId) return [];
      return (await api.get(`/eventos/${activeId}/participantes`)).data;
    },
    enabled: Boolean(activeId),
  });

  const saveEvtMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        nombre: evtNombre.trim(),
        tipo: evtTipo,
        precio_boleto: parseFloat(evtPrecio) || 0,
        meta_recaudacion: evtMeta.trim() ? parseFloat(evtMeta) : null,
        fecha_evento: evtFecha || null,
        descripcion: evtDesc.trim() || null,
      };
      if (editingEvt) {
        return api.put(`/eventos/${editingEvt.id}`, payload);
      }
      return api.post('/eventos', payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      if (!editingEvt && res.data?.id) setSelectedEventId(res.data.id);
      setEvtSheetOpen(false);
      showToast(editingEvt ? 'Actividad actualizada' : 'Actividad creada', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al guardar evento', 'error'),
  });

  const toggleCloseEvtMutation = useMutation({
    mutationFn: (evt: EventoEspecial) =>
      api.put(`/eventos/${evt.id}`, { activo: !evt.activo }),
    onSuccess: (_, evt) => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      showToast(
        evt.activo ? 'Actividad cerrada oficialmente' : 'Actividad reabierta',
        'success'
      );
    },
  });

  const deleteEvtMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/eventos/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      setDeleteEvt(null);
      setSelectedEventId(null);
      showToast('Actividad eliminada', 'info');
    },
  });

  const savePartMutation = useMutation({
    mutationFn: async () => {
      if (!activeEvento) return;
      const cant = Math.max(1, parseInt(partCant || '1', 10) || 1);
      const calcMonto =
        partMonto.trim() !== ''
          ? parseFloat(partMonto)
          : cant * (activeEvento.precio_boleto || 0);

      if (editingPart) {
        return api.put(`/eventos/participantes/${editingPart.id}`, {
          nombre_persona: partNombre.trim(),
          telefono: partTel.trim() || null,
          cantidad_boletos: cant,
          numeros_boletos: partNumeros.trim() || null,
          monto_total: calcMonto,
          pagado: partPagado,
          entregado: partEntregado,
          notas: partNotas.trim() || null,
        });
      }
      return api.post('/eventos/participantes', {
        evento_id: activeEvento.id,
        nombre_persona: partNombre.trim(),
        telefono: partTel.trim() || null,
        cantidad_boletos: cant,
        numeros_boletos: partNumeros.trim() || null,
        monto_total: calcMonto,
        pagado: partPagado,
        entregado: partEntregado,
        notas: partNotas.trim() || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      queryClient.invalidateQueries({
        queryKey: ['eventos', activeId, 'participantes'],
      });
      setPartSheetOpen(false);
      showToast(
        editingPart ? 'Participante actualizado' : 'Boletos anotados correctamente',
        'success'
      );
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al guardar participante', 'error'),
  });

  const togglePagoMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/eventos/participantes/${id}/toggle-pago`),
    onMutate: async (id: number) => {
      Haptics.selectionAsync().catch(() => {});
      const qKey = ['eventos', activeId, 'participantes'];
      await queryClient.cancelQueries({ queryKey: qKey });
      const prev = queryClient.getQueryData<EventoParticipante[]>(qKey);
      if (prev) {
        queryClient.setQueryData<EventoParticipante[]>(
          qKey,
          prev.map((p) => (p.id === id ? { ...p, pagado: !p.pagado } : p))
        );
      }
      return { prev };
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['eventos', activeId, 'participantes'], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      queryClient.invalidateQueries({
        queryKey: ['eventos', activeId, 'participantes'],
      });
    },
  });

  const toggleEntregaMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/eventos/participantes/${id}/toggle-entrega`),
    onMutate: async (id: number) => {
      Haptics.selectionAsync().catch(() => {});
      const qKey = ['eventos', activeId, 'participantes'];
      await queryClient.cancelQueries({ queryKey: qKey });
      const prev = queryClient.getQueryData<EventoParticipante[]>(qKey);
      if (prev) {
        queryClient.setQueryData<EventoParticipante[]>(
          qKey,
          prev.map((p) => (p.id === id ? { ...p, entregado: !p.entregado } : p))
        );
      }
      return { prev };
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['eventos', activeId, 'participantes'], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      queryClient.invalidateQueries({
        queryKey: ['eventos', activeId, 'participantes'],
      });
    },
  });

  const deletePartMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/eventos/participantes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      queryClient.invalidateQueries({
        queryKey: ['eventos', activeId, 'participantes'],
      });
      setDeletePart(null);
      showToast('Participante eliminado', 'info');
    },
  });

  const openNewEvent = () => {
    setEditingEvt(null);
    setEvtNombre('');
    setEvtTipo('rifa');
    setEvtPrecio('50');
    setEvtMeta('');
    setEvtFecha(toIsoDateString());
    setEvtDesc('');
    setEvtSheetOpen(true);
  };

  const openEditEvent = (evt: EventoEspecial) => {
    setEditingEvt(evt);
    setEvtNombre(evt.nombre);
    setEvtTipo(evt.tipo || 'rifa');
    setEvtPrecio(String(evt.precio_boleto || 0));
    setEvtMeta(evt.meta_recaudacion ? String(evt.meta_recaudacion) : '');
    setEvtFecha(evt.fecha_evento ? evt.fecha_evento.split('T')[0] : toIsoDateString());
    setEvtDesc(evt.descripcion || '');
    setEvtSheetOpen(true);
  };

  const openNewPart = () => {
    setEditingPart(null);
    setPartNombre('');
    setPartTel('');
    setPartCant('1');
    setPartNumeros('');
    setPartMonto('');
    setPartPagado(false);
    setPartEntregado(true);
    setPartNotas('');
    setPartSheetOpen(true);
  };

  const openEditPart = (p: EventoParticipante) => {
    setEditingPart(p);
    setPartNombre(p.nombre_persona);
    setPartTel(p.telefono || '');
    setPartCant(String(p.cantidad_boletos || 1));
    setPartNumeros(p.numeros_boletos || '');
    setPartMonto(String(p.monto_total || 0));
    setPartPagado(p.pagado);
    setPartEntregado(p.entregado);
    setPartNotas(p.notas || '');
    setPartSheetOpen(true);
  };

  const filteredPart = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participantes.filter((p) => {
      if (filterStatus === 'pendientes' && p.pagado) return false;
      if (filterStatus === 'pagados' && !p.pagado) return false;
      if (
        q &&
        !p.nombre_persona.toLowerCase().includes(q) &&
        !(p.numeros_boletos || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [participantes, filterStatus, search]);

  const kpis = useMemo(() => {
    const cobrado = participantes
      .filter((p) => p.pagado)
      .reduce((s, p) => s + (p.monto_total || 0), 0);
    const pendiente = participantes
      .filter((p) => !p.pagado)
      .reduce((s, p) => s + (p.monto_total || 0), 0);
    const total = cobrado + pendiente;
    const pct = total > 0 ? Math.round((cobrado / total) * 100) : 0;
    const boletos = participantes.reduce((s, p) => s + (p.cantidad_boletos || 0), 0);
    return { cobrado, pendiente, boletos, pct };
  }, [participantes]);

  const handleExportPdf = async () => {
    if (!activeEvento) return;
    setExportingPdf(true);
    try {
      await shareEventoPdf(activeEvento, participantes);
    } catch {
      showToast('No se pudo exportar el PDF', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Rifas y Eventos"
        subtitle="Control de boletos y recaudación"
        onBack={onBack}
        rightActionIcon={canWrite ? 'plus' : undefined}
        rightActionLabel={canWrite ? 'Nueva' : undefined}
        onRightAction={canWrite ? openNewEvent : undefined}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching || isRefPart}
            onRefresh={() => {
              refetch();
              refPart();
            }}
            tintColor={MD3_COLORS.secondary}
          />
        }
      >
        {isLoading ? (
          <SkeletonList count={3} />
        ) : eventos.length === 0 ? (
          <EmptyState
            icon="ticket-outline"
            title="Sin rifas o eventos"
            subtitle="Crea una nueva actividad pro-fondos para llevar el control de boletos y cobros."
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 14 }}
            >
              {eventos.map((ev) => {
                const selected = ev.id === activeEvento?.id;
                return (
                  <SpringPressable
                    key={ev.id}
                    haptic
                    onPress={() => setSelectedEventId(ev.id)}
                    style={[styles.eventTab, SOFT_SHADOW, selected && styles.eventTabActive]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: ev.activo ? '#10B981' : '#94A3B8',
                        }}
                      />
                      <Text
                        style={[
                          styles.eventTabTxt,
                          selected && { color: '#FFFFFF' },
                        ]}
                      >
                        {ev.nombre}
                      </Text>
                    </View>
                  </SpringPressable>
                );
              })}
            </ScrollView>

            {activeEvento && (
              <>
                <View style={[styles.eventHero, SOFT_SHADOW]}>
                  <View style={styles.eventHeroTop}>
                    <View style={{ flex: 1 }}>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: activeEvento.activo ? '#ECFDF5' : '#F1F5F9',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '900',
                            color: activeEvento.activo ? '#059669' : '#64748B',
                          }}
                        >
                          {activeEvento.activo ? 'ACTIVIDAD EN CURSO' : 'ACTIVIDAD CERRADA'}
                        </Text>
                      </View>
                      <Text style={styles.eventName}>{activeEvento.nombre}</Text>
                      <Text style={styles.eventPrice}>
                        Boleto: {formatLempira(activeEvento.precio_boleto)} • {kpis.boletos} boletos
                      </Text>
                    </View>
                  </View>

                  <View style={{ marginVertical: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: MD3_COLORS.textMuted }}>
                        Progreso de cobro
                      </Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#059669' }}>
                        {kpis.pct}% cobrado
                      </Text>
                    </View>
                    <FluidProgressBar progress={kpis.pct} color="#10B981" height={8} />
                  </View>

                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiItem}>
                      <Text style={[styles.kpiVal, { color: '#059669' }]}>
                        {formatLempira(kpis.cobrado)}
                      </Text>
                      <Text style={styles.kpiLbl}>Cobrado</Text>
                    </View>
                    <View style={styles.kpiItem}>
                      <Text style={[styles.kpiVal, { color: '#D97706' }]}>
                        {formatLempira(kpis.pendiente)}
                      </Text>
                      <Text style={styles.kpiLbl}>Por Cobrar</Text>
                    </View>
                  </View>

                  <View style={styles.heroButtons}>
                    {canWrite && activeEvento.activo && (
                      <ActionButton
                        label="Anotar Participante / Boletos"
                        icon="account-plus-outline"
                        variant="primary"
                        onPress={openNewPart}
                        fullWidth
                      />
                    )}
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <ActionButton
                          label={exportingPdf ? 'Generando...' : 'Reporte PDF'}
                          icon="file-pdf-box"
                          variant="secondary"
                          compact
                          loading={exportingPdf}
                          onPress={handleExportPdf}
                          fullWidth
                        />
                      </View>
                      {canWrite && (
                        <>
                          <ActionButton
                            label={activeEvento.activo ? 'Cerrar' : 'Reabrir'}
                            icon={activeEvento.activo ? 'lock-outline' : 'lock-open-outline'}
                            variant="tonal"
                            compact
                            onPress={() => toggleCloseEvtMutation.mutate(activeEvento)}
                          />
                          <ActionButton
                            label=""
                            icon="pencil-outline"
                            variant="tonal"
                            compact
                            onPress={() => openEditEvent(activeEvento)}
                          />
                          <ActionButton
                            label=""
                            icon="trash-can-outline"
                            variant="danger"
                            compact
                            onPress={() => setDeleteEvt(activeEvento)}
                          />
                        </>
                      )}
                    </View>
                  </View>
                </View>

                <FluidInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Buscar persona o N° boleto..."
                  icon="magnify"
                  rightIcon={search ? 'close-circle' : undefined}
                  onRightPress={() => setSearch('')}
                  compact
                />

                <View style={{ marginBottom: 14 }}>
                  <FluidSegmentedControl
                    value={filterStatus}
                    onChange={setFilterStatus}
                    options={[
                      { key: 'todos', label: 'Todos' },
                      { key: 'pendientes', label: 'Por Cobrar' },
                      { key: 'pagados', label: 'Pagados' },
                    ]}
                  />
                </View>

                {filteredPart.length === 0 ? (
                  <EmptyState
                    icon="cash-multiple"
                    title="Sin participantes en esta vista"
                    subtitle="Anota personas y sus números de boleto con el botón superior."
                  />
                ) : (
                  filteredPart.map((p) => (
                    <View
                      key={p.id}
                      style={[styles.partCard, SOFT_SHADOW]}
                    >
                      <View style={styles.partTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.partName}>{p.nombre_persona}</Text>
                          <Text style={styles.partTickets}>
                            {p.cantidad_boletos} {p.cantidad_boletos === 1 ? 'boleto' : 'boletos'}
                            {p.numeros_boletos ? ` • N° ${p.numeros_boletos}` : ''}
                          </Text>
                        </View>
                        <Text style={styles.partTotal}>{formatLempira(p.monto_total)}</Text>
                      </View>

                      <View style={styles.togglesRow}>
                        <SpringPressable
                          haptic
                          scaleDown={0.94}
                          disabled={!canWrite || !activeEvento.activo}
                          onPress={() => togglePagoMutation.mutate(p.id)}
                          style={[
                            styles.toggleBtn,
                            p.pagado ? styles.togglePaid : styles.toggleUnpaid,
                          ]}
                        >
                          <View style={styles.toggleInner}>
                            <MaterialCommunityIcons
                              name={p.pagado ? 'check-circle' : 'clock-outline'}
                              size={19}
                              color={p.pagado ? '#059669' : '#B45309'}
                            />
                            <Text
                              style={[
                                styles.toggleTxt,
                                { color: p.pagado ? '#059669' : '#B45309' },
                              ]}
                            >
                              {p.pagado ? 'PAGADO' : 'POR PAGAR'}
                            </Text>
                          </View>
                        </SpringPressable>

                        <SpringPressable
                          haptic
                          scaleDown={0.94}
                          disabled={!canWrite || !activeEvento.activo}
                          onPress={() => toggleEntregaMutation.mutate(p.id)}
                          style={[
                            styles.toggleBtn,
                            p.entregado ? styles.toggleDelivered : styles.toggleNotDelivered,
                          ]}
                        >
                          <View style={styles.toggleInner}>
                            <MaterialCommunityIcons
                              name={
                                p.entregado
                                  ? 'ticket-confirmation'
                                  : 'ticket-confirmation-outline'
                              }
                              size={19}
                              color={p.entregado ? '#1D4ED8' : '#64748B'}
                            />
                            <Text
                              style={[
                                styles.toggleTxt,
                                { color: p.entregado ? '#1D4ED8' : '#64748B' },
                              ]}
                            >
                              {p.entregado ? 'ENTREGADO' : 'SIN ENTREGAR'}
                            </Text>
                          </View>
                        </SpringPressable>
                      </View>

                      {(p.telefono || (canWrite && activeEvento.activo)) && (
                        <View style={styles.partActions}>
                          {p.telefono ? (
                            <ActionButton
                              label="Llamar"
                              icon="phone-outline"
                              variant="tonal"
                              compact
                              onPress={() => Linking.openURL(`tel:${p.telefono}`)}
                            />
                          ) : null}
                          {canWrite && activeEvento.activo && (
                            <>
                              <ActionButton
                                label="Editar"
                                icon="pencil-outline"
                                variant="tonal"
                                compact
                                onPress={() => openEditPart(p)}
                              />
                              <ActionButton
                                label=""
                                icon="trash-can-outline"
                                variant="danger"
                                compact
                                onPress={() => setDeletePart(p)}
                              />
                            </>
                          )}
                        </View>
                      )}
                    </View>
                  ))
                )}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* SmoothSheet Evento */}
      <SmoothSheet
        visible={evtSheetOpen}
        onClose={() => setEvtSheetOpen(false)}
        title={editingEvt ? 'Editar Rifa / Evento' : 'Nueva Actividad'}
        subtitle="Configuración de recaudación pro-fondos"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setEvtSheetOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Guardar"
                icon="check"
                loading={saveEvtMutation.isPending}
                onPress={() => evtNombre.trim() && saveEvtMutation.mutate()}
                fullWidth
              />
            </View>
          </View>
        }
      >
        <FluidInput
          label="Nombre de la Actividad"
          value={evtNombre}
          onChangeText={setEvtNombre}
          placeholder="Ej. Sorteo Navideño Pro-Templo"
          icon="ticket-outline"
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="Precio Boleto (L.)"
              value={evtPrecio}
              onChangeText={setEvtPrecio}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="Meta (Opcional)"
              value={evtMeta}
              onChangeText={setEvtMeta}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
          </View>
        </View>

        <DatePickerField
          label="Fecha del Evento"
          value={evtFecha}
          onChange={setEvtFecha}
        />

        <FluidInput
          label="Descripción o Premios"
          value={evtDesc}
          onChangeText={setEvtDesc}
          multiline
        />
      </SmoothSheet>

      {/* SmoothSheet Participante */}
      <SmoothSheet
        visible={partSheetOpen}
        onClose={() => setPartSheetOpen(false)}
        title={editingPart ? 'Editar Participante' : 'Anotar Participante'}
        subtitle="Control de talonario y cobro"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setPartSheetOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Guardar"
                icon="check"
                loading={savePartMutation.isPending}
                onPress={() => partNombre.trim() && savePartMutation.mutate()}
                fullWidth
              />
            </View>
          </View>
        }
      >
        <FluidInput
          label="Nombre de la Persona"
          value={partNombre}
          onChangeText={setPartNombre}
          placeholder="Ej. Hno. Carlos Pineda"
          icon="account-outline"
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="Cant. Boletos"
              value={partCant}
              onChangeText={setPartCant}
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="N° de Boletos"
              value={partNumeros}
              onChangeText={setPartNumeros}
              placeholder="Ej. 15, 16"
            />
          </View>
        </View>

        <FluidInput
          label="Teléfono (Opcional)"
          value={partTel}
          onChangeText={setPartTel}
          keyboardType="phone-pad"
          placeholder="Ej. 9988-7766"
          icon="phone-outline"
        />

        <SpringPressable
          haptic
          onPress={() => setPartPagado((v) => !v)}
          style={styles.switchRow}
        >
          <Text style={styles.switchTitle}>¿Ya dejó pagado?</Text>
          <Switch value={partPagado} onValueChange={setPartPagado} />
        </SpringPressable>

        <SpringPressable
          haptic
          onPress={() => setPartEntregado((v) => !v)}
          style={styles.switchRow}
        >
          <Text style={styles.switchTitle}>¿Boletos entregados?</Text>
          <Switch value={partEntregado} onValueChange={setPartEntregado} />
        </SpringPressable>
      </SmoothSheet>

      <ConfirmDialog
        visible={Boolean(deleteEvt)}
        title="Eliminar rifa o evento"
        message={`¿Seguro que deseas eliminar "${deleteEvt?.nombre}" y todos sus participantes?`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeleteEvt(null)}
        onConfirm={() => deleteEvt && deleteEvtMutation.mutate(deleteEvt.id)}
      />

      <ConfirmDialog
        visible={Boolean(deletePart)}
        title="Eliminar participante"
        message={`¿Deseas quitar a "${deletePart?.nombre_persona}" de la lista?`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeletePart(null)}
        onConfirm={() => deletePart && deletePartMutation.mutate(deletePart.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  eventTab: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    justifyContent: 'center',
  },
  eventTabActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  eventTabTxt: { fontSize: 14.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  eventHero: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 20,
    marginBottom: 14,
  },
  eventHeroTop: { flexDirection: 'row', justifyContent: 'space-between' },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
    marginBottom: 6,
  },
  eventName: { fontSize: 21, fontWeight: '900', color: MD3_COLORS.onSurface },
  eventPrice: { fontSize: 13.5, fontWeight: '700', color: MD3_COLORS.textMuted, marginTop: 2 },
  kpiGrid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  kpiItem: {
    flex: 1,
    backgroundColor: '#F4F6FA',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
  },
  kpiVal: { fontSize: 17, fontWeight: '900', color: MD3_COLORS.onSurface },
  kpiLbl: { fontSize: 11.5, fontWeight: '700', color: MD3_COLORS.textMuted, marginTop: 2 },
  heroButtons: { gap: 10 },
  partCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 16,
    marginBottom: 11,
  },
  partTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  partName: { fontSize: 16.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  partTickets: { fontSize: 13.5, fontWeight: '600', color: MD3_COLORS.textMuted, marginTop: 2 },
  partTotal: { fontSize: 17, fontWeight: '900', color: MD3_COLORS.onSurface },
  togglesRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  toggleBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  togglePaid: { backgroundColor: '#ECFDF5' },
  toggleUnpaid: { backgroundColor: '#FFFBEB' },
  toggleDelivered: { backgroundColor: '#EFF6FF' },
  toggleNotDelivered: { backgroundColor: '#F4F6FA' },
  toggleInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleTxt: { fontSize: 12.5, fontWeight: '900' },
  partActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.045)',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F4F6FA',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  switchTitle: { fontSize: 15.5, fontWeight: '800', color: MD3_COLORS.onSurface },
});
