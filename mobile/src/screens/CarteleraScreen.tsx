import React, { useState, useMemo, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, TextInput, TouchableRipple } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  DAY_NAMES_SHORT,
  parseLocalDate,
  type Actividad,
} from '../types/models';
import { ScreenHeader, ActionButton, EmptyState } from '../components/MD3Components';
import { CARTELERA_THEMES, shareCarteleraPdf } from '../lib/pdfGenerator';

interface CarteleraScreenProps {
  onBack: () => void;
}

const VERSE_SUGGESTIONS = [
  '«El Señor es mi pastor; nada me faltará.» — Salmo 23:1',
  '«Porque por gracia sois salvos por medio de la fe; y esto no de vosotros, pues es don de Dios.» — Efesios 2:8',
  '«Mirad cuán bueno y cuán delicioso es habitar los hermanos juntos en armonía.» — Salmo 133:1',
  '«Yo y mi casa serviremos al Señor.» — Josué 24:15',
];

export default function CarteleraScreen({ onBack }: CarteleraScreenProps) {
  const { showToast } = useAuth();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [themeKey, setThemeKey] = useState('slate');
  const [verseText, setVerseText] = useState(VERSE_SUGGESTIONS[0]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [exporting, setExporting] = useState(false);

  const { data: actividades = [] } = useQuery<Actividad[]>({
    queryKey: ['actividades'],
    queryFn: async () => (await api.get('/actividades')).data,
  });

  const monthActivities = useMemo(() => {
    return actividades
      .filter((a) => {
        if (!a.fecha) return false;
        const d = parseLocalDate(a.fecha);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      })
      .sort((a, b) => parseLocalDate(a.fecha).getTime() - parseLocalDate(b.fecha).getTime());
  }, [actividades, selectedMonth, selectedYear]);

  useEffect(() => {
    setSelectedIds(monthActivities.map((a) => a.id));
  }, [monthActivities]);

  const displayedActivities = useMemo(
    () => monthActivities.filter((a) => selectedIds.includes(a.id)),
    [monthActivities, selectedIds]
  );

  const toggleId = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleExport = async () => {
    if (displayedActivities.length === 0) {
      showToast('Selecciona al menos una actividad para generar la cartelera', 'error');
      return;
    }
    setExporting(true);
    try {
      await shareCarteleraPdf({
        month: selectedMonth,
        year: selectedYear,
        themeKey,
        verseText,
        orientation,
        activities: displayedActivities,
      });
    } catch {
      showToast('No se pudo generar el archivo PDF', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Cartelera Mensual"
        subtitle="Boletín oficial listo para WhatsApp o imprimir"
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Selección de Mes y Año */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>1. Mes y Año a publicar</Text>
          <View style={styles.yearRow}>
            <TouchableRipple
              borderless
              style={styles.yearBtn}
              onPress={() => setSelectedYear((y) => y - 1)}
            >
              <MaterialCommunityIcons name="minus" size={22} color={MD3_COLORS.onSurface} />
            </TouchableRipple>
            <Text style={styles.yearText}>{selectedYear}</Text>
            <TouchableRipple
              borderless
              style={styles.yearBtn}
              onPress={() => setSelectedYear((y) => y + 1)}
            >
              <MaterialCommunityIcons name="plus" size={22} color={MD3_COLORS.onSurface} />
            </TouchableRipple>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingTop: 10 }}
          >
            {MONTH_NAMES.map((m, idx) => {
              const active = idx === selectedMonth;
              return (
                <TouchableRipple
                  key={m}
                  borderless
                  onPress={() => setSelectedMonth(idx)}
                  style={[styles.monthChip, active && styles.monthChipActive]}
                >
                  <Text style={[styles.monthChipText, active && { color: '#FFFFFF' }]}>
                    {m}
                  </Text>
                </TouchableRipple>
              );
            })}
          </ScrollView>
        </View>

        {/* Orientación y Estilo */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>2. Orientación y Color</Text>
          <View style={styles.orientRow}>
            {(
              [
                { id: 'portrait', label: 'Vertical (Carta)', icon: 'file-document-outline' },
                { id: 'landscape', label: 'Horizontal', icon: 'crop-landscape' },
              ] as const
            ).map((opt) => {
              const active = orientation === opt.id;
              return (
                <TouchableRipple
                  key={opt.id}
                  borderless
                  onPress={() => setOrientation(opt.id)}
                  style={[styles.orientBtn, active && styles.orientBtnActive]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialCommunityIcons
                      name={opt.icon as any}
                      size={20}
                      color={active ? '#FFFFFF' : MD3_COLORS.onSurface}
                    />
                    <Text style={[styles.orientText, active && { color: '#FFFFFF' }]}>
                      {opt.label}
                    </Text>
                  </View>
                </TouchableRipple>
              );
            })}
          </View>

          <View style={styles.themeWrap}>
            {Object.entries(CARTELERA_THEMES).map(([key, th]) => {
              const active = themeKey === key;
              return (
                <TouchableRipple
                  key={key}
                  borderless
                  onPress={() => setThemeKey(key)}
                  style={[
                    styles.themeChip,
                    active && { borderColor: th.accent, borderWidth: 2, backgroundColor: '#F8FAFC' },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: th.accent,
                      }}
                    />
                    <Text style={styles.themeChipText}>{th.name}</Text>
                  </View>
                </TouchableRipple>
              );
            })}
          </View>
        </View>

        {/* Versículo */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>3. Versículo o Lema del Mes</Text>
          <TextInput
            mode="outlined"
            value={verseText}
            onChangeText={setVerseText}
            multiline
            numberOfLines={2}
            style={{ backgroundColor: '#F8FAFC', fontSize: 15, marginBottom: 10 }}
            outlineStyle={{ borderRadius: 14 }}
          />
          {VERSE_SUGGESTIONS.map((v, i) => (
            <TouchableRipple
              key={i}
              borderless
              onPress={() => setVerseText(v)}
              style={styles.verseSug}
            >
              <Text style={styles.verseSugText} numberOfLines={2}>
                {v}
              </Text>
            </TouchableRipple>
          ))}
        </View>

        {/* Selección de actividades */}
        <View style={styles.card}>
          <View style={styles.actHeader}>
            <Text style={styles.cardTitle}>
              4. Actividades incluidas ({displayedActivities.length}/{monthActivities.length})
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableRipple onPress={() => setSelectedIds(monthActivities.map((a) => a.id))}>
                <Text style={styles.linkBtn}>Todas</Text>
              </TouchableRipple>
              <TouchableRipple onPress={() => setSelectedIds([])}>
                <Text style={[styles.linkBtn, { color: MD3_COLORS.textMuted }]}>Ninguna</Text>
              </TouchableRipple>
            </View>
          </View>

          {monthActivities.length === 0 ? (
            <EmptyState
              icon="calendar-remove-outline"
              title="Sin actividades en este mes"
              subtitle={`No hay actividades registradas en ${MONTH_NAMES[selectedMonth]} ${selectedYear}.`}
            />
          ) : (
            monthActivities.map((act) => {
              const checked = selectedIds.includes(act.id);
              const d = parseLocalDate(act.fecha);
              return (
                <TouchableRipple
                  key={act.id}
                  borderless
                  onPress={() => toggleId(act.id)}
                  style={[styles.checkRow, checked && styles.checkRowActive]}
                >
                  <View style={styles.checkRowInner}>
                    <MaterialCommunityIcons
                      name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                      size={26}
                      color={checked ? MD3_COLORS.primary : MD3_COLORS.outline}
                    />
                    <View style={styles.dayMini}>
                      <Text style={styles.dayMiniText}>
                        {DAY_NAMES_SHORT[d.getDay()]} {String(d.getDate()).padStart(2, '0')}
                      </Text>
                    </View>
                    <Text style={styles.checkActTitle} numberOfLines={2}>
                      {act.actividad}
                    </Text>
                  </View>
                </TouchableRipple>
              );
            })
          )}
        </View>

        <ActionButton
          label={exporting ? 'Generando PDF HD...' : 'Compartir / Descargar PDF Oficial'}
          icon="file-pdf-box"
          loading={exporting}
          onPress={handleExport}
          fullWidth
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 18,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    marginBottom: 12,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  yearBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: MD3_COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearText: { fontSize: 20, fontWeight: '900', color: MD3_COLORS.onSurface },
  monthChip: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
  },
  monthChipActive: { backgroundColor: MD3_COLORS.primary },
  monthChipText: { fontSize: 15, fontWeight: '800', color: MD3_COLORS.onSurface },
  orientRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  orientBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orientBtnActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  orientText: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface },
  themeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeChip: {
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    justifyContent: 'center',
  },
  themeChipText: { fontSize: 14, fontWeight: '700', color: MD3_COLORS.onSurface },
  verseSug: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  verseSugText: { fontSize: 13, color: MD3_COLORS.onSurfaceVariant, fontStyle: 'italic' },
  actHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  linkBtn: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.secondary },
  checkRow: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  checkRowActive: { backgroundColor: '#F8FAFC', borderColor: MD3_COLORS.outline },
  checkRowInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dayMini: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dayMiniText: { fontSize: 12, fontWeight: '800', color: MD3_COLORS.onSurface },
  checkActTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: MD3_COLORS.onSurface },
});
