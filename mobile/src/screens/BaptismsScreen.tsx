import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal as RNModal,
  Pressable,
} from 'react-native';
import { Text, TextInput, TouchableRipple, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import {
  canWriteModule,
  formatReadableDate,
  toIsoDateString,
  type Bautismo,
  type Miembro,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  DatePickerField,
  ConfirmDialog,
  EmptyState,
} from '../components/MD3Components';
import { shareBaptismCertificatePdf } from '../lib/pdfGenerator';

interface BaptismsScreenProps {
  onBack: () => void;
}

export default function BaptismsScreen({ onBack }: BaptismsScreenProps) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'bautismos');

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'todos' | 'original' | 'reposicion'>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Bautismo | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bautismo | null>(null);
  const [pdfGeneratingId, setPdfGeneratingId] = useState<number | null>(null);

  // Form fields
  const [numeroRegistro, setNumeroRegistro] = useState('');
  const [nombrePersona, setNombrePersona] = useState('');
  const [genero, setGenero] = useState<'M' | 'F'>('M');
  const [fechaNac, setFechaNac] = useState('2010-01-01');
  const [lugarNac, setLugarNac] = useState('San Pedro Sula, Cortés, Honduras');
  const [padre, setPadre] = useState('');
  const [madre, setMadre] = useState('');
  const [padrinos, setPadrinos] = useState('');
  const [fechaBautismo, setFechaBautismo] = useState(toIsoDateString());
  const [pastorOficiante, setPastorOficiante] = useState('Pr. Mario Antonio Ortega');
  const [lugarBautismo, setLugarBautismo] = useState(
    'Iglesia Cristiana Luterana El Buen Pastor, SPS'
  );
  const [esReposicion, setEsReposicion] = useState(false);
  const [notaReposicion, setNotaReposicion] = useState('');
  const [miembroId, setMiembroId] = useState<number | null>(null);
  const [showMemberPicker, setShowMemberPicker] = useState(false);

  const {
    data: bautismos = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<Bautismo[]>({
    queryKey: ['bautismos'],
    queryFn: async () => (await api.get('/bautismos')).data,
  });

  const { data: miembros = [] } = useQuery<Miembro[]>({
    queryKey: ['miembros'],
    queryFn: async () => (await api.get('/miembros')).data,
  });

  const openCreate = async () => {
    setEditing(null);
    setNombrePersona('');
    setGenero('M');
    setFechaNac('2010-01-01');
    setLugarNac('San Pedro Sula, Cortés, Honduras');
    setPadre('');
    setMadre('');
    setPadrinos('');
    setFechaBautismo(toIsoDateString());
    setPastorOficiante('Pr. Mario Antonio Ortega');
    setLugarBautismo('Iglesia Cristiana Luterana El Buen Pastor, SPS');
    setEsReposicion(false);
    setNotaReposicion('');
    setMiembroId(null);
    setNumeroRegistro('');
    setModalOpen(true);

    try {
      const res = await api.get('/bautismos/next-registro');
      if (res.data?.next_registro) {
        setNumeroRegistro(String(res.data.next_registro));
      }
    } catch {}
  };

  const openEdit = (b: Bautismo) => {
    setEditing(b);
    setNumeroRegistro(b.numero_registro);
    setNombrePersona(b.nombre_persona);
    setGenero(b.genero === 'F' ? 'F' : 'M');
    setFechaNac(b.fecha_nacimiento ? b.fecha_nacimiento.split('T')[0] : '2010-01-01');
    setLugarNac(b.lugar_nacimiento || '');
    setPadre(b.padre || '');
    setMadre(b.madre || '');
    setPadrinos(b.padrinos || '');
    setFechaBautismo(
      b.fecha_bautismo ? b.fecha_bautismo.split('T')[0] : toIsoDateString()
    );
    setPastorOficiante(b.pastor_oficiante || '');
    setLugarBautismo(
      b.lugar_bautismo || 'Iglesia Cristiana Luterana El Buen Pastor, SPS'
    );
    setEsReposicion(Boolean(b.es_reposicion));
    setNotaReposicion(b.nota_reposicion || '');
    setMiembroId(b.miembro_id || null);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        numero_registro: numeroRegistro.trim(),
        nombre_persona: nombrePersona.trim(),
        genero,
        fecha_nacimiento: fechaNac,
        lugar_nacimiento: lugarNac.trim(),
        padre: padre.trim() || null,
        madre: madre.trim() || null,
        padrinos: padrinos.trim() || null,
        fecha_bautismo: fechaBautismo,
        pastor_oficiante: pastorOficiante.trim(),
        lugar_bautismo: lugarBautismo.trim() || null,
        es_reposicion: esReposicion,
        nota_reposicion: esReposicion ? notaReposicion.trim() || null : null,
        miembro_id: miembroId,
      };
      if (editing) {
        return api.put(`/bautismos/${editing.id}`, payload);
      }
      return api.post('/bautismos', payload);
    },
    onSuccess: async (res) => {
      queryClient.invalidateQueries({ queryKey: ['bautismos'] });
      queryClient.invalidateQueries({ queryKey: ['miembros'] });
      setModalOpen(false);
      showToast(
        editing ? 'Acta de bautismo actualizada' : 'Acta de bautismo registrada',
        'success'
      );
      if (!editing && res.data) {
        try {
          await shareBaptismCertificatePdf({ ...res.data, genero });
        } catch {}
      }
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al guardar acta', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/bautismos/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bautismos'] });
      setDeleteTarget(null);
      showToast('Acta eliminada', 'info');
    },
    onError: () => showToast('Error al eliminar acta', 'error'),
  });

  const handleSharePdf = async (b: Bautismo) => {
    setPdfGeneratingId(b.id);
    try {
      await shareBaptismCertificatePdf(b);
    } catch {
      showToast('No se pudo generar el certificado PDF', 'error');
    } finally {
      setPdfGeneratingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bautismos.filter((b) => {
      if (filterType === 'original' && b.es_reposicion) return false;
      if (filterType === 'reposicion' && !b.es_reposicion) return false;
      if (
        q &&
        !b.nombre_persona.toLowerCase().includes(q) &&
        !b.numero_registro.toLowerCase().includes(q) &&
        !b.pastor_oficiante.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [bautismos, search, filterType]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Fe de Bautismo"
        subtitle={`${bautismos.length} actas sacramentales`}
        onBack={onBack}
        rightActionIcon={canWrite ? 'plus' : undefined}
        rightActionLabel={canWrite ? 'Nueva Acta' : undefined}
        onRightAction={canWrite ? openCreate : undefined}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        <TextInput
          mode="outlined"
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por bautizado, N° registro o pastor..."
          style={styles.search}
          outlineStyle={{ borderRadius: 16, borderColor: MD3_COLORS.outlineVariant }}
          left={<TextInput.Icon icon="magnify" />}
          right={search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : null}
        />

        <View style={styles.segmented}>
          {(
            [
              { k: 'todos', l: 'Todas' },
              { k: 'original', l: 'Originales' },
              { k: 'reposicion', l: 'Reposición' },
            ] as const
          ).map((t) => {
            const active = filterType === t.k;
            return (
              <TouchableRipple
                key={t.k}
                borderless
                onPress={() => setFilterType(t.k)}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Text style={[styles.segTxt, active && styles.segTxtActive]}>{t.l}</Text>
              </TouchableRipple>
            );
          })}
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            icon="script-text-outline"
            title="Sin registros de bautismo"
            subtitle="No se encontraron actas con este criterio."
          />
        ) : (
          filtered.map((b) => (
            <View key={b.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.regPill}>
                  <Text style={styles.regPillText}>Reg. #{b.numero_registro}</Text>
                </View>
                {b.es_reposicion && (
                  <View style={styles.repoPill}>
                    <Text style={styles.repoPillText}>Reposición</Text>
                  </View>
                )}
              </View>

              <Text style={styles.personName}>{b.nombre_persona}</Text>
              <Text style={styles.metaText}>
                Bautizado: {formatReadableDate(b.fecha_bautismo)}
              </Text>
              <Text style={styles.metaText}>Pastor: {b.pastor_oficiante}</Text>
              {b.padre || b.madre ? (
                <Text style={styles.metaSub}>
                  Padres: {[b.padre, b.madre].filter(Boolean).join(' y ')}
                </Text>
              ) : null}

              <View style={styles.actionsRow}>
                <View style={{ flex: 1 }}>
                  <ActionButton
                    label="Certificado PDF"
                    icon="file-pdf-box"
                    variant="secondary"
                    compact
                    loading={pdfGeneratingId === b.id}
                    onPress={() => handleSharePdf(b)}
                    fullWidth
                  />
                </View>
                {canWrite && (
                  <>
                    <ActionButton
                      label="Editar"
                      icon="pencil-outline"
                      variant="tonal"
                      compact
                      onPress={() => openEdit(b)}
                    />
                    <ActionButton
                      label=""
                      icon="trash-can-outline"
                      variant="danger"
                      compact
                      onPress={() => setDeleteTarget(b)}
                    />
                  </>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Modal Crear / Editar Acta de Bautismo */}
      <RNModal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Editar Acta Bautismal' : 'Nueva Fe de Bautismo'}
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
              {!editing && miembros.length > 0 && (
                <View style={{ marginBottom: 14 }}>
                  <ActionButton
                    label={
                      showMemberPicker
                        ? 'Ocultar lista de miembros'
                        : 'Autocompletar desde Miembros'
                    }
                    icon="account-arrow-down-outline"
                    variant="tonal"
                    compact
                    fullWidth
                    onPress={() => setShowMemberPicker((v) => !v)}
                  />
                  {showMemberPicker && (
                    <ScrollView style={styles.memberPickerBox} nestedScrollEnabled>
                      {miembros.map((m) => (
                        <TouchableRipple
                          key={m.id}
                          onPress={() => {
                            setMiembroId(m.id);
                            setNombrePersona(m.nombre);
                            if (m.fecha_nacimiento) {
                              setFechaNac(m.fecha_nacimiento.split('T')[0]);
                            }
                            setShowMemberPicker(false);
                          }}
                          style={styles.memberPickRow}
                        >
                          <Text style={{ fontSize: 15, fontWeight: '700' }}>{m.nombre}</Text>
                        </TouchableRipple>
                      ))}
                    </ScrollView>
                  )}
                </View>
              )}

              <Text style={styles.label}>N° de Registro Oficial</Text>
              <TextInput
                mode="outlined"
                value={numeroRegistro}
                onChangeText={setNumeroRegistro}
                placeholder="Ej. 045"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Nombre Completo del Bautizado(a)</Text>
              <TextInput
                mode="outlined"
                value={nombrePersona}
                onChangeText={setNombrePersona}
                placeholder="Nombre completo según partida"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Género (para redacción Hijo / Hija)</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                {(
                  [
                    { id: 'M', label: 'Masculino (Hijo)' },
                    { id: 'F', label: 'Femenino (Hija)' },
                  ] as const
                ).map((g) => {
                  const active = genero === g.id;
                  return (
                    <TouchableRipple
                      key={g.id}
                      borderless
                      onPress={() => setGenero(g.id)}
                      style={[styles.genderBtn, active && styles.genderBtnActive]}
                    >
                      <Text style={[styles.genderTxt, active && { color: '#FFFFFF' }]}>
                        {g.label}
                      </Text>
                    </TouchableRipple>
                  );
                })}
              </View>

              <DatePickerField
                label="Fecha de Nacimiento"
                value={fechaNac}
                onChange={setFechaNac}
                minYear={1920}
                maxYear={new Date().getFullYear()}
              />

              <Text style={styles.label}>Lugar de Nacimiento</Text>
              <TextInput
                mode="outlined"
                value={lugarNac}
                onChangeText={setLugarNac}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Nombre del Padre (Opcional)</Text>
              <TextInput
                mode="outlined"
                value={padre}
                onChangeText={setPadre}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Nombre de la Madre (Opcional)</Text>
              <TextInput
                mode="outlined"
                value={madre}
                onChangeText={setMadre}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Padrinos (Opcional)</Text>
              <TextInput
                mode="outlined"
                value={padrinos}
                onChangeText={setPadrinos}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <DatePickerField
                label="Fecha del Santo Bautismo"
                value={fechaBautismo}
                onChange={setFechaBautismo}
                minYear={1950}
                maxYear={new Date().getFullYear() + 1}
              />

              <Text style={styles.label}>Pastor Oficiante</Text>
              <TextInput
                mode="outlined"
                value={pastorOficiante}
                onChangeText={setPastorOficiante}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Pressable
                onPress={() => setEsReposicion((v) => !v)}
                style={styles.switchRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Es Acta de Reposición</Text>
                  <Text style={styles.switchSub}>Incluir nota marginal en el certificado</Text>
                </View>
                <Switch value={esReposicion} onValueChange={setEsReposicion} />
              </Pressable>

              {esReposicion && (
                <>
                  <Text style={styles.label}>Nota de Reposición</Text>
                  <TextInput
                    mode="outlined"
                    value={notaReposicion}
                    onChangeText={setNotaReposicion}
                    multiline
                    numberOfLines={2}
                    placeholder="Reposición extendida en San Pedro Sula..."
                    style={styles.input}
                    outlineStyle={{ borderRadius: 16 }}
                  />
                </>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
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
                  label="Guardar Acta"
                  icon="check"
                  loading={saveMutation.isPending}
                  onPress={() => {
                    if (
                      !numeroRegistro.trim() ||
                      !nombrePersona.trim() ||
                      !lugarNac.trim() ||
                      !pastorOficiante.trim()
                    ) {
                      showToast('Completa N° registro, nombre, lugar y pastor', 'error');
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
        title="Eliminar acta"
        message={`¿Seguro que deseas eliminar el acta de "${deleteTarget?.nombre_persona}"?`}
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
  content: { padding: 16, paddingBottom: 40 },
  search: { backgroundColor: '#FFFFFF', marginBottom: 12, fontSize: 16 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    padding: 4,
    marginBottom: 16,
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  regPill: {
    backgroundColor: MD3_COLORS.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  regPillText: { fontSize: 12, fontWeight: '800', color: MD3_COLORS.secondary },
  repoPill: {
    backgroundColor: MD3_COLORS.warningContainer,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  repoPillText: { fontSize: 12, fontWeight: '800', color: MD3_COLORS.warning },
  personName: { fontSize: 18, fontWeight: '900', color: MD3_COLORS.onSurface },
  metaText: { fontSize: 14, fontWeight: '600', color: MD3_COLORS.onSurfaceVariant, marginTop: 3 },
  metaSub: { fontSize: 13, color: MD3_COLORS.textMuted, marginTop: 2 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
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
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: MD3_COLORS.onSurface },
  memberPickerBox: {
    maxHeight: 160,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    borderRadius: 14,
    marginTop: 8,
    backgroundColor: '#F8FAFC',
  },
  memberPickRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  label: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', fontSize: 16, marginBottom: 14 },
  genderBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderBtnActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  genderTxt: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
  },
  switchTitle: { fontSize: 16, fontWeight: '800', color: MD3_COLORS.onSurface },
  switchSub: { fontSize: 13, color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
