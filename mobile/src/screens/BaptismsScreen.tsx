import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  ScrollView,
  Platform,
} from 'react-native';
import { Text, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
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
  FluidInput,
  FluidSegmentedControl,
  SmoothSheet,
  SpringPressable,
  SkeletonList,
} from '../components/MD3Components';
import { shareBaptismCertificatePdf } from '../lib/pdfGenerator';

export default function BaptismsScreen({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'bautismos');

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'todos' | 'original' | 'reposicion'>('todos');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Bautismo | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bautismo | null>(null);
  const [pdfGeneratingId, setPdfGeneratingId] = useState<number | null>(null);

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
    setShowMemberPicker(false);
    setSheetOpen(true);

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
    setShowMemberPicker(false);
    setSheetOpen(true);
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
      setSheetOpen(false);
      showToast(
        editing ? 'Acta de bautismo actualizada' : 'Acta registrada con éxito',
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
        subtitle={`${bautismos.length} registros sacramentales`}
        onBack={onBack}
        rightActionIcon={canWrite ? 'plus' : undefined}
        rightActionLabel={canWrite ? 'Nueva' : undefined}
        onRightAction={canWrite ? openCreate : undefined}
      />

      <FlatList
        data={isLoading ? [] : filtered}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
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
            <FluidInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar bautizado, N° registro o pastor..."
              icon="magnify"
              rightIcon={search ? 'close-circle' : undefined}
              onRightPress={() => setSearch('')}
              compact
            />

            <View style={{ marginBottom: 16 }}>
              <FluidSegmentedControl
                value={filterType}
                onChange={setFilterType}
                options={[
                  { key: 'todos', label: 'Todas' },
                  { key: 'original', label: 'Originales' },
                  { key: 'reposicion', label: 'Reposición' },
                ]}
              />
            </View>

            {isLoading && <SkeletonList count={3} />}
          </View>
        }
        ListEmptyComponent={
          !isLoading ? (
            <EmptyState
              icon="script-text-outline"
              title="Sin actas en esta vista"
              subtitle="No encontramos registros con ese criterio."
            />
          ) : undefined
        }
        renderItem={({ item: b }) => (
          <View style={[styles.card, SOFT_SHADOW]}>
            <View style={styles.cardTop}>
              <View style={styles.regPill}>
                <Text style={styles.regPillText}>Registro #{b.numero_registro}</Text>
              </View>
              {b.es_reposicion && (
                <View style={styles.repoPill}>
                  <Text style={styles.repoPillText}>Reposición</Text>
                </View>
              )}
            </View>

            <Text style={styles.personName}>{b.nombre_persona}</Text>
            <Text style={styles.metaText}>
              Bautismo: {formatReadableDate(b.fecha_bautismo)}
            </Text>
            <Text style={styles.metaText}>Ofició: {b.pastor_oficiante}</Text>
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
        )}
      />

      <SmoothSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Editar Acta Bautismal' : 'Nueva Fe de Bautismo'}
        subtitle="Emisión oficial con Rosa de Lutero"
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
        }
      >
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
                  <SpringPressable
                    key={m.id}
                    haptic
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
                    <Text style={{ fontSize: 15, fontWeight: '700', color: MD3_COLORS.onSurface }}>
                      {m.nombre}
                    </Text>
                  </SpringPressable>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        <FluidInput
          label="N° de Registro Oficial"
          value={numeroRegistro}
          onChangeText={setNumeroRegistro}
          placeholder="Ej. 045"
          icon="pound"
        />

        <FluidInput
          label="Nombre Completo del Bautizado(a)"
          value={nombrePersona}
          onChangeText={setNombrePersona}
          placeholder="Nombre completo según partida"
          icon="account-outline"
        />

        <Text style={styles.label}>Redacción de Género</Text>
        <View style={{ marginBottom: 14 }}>
          <FluidSegmentedControl
            value={genero}
            onChange={setGenero}
            options={[
              { key: 'M', label: 'Masculino (Hijo)' },
              { key: 'F', label: 'Femenino (Hija)' },
            ]}
          />
        </View>

        <DatePickerField
          label="Fecha de Nacimiento"
          value={fechaNac}
          onChange={setFechaNac}
          minYear={1920}
          maxYear={new Date().getFullYear()}
        />

        <FluidInput
          label="Lugar de Nacimiento"
          value={lugarNac}
          onChangeText={setLugarNac}
          icon="map-marker-outline"
        />

        <FluidInput
          label="Nombre del Padre (Opcional)"
          value={padre}
          onChangeText={setPadre}
          icon="account-tie-outline"
        />

        <FluidInput
          label="Nombre de la Madre (Opcional)"
          value={madre}
          onChangeText={setMadre}
          icon="account-heart-outline"
        />

        <FluidInput
          label="Padrinos (Opcional)"
          value={padrinos}
          onChangeText={setPadrinos}
          icon="account-multiple-outline"
        />

        <DatePickerField
          label="Fecha del Santo Bautismo"
          value={fechaBautismo}
          onChange={setFechaBautismo}
          minYear={1950}
          maxYear={new Date().getFullYear() + 1}
        />

        <FluidInput
          label="Pastor Oficiante"
          value={pastorOficiante}
          onChangeText={setPastorOficiante}
          icon="shield-cross-outline"
        />

        <SpringPressable
          haptic
          onPress={() => setEsReposicion((v) => !v)}
          style={styles.switchRow}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Acta de Reposición</Text>
            <Text style={styles.switchSub}>Incluir nota marginal en el certificado</Text>
          </View>
          <Switch value={esReposicion} onValueChange={setEsReposicion} />
        </SpringPressable>

        {esReposicion && (
          <FluidInput
            label="Nota Marginal de Reposición"
            value={notaReposicion}
            onChangeText={setNotaReposicion}
            placeholder="Reposición extendida en San Pedro Sula..."
            multiline
          />
        )}
      </SmoothSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Eliminar acta"
        message={`¿Deseas eliminar el acta bautismal de "${deleteTarget?.nombre_persona}"?`}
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
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 18,
    marginBottom: 12,
  },
  cardTop: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  regPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
  },
  regPillText: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  repoPill: {
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
  },
  repoPillText: { fontSize: 12, fontWeight: '800', color: '#B45309' },
  personName: { fontSize: 18, fontWeight: '900', color: MD3_COLORS.onSurface },
  metaText: { fontSize: 13.5, fontWeight: '600', color: MD3_COLORS.onSurfaceVariant, marginTop: 3 },
  metaSub: { fontSize: 13, color: MD3_COLORS.textMuted, marginTop: 2 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.05)',
  },
  memberPickerBox: {
    maxHeight: 165,
    borderRadius: 16,
    marginTop: 8,
    backgroundColor: '#F4F6FA',
  },
  memberPickRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,23,42,0.05)',
  },
  label: { fontSize: 13.5, fontWeight: '800', color: '#334155', marginBottom: 6, marginLeft: 2 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F6FA',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  switchTitle: { fontSize: 15.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  switchSub: { fontSize: 12.5, color: MD3_COLORS.textMuted, marginTop: 2 },
});
