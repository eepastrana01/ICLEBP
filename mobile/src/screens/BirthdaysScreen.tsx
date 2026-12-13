import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Linking,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  parseLocalDate,
  type Miembro,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  EmptyState,
  SpringPressable,
  SkeletonList,
} from '../components/MD3Components';
import { shareBirthdaysPdf } from '../lib/pdfGenerator';

export default function BirthdaysScreen({ onBack }: { onBack: () => void }) {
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
      showToast('Error al generar el PDF', 'error');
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
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor="#E11D48"
          />
        }
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
        >
          {MONTH_NAMES.map((mName, idx) => {
            const active = idx === selectedMonth;
            return (
              <SpringPressable
                key={mName}
                haptic
                onPress={() => setSelectedMonth(idx)}
                style={[styles.monthTab, SOFT_SHADOW, active && styles.monthTabActive]}
              >
                <Text style={[styles.monthTabTxt, active && { color: '#FFFFFF' }]}>
                  {mName}
                </Text>
              </SpringPressable>
            );
          })}
        </ScrollView>

        <LinearGradient
          colors={['#9F1239', '#E11D48']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroSummary}
        >
          <View>
            <Text style={styles.heroCount}>{monthBirthdays.length}</Text>
            <Text style={styles.heroLabel}>
              Aniversarios en {MONTH_NAMES[selectedMonth]}
            </Text>
          </View>
          <ActionButton
            label={exporting ? 'Generando...' : 'Compartir PDF'}
            icon="share-variant"
            variant="outline"
            compact
            loading={exporting}
            onPress={handleExportPdf}
          />
        </LinearGradient>

        {isLoading ? (
          <SkeletonList count={4} />
        ) : monthBirthdays.length === 0 ? (
          <EmptyState
            icon="cake-variant-outline"
            title="Sin cumpleaños registrados"
            subtitle={`No hay hermanos con fecha de nacimiento en ${MONTH_NAMES[selectedMonth]}.`}
          />
        ) : (
          monthBirthdays.map((item, idx) => {
            const isToday =
              selectedMonth === now.getMonth() && item.day === now.getDate();

            return (
              <Animated.View
                key={item.miembro.id}
                entering={FadeInDown.duration(260).delay(Math.min(idx, 7) * 35)}
                style={[styles.card, SOFT_SHADOW, isToday && styles.cardToday]}
              >
                <View style={styles.row}>
                  <View
                    style={[
                      styles.dayBadge,
                      isToday && { backgroundColor: '#E11D48' },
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
                    label="Felicitar por WhatsApp"
                    icon="whatsapp"
                    variant="whatsapp"
                    compact
                    fullWidth
                    onPress={() => sendGreeting(item.miembro.nombre)}
                  />
                </View>
              </Animated.View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  monthTab: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  monthTabActive: {
    backgroundColor: '#E11D48',
    borderColor: '#E11D48',
  },
  monthTabTxt: { fontSize: 14.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  heroSummary: {
    borderRadius: 26,
    padding: 20,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroCount: { fontSize: 32, fontWeight: '900', color: '#FFFFFF' },
  heroLabel: { fontSize: 13.5, fontWeight: '700', color: '#FFE4E6' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 16,
    marginBottom: 11,
  },
  cardToday: {
    borderColor: '#FDA4AF',
    borderWidth: 1.5,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dayBadge: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayMonthMini: { fontSize: 10, fontWeight: '800', color: '#9F1239' },
  dayNum: { fontSize: 21, fontWeight: '900', color: '#E11D48' },
  todayTag: {
    fontSize: 11,
    fontWeight: '900',
    color: '#E11D48',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  name: { fontSize: 17, fontWeight: '800', color: MD3_COLORS.onSurface },
  meta: { fontSize: 13.5, fontWeight: '600', color: MD3_COLORS.textMuted, marginTop: 2 },
});
