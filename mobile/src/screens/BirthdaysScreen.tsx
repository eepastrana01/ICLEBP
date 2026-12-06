import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Linking,
} from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  parseLocalDate,
  type Miembro,
} from '../types/models';
import { ScreenHeader, ActionButton, EmptyState } from '../components/MD3Components';
import { shareBirthdaysPdf } from '../lib/pdfGenerator';

interface BirthdaysScreenProps {
  onBack: () => void;
}

export default function BirthdaysScreen({ onBack }: BirthdaysScreenProps) {
  const { showToast } = useAuth();
  const now = new Date();
  const currentYear = now.getFullYear();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [exporting, setExporting] = useState(false);

  const {
    data: miembros = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<Miembro[]>({
    queryKey: ['miembros'],
    queryFn: async () => (await api.get('/miembros')).data,
  });

  const monthBirthdays = useMemo(() => {
    return miembros
      .map((m) => {
        const d = parseLocalDate(m.fecha_nacimiento);
        return {
          miembro: m,
          month: d.getMonth(),
          day: d.getDate(),
          ageTurning: currentYear - d.getFullYear(),
        };
      })
      .filter((x) => x.month === selectedMonth)
      .sort((a, b) => a.day - b.day);
  }, [miembros, selectedMonth, currentYear]);

  const sendGreeting = (nombre: string) => {
    const msg = `¡Feliz cumpleaños, estimado(a) ${nombre}! La Iglesia Cristiana Luterana El Buen Pastor da gracias a Dios por su vida y ora para que Su paz y bendición le acompañen siempre. «El Señor te bendiga y te guarde» — Números 6:24`;
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(msg)}`);
  };

  const handleExportPdf = async () => {
    if (monthBirthdays.length === 0) {
      showToast('No hay cumpleañeros en este mes para exportar', 'error');
      return;
    }
    setExporting(true);
    try {
      await shareBirthdaysPdf(selectedMonth, currentYear, monthBirthdays);
    } catch {
      showToast('Error al generar el PDF de cumpleañeros', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Cumpleañeros"
        subtitle={`${MONTH_NAMES[selectedMonth]} ${currentYear}`}
        onBack={onBack}
        rightActionIcon="file-pdf-box"
        rightActionLabel="PDF"
        onRightAction={handleExportPdf}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        {/* Selector de Meses grande */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 14 }}
        >
          {MONTH_NAMES.map((mName, idx) => {
            const active = idx === selectedMonth;
            return (
              <TouchableRipple
                key={mName}
                borderless
                onPress={() => setSelectedMonth(idx)}
                style={[styles.monthTab, active && styles.monthTabActive]}
              >
                <Text style={[styles.monthTabTxt, active && { color: '#FFFFFF' }]}>
                  {mName}
                </Text>
              </TouchableRipple>
            );
          })}
        </ScrollView>

        <View style={styles.heroSummary}>
          <View>
            <Text style={styles.heroCount}>{monthBirthdays.length}</Text>
            <Text style={styles.heroLabel}>
              Celebraciones en {MONTH_NAMES[selectedMonth]}
            </Text>
          </View>
          <ActionButton
            label={exporting ? 'Generando...' : 'Compartir PDF'}
            icon="share-variant"
            variant="secondary"
            compact
            loading={exporting}
            onPress={handleExportPdf}
          />
        </View>

        {monthBirthdays.length === 0 ? (
          <EmptyState
            icon="cake-variant-outline"
            title="Sin cumpleaños registrados"
            subtitle={`No hay hermanos con fecha de nacimiento en ${MONTH_NAMES[selectedMonth]}.`}
          />
        ) : (
          monthBirthdays.map((item) => {
            const isToday =
              selectedMonth === now.getMonth() && item.day === now.getDate();

            return (
              <View
                key={item.miembro.id}
                style={[styles.card, isToday && styles.cardToday]}
              >
                <View style={styles.row}>
                  <View
                    style={[
                      styles.dayBadge,
                      isToday && { backgroundColor: '#BE123C' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayMonthMini,
                        isToday && { color: '#FFE4E6' },
                      ]}
                    >
                      {MONTH_NAMES[selectedMonth].substring(0, 3).toUpperCase()}
                    </Text>
                    <Text
                      style={[
                        styles.dayNum,
                        isToday && { color: '#FFFFFF' },
                      ]}
                    >
                      {String(item.day).padStart(2, '0')}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    {isToday && (
                      <Text style={styles.todayTag}>¡CUMPLE AÑOS HOY!</Text>
                    )}
                    <Text style={styles.name}>{item.miembro.nombre}</Text>
                    <Text style={styles.meta}>
                      Cumple {item.ageTurning} años
                      {item.miembro.congregacion
                        ? ` • ${item.miembro.congregacion}`
                        : ''}
                    </Text>
                  </View>
                </View>

                <View style={{ marginTop: 12 }}>
                  <ActionButton
                    label="Enviar felicitación por WhatsApp"
                    icon="whatsapp"
                    variant="whatsapp"
                    compact
                    fullWidth
                    onPress={() => sendGreeting(item.miembro.nombre)}
                  />
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  monthTab: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    justifyContent: 'center',
  },
  monthTabActive: {
    backgroundColor: '#BE123C',
    borderColor: '#BE123C',
  },
  monthTabTxt: { fontSize: 15, fontWeight: '800', color: MD3_COLORS.onSurface },
  heroSummary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.2,
    borderColor: '#FECDD3',
    padding: 18,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroCount: { fontSize: 28, fontWeight: '900', color: '#BE123C' },
  heroLabel: { fontSize: 14, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 12,
  },
  cardToday: {
    borderColor: '#BE123C',
    borderWidth: 2,
    backgroundColor: '#FFF1F2',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dayBadge: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayMonthMini: { fontSize: 10, fontWeight: '800', color: '#9F1239' },
  dayNum: { fontSize: 22, fontWeight: '900', color: '#BE123C' },
  todayTag: {
    fontSize: 11,
    fontWeight: '900',
    color: '#BE123C',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  name: { fontSize: 17, fontWeight: '800', color: MD3_COLORS.onSurface },
  meta: { fontSize: 14, fontWeight: '600', color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
});
