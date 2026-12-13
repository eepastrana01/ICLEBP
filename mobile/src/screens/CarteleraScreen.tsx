import React, { useState, useMemo, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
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
import {
  ScreenHeader,
  ActionButton,
  EmptyState,
  FluidCard,
  FluidInput,
  FluidSegmentedControl,
  SpringPressable,
} from '../components/MD3Components';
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
        subtitle="Boletín oficial en alta definición"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <FluidCard delay={20} style={{ marginBottom: 14 }}>
          <View style={styles.yearHeaderRow}>
            <Text style={styles.cardTitle}>Período a publicar</Text>
            <View style={styles.yearStepper}>
              <SpringPressable
                haptic
                style={styles.yearStepBtn}
                onPress={() => setSelectedYear((y) => y - 1)}
              >
                <MaterialCommunityIcons name="minus" size={18} color={MD3_COLORS.onSurface} />
              </SpringPressable>
              <Text style={styles.yearText}>{selectedYear}</Text>
              <SpringPressable
                haptic
                style={styles.yearStepBtn}
                onPress={() => setSelectedYear((y) => y + 1)}
              >
                <MaterialCommunityIcons name="plus" size={18} color={MD3_COLORS.onSurface} />
              </SpringPressable>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingTop: 10 }}
          >
            {MONTH_NAMES.map((m, idx) => {
              const active = idx === selectedMonth;
              return (
                <SpringPressable
                  key={m}
                  haptic
                  onPress={() => setSelectedMonth(idx)}
                  style={[styles.monthChip, active && styles.monthChipActive]}
                >
                  <Text style={[styles.monthChipText, active && { color: '#FFFFFF' }]}>
                    {m}
                  </Text>
                </SpringPressable>
              );
            })}
          </ScrollView>
        </FluidCard>

        <FluidCard delay={60} style={{ marginBottom: 14 }}>
          <Text style={[styles.cardTitle, { marginBottom: 10 }]}>
            Formato y Paleta Editorial
          </Text>
          <View style={{ marginBottom: 14 }}>
            <FluidSegmentedControl
              value={orientation}
              onChange={setOrientation}
              options={[
                { key: 'portrait', label: 'Vertical (Carta)', icon: 'file-document-outline' },
                { key: 'landscape', label: 'Horizontal', icon: 'crop-landscape' },
              ]}
            />
          </View>

          <View style={styles.themeWrap}>
            {Object.entries(CARTELERA_THEMES).map(([key, th]) => {
              const active = themeKey === key;
              return (
                <SpringPressable
                  key={key}
                  haptic
                  onPress={() => setThemeKey(key)}
                  style={[
                    styles.themeChip,
                    active && { backgroundColor: '#EEF2FF', borderColor: th.accent, borderWidth: 1.5 },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: 8,
                        backgroundColor: th.accent,
                      }}
                    />
                    <Text style={[styles.themeChipText, active && { fontWeight: '800' }]}>
                      {th.name}
                    </Text>
                  </View>
                </SpringPressable>
              );
            })}
          </View>
        </FluidCard>

        <FluidCard delay={100} style={{ marginBottom: 14 }}>
          <Text style={[styles.cardTitle, { marginBottom: 10 }]}>
            Lema o Versículo del Mes
          </Text>
          <FluidInput
            value={verseText}
            onChangeText={setVerseText}
            multiline
            compact
            icon="format-quote-open"
          />
          {VERSE_SUGGESTIONS.map((v, i) => (
            <SpringPressable
              key={i}
              haptic
              onPress={() => setVerseText(v)}
              style={styles.verseSug}
            >
              <Text style={styles.verseSugText} numberOfLines={2}>
                {v}
              </Text>
            </SpringPressable>
          ))}
        </FluidCard>

        <FluidCard delay={140} style={{ marginBottom: 18 }}>
          <View style={styles.actHeader}>
            <Text style={styles.cardTitle}>
              Actividades ({displayedActivities.length}/{monthActivities.length})
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <SpringPressable
                haptic
                onPress={() => setSelectedIds(monthActivities.map((a) => a.id))}
              >
                <Text style={styles.linkBtn}>Todas</Text>
              </SpringPressable>
              <SpringPressable haptic onPress={() => setSelectedIds([])}>
                <Text style={[styles.linkBtn, { color: MD3_COLORS.textMuted }]}>Ninguna</Text>
              </SpringPressable>
            </View>
          </View>

          {monthActivities.length === 0 ? (
            <EmptyState
              icon="calendar-remove-outline"
              title="Mes sin actividades"
              subtitle={`No hay registros en ${MONTH_NAMES[selectedMonth]} ${selectedYear}.`}
            />
          ) : (
            monthActivities.map((act) => {
              const checked = selectedIds.includes(act.id);
              const d = parseLocalDate(act.fecha);
              return (
                <SpringPressable
                  key={act.id}
                  haptic
                  onPress={() => toggleId(act.id)}
                  style={[styles.checkRow, checked && styles.checkRowActive]}
                >
                  <View style={styles.checkRowInner}>
                    <MaterialCommunityIcons
                      name={checked ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                      size={24}
                      color={checked ? MD3_COLORS.secondary : '#CBD5E1'}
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
                </SpringPressable>
              );
            })
          )}
        </FluidCard>

        <ActionButton
          label={exporting ? 'Preparando PDF HD...' : 'Compartir / Descargar PDF Oficial'}
          icon="file-pdf-box"
          variant="secondary"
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
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  yearHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  yearStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4F6FA',
    borderRadius: 14,
    padding: 4,
  },
  yearStepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearText: { fontSize: 16, fontWeight: '900', color: MD3_COLORS.onSurface },
  monthChip: {
    paddingHorizontal: 15,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#F4F6FA',
    justifyContent: 'center',
  },
  monthChipActive: { backgroundColor: MD3_COLORS.primary },
  monthChipText: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface },
  themeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeChip: {
    paddingHorizontal: 13,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#F4F6FA',
    justifyContent: 'center',
  },
  themeChipText: { fontSize: 13.5, fontWeight: '700', color: MD3_COLORS.onSurface },
  verseSug: {
    backgroundColor: '#F8FAFC',
    borderRadius: 13,
    padding: 10,
    marginBottom: 6,
  },
  verseSugText: { fontSize: 12.5, color: MD3_COLORS.onSurfaceVariant, fontStyle: 'italic' },
  actHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  linkBtn: { fontSize: 13.5, fontWeight: '800', color: MD3_COLORS.secondary },
  checkRow: {
    padding: 12,
    borderRadius: 16,
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  checkRowActive: { backgroundColor: '#EFF6FF' },
  checkRowInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dayMini: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dayMiniText: { fontSize: 11.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  checkActTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: MD3_COLORS.onSurface },
});
