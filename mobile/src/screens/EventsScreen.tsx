import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal as RNModal,
  Pressable,
  Linking,
} from 'react-native';
import { Text, TextInput, TouchableRipple, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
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

  // Modal Evento
  const [evtModalOpen, setEvtModalOpen] = useState(false);
  const [editingEvt, setEditingEvt] = useState<EventoEspecial | null>(null);
  const [evtNombre, setEvtNombre] = useState('');
  const [evtTipo, setEvtTipo] = useState('rifa');
  const [evtPrecio, setEvtPrecio] = useState('50');
  const [evtMeta, setEvtMeta] = useState('');
  const [evtFecha, setEvtFecha] = useState(toIsoDateString());
  const [evtDesc, setEvtDesc] = useState('');
  const [deleteEvt, setDeleteEvt] = useState<EventoEspecial | null>(null);

  // Modal Participante
  const [partModalOpen, setPartModalOpen] = useState(false);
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
      setEvtModalOpen(false);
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
      setPartModalOpen(false);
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
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      queryClient.invalidateQueries({
        queryKey: ['eventos', activeId, 'participantes'],
      });
    },
  });

  const toggleEntregaMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/eventos/participantes/${id}/toggle-entrega`),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
    setEvtModalOpen(true);
  };

  const openEditEvent = (evt: EventoEspecial) => {
    setEditingEvt(evt);
    setEvtNombre(evt.nombre);
    setEvtTipo(evt.tipo || 'rifa');
    setEvtPrecio(String(evt.precio_boleto || 0));
    setEvtMeta(evt.meta_recaudacion ? String(evt.meta_recaudacion) : '');
    setEvtFecha(evt.fecha_evento ? evt.fecha_evento.split('T')[0] : toIsoDateString());
    setEvtDesc(evt.descripcion || '');
    setEvtModalOpen(true);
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
    setPartModalOpen(true);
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
    setPartModalOpen(true);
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
    const boletos = participantes.reduce((s, p) => s + (p.cantidad_boletos || 0), 0);
    return { cobrado, pendiente, boletos };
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
        rightActionLabel={canWrite ? 'Nueva Rifa' : undefined}
        onRightAction={canWrite ? openNewEvent : undefined}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching || isLoading || isRefPart}
            onRefresh={() => {
              refetch();
              refPart();
            }}
          />
        }
      >
        {/* Selector de Eventos */}
        {eventos.length === 0 ? (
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
                  <TouchableRipple
                    key={ev.id}
                    borderless
                    onPress={() => setSelectedEventId(ev.id)}
                    style={[styles.eventTab, selected && styles.eventTabActive]}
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
                  </TouchableRipple>
                );
              })}
            </ScrollView>

            {activeEvento && (
              <>
                {/* Cabecera del Evento Seleccionado */}
                <View style={styles.eventHero}>
                  <View style={styles.eventHeroTop}>
                    <View style={{ flex: 1 }}>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: activeEvento.activo ? '#D1FAE5' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '900',
                            color: activeEvento.activo ? '#065F46' : '#475569',
                          }}
                        >
                          {activeEvento.activo ? 'ACTIVIDAD ABIERTA' : 'ACTIVIDAD CERRADA'}
                        </Text>
                      </View>
                      <Text style={styles.eventName}>{activeEvento.nombre}</Text>
                      <Text style={styles.eventPrice}>
                        Valor boleto: {formatLempira(activeEvento.precio_boleto)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.kpiGrid}>
                    <View style={styles.kpiItem}>
                      <Text style={[styles.kpiVal, { color: '#047857' }]}>
                        {formatLempira(kpis.cobrado)}
                      </Text>
                      <Text style={styles.kpiLbl}>Cobrado</Text>
                    </View>
                    <View style={styles.kpiItem}>
                      <Text style={[styles.kpiVal, { color: '#B45309' }]}>
                        {formatLempira(kpis.pendiente)}
                      </Text>
                      <Text style={styles.kpiLbl}>Por Cobrar</Text>
                    </View>
                    <View style={styles.kpiItem}>
                      <Text style={styles.kpiVal}>{kpis.boletos}</Text>
                      <Text style={styles.kpiLbl}>Boletos</Text>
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
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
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
                            label={activeEvento.activo ? 'Cerrar Rifa' : 'Reabrir'}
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

                {/* Filtros de Participantes */}
                <TextInput
                  mode="outlined"
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Buscar persona o número de boleto..."
                  style={styles.search}
                  outlineStyle={{ borderRadius: 16, borderColor: MD3_COLORS.outlineVariant }}
                  left={<TextInput.Icon icon="magnify" />}
                  right={
                    search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : null
                  }
                />

                <View style={styles.segmented}>
                  {(
                    [
                      { k: 'todos', l: 'Todos' },
                      { k: 'pendientes', l: 'Por Cobrar' },
                      { k: 'pagados', l: 'Pagados' },
                    ] as const
                  ).map((f) => {
                    const active = filterStatus === f.k;
                    return (
                      <TouchableRipple
                        key={f.k}
                        borderless
                        onPress={() => setFilterStatus(f.k)}
                        style={[styles.segBtn, active && styles.segBtnActive]}
                      >
                        <Text style={[styles.segTxt, active && styles.segTxtActive]}>
                          {f.l}
                        </Text>
                      </TouchableRipple>
                    );
                  })}
                </View>

                {/* Lista de Participantes */}
                {filteredPart.length === 0 ? (
                  <EmptyState
                    icon="cash-multiple"
                    title="Sin participantes en esta vista"
                    subtitle="Anota personas y sus números de boleto con el botón superior."
                  />
                ) : (
                  filteredPart.map((p) => (
                    <View key={p.id} style={styles.partCard}>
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

                      {/* Botones Táctiles Grandes de Pago y Entrega */}
                      <View style={styles.togglesRow}>
                        <TouchableRipple
                          borderless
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
                              size={20}
                              color={p.pagado ? '#065F46' : '#92400E'}
                            />
                            <Text
                              style={[
                                styles.toggleTxt,
                                { color: p.pagado ? '#065F46' : '#92400E' },
                              ]}
                            >
                              {p.pagado ? 'PAGADO' : 'POR PAGAR'}
                            </Text>
                          </View>
                        </TouchableRipple>

                        <TouchableRipple
                          borderless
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
                              size={20}
                              color={p.entregado ? '#1E3A8A' : '#475569'}
                            />
                            <Text
                              style={[
                                styles.toggleTxt,
                                { color: p.entregado ? '#1E3A8A' : '#475569' },
                              ]}
                            >
                              {p.entregado ? 'ENTREGADO' : 'SIN ENTREGAR'}
                            </Text>
                          </View>
                        </TouchableRipple>
                      </View>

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
                              label="Borrar"
                              icon="trash-can-outline"
                              variant="danger"
                              compact
                              onPress={() => setDeletePart(p)}
                            />
                          </>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Modal Crear / Editar Evento */}
      <RNModal
        visible={evtModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setEvtModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingEvt ? 'Editar Rifa / Evento' : 'Nueva Rifa o Evento'}
              </Text>
              <Pressable onPress={() => setEvtModalOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Nombre de la Actividad</Text>
              <TextInput
                mode="outlined"
                value={evtNombre}
                onChangeText={setEvtNombre}
                placeholder="Ej. Sorteo Navideño Pro-Templo"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Precio Boleto (L.)</Text>
                  <TextInput
                    mode="outlined"
                    value={evtPrecio}
                    onChangeText={setEvtPrecio}
                    keyboardType="decimal-pad"
                    style={styles.input}
                    outlineStyle={{ borderRadius: 16 }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Meta (Opcional)</Text>
                  <TextInput
                    mode="outlined"
                    value={evtMeta}
                    onChangeText={setEvtMeta}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    style={styles.input}
                    outlineStyle={{ borderRadius: 16 }}
                  />
                </View>
              </View>

              <DatePickerField
                label="Fecha del Evento"
                value={evtFecha}
                onChange={setEvtFecha}
              />

              <Text style={styles.label}>Descripción o Premios</Text>
              <TextInput
                mode="outlined"
                value={evtDesc}
                onChangeText={setEvtDesc}
                multiline
                numberOfLines={2}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setEvtModalOpen(false)}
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
          </View>
        </View>
      </RNModal>

      {/* Modal Participante */}
      <RNModal
        visible={partModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPartModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingPart ? 'Editar Participante' : 'Anotar Participante'}
              </Text>
              <Pressable onPress={() => setPartModalOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Nombre de la Persona</Text>
              <TextInput
                mode="outlined"
                value={partNombre}
                onChangeText={setPartNombre}
                placeholder="Ej. Hno. Carlos Pineda"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Cant. Boletos</Text>
                  <TextInput
                    mode="outlined"
                    value={partCant}
                    onChangeText={setPartCant}
                    keyboardType="number-pad"
                    style={styles.input}
                    outlineStyle={{ borderRadius: 16 }}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>N° de Boletos</Text>
                  <TextInput
                    mode="outlined"
                    value={partNumeros}
                    onChangeText={setPartNumeros}
                    placeholder="Ej. 15, 16"
                    style={styles.input}
                    outlineStyle={{ borderRadius: 16 }}
                  />
                </View>
              </View>

              <Text style={styles.label}>Teléfono (Opcional)</Text>
              <TextInput
                mode="outlined"
                value={partTel}
                onChangeText={setPartTel}
                keyboardType="phone-pad"
                placeholder="Ej. 9988-7766"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Pressable
                onPress={() => setPartPagado((v) => !v)}
                style={styles.switchRow}
              >
                <Text style={styles.switchTitle}>¿Ya dejó pagado?</Text>
                <Switch value={partPagado} onValueChange={setPartPagado} />
              </Pressable>

              <Pressable
                onPress={() => setPartEntregado((v) => !v)}
                style={styles.switchRow}
              >
                <Text style={styles.switchTitle}>¿Boletos entregados?</Text>
                <Switch value={partEntregado} onValueChange={setPartEntregado} />
              </Pressable>
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setPartModalOpen(false)}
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
          </View>
        </View>
      </RNModal>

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
        message={`¿Seguro que deseas quitar a "${deletePart?.nombre_persona}" de la lista?`}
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
  content: { padding: 16, paddingBottom: 40 },
  eventTab: {
    paddingHorizontal: 16,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    justifyContent: 'center',
  },
  eventTabActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  eventTabTxt: { fontSize: 15, fontWeight: '800', color: MD3_COLORS.onSurface },
  eventHero: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 18,
    marginBottom: 14,
  },
  eventHeroTop: { flexDirection: 'row', justifyContent: 'space-between' },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 6,
  },
  eventName: { fontSize: 21, fontWeight: '900', color: MD3_COLORS.onSurface },
  eventPrice: { fontSize: 14, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  kpiGrid: { flexDirection: 'row', gap: 8, marginVertical: 14 },
  kpiItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiVal: { fontSize: 15, fontWeight: '900', color: MD3_COLORS.onSurface },
  kpiLbl: { fontSize: 11, fontWeight: '700', color: MD3_COLORS.textMuted, marginTop: 2 },
  heroButtons: { gap: 10 },
  search: { backgroundColor: '#FFFFFF', marginBottom: 12, fontSize: 16 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    padding: 4,
    marginBottom: 14,
  },
  segBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  segTxt: { fontSize: 14, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant },
  segTxtActive: { fontWeight: '800', color: MD3_COLORS.onSurface },
  partCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 10,
  },
  partTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  partName: { fontSize: 17, fontWeight: '800', color: MD3_COLORS.onSurface },
  partTickets: { fontSize: 14, fontWeight: '600', color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  partTotal: { fontSize: 17, fontWeight: '900', color: MD3_COLORS.onSurface },
  togglesRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  toggleBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  togglePaid: { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7' },
  toggleUnpaid: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  toggleDelivered: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  toggleNotDelivered: { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
  toggleInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleTxt: { fontSize: 13, fontWeight: '900' },
  partActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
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
    marginBottom: 14,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: MD3_COLORS.onSurface },
  label: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', fontSize: 16, marginBottom: 14 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
  },
  switchTitle: { fontSize: 16, fontWeight: '800', color: MD3_COLORS.onSurface },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
