import React from 'react';
import { View, StyleSheet, ScrollView, Image, Linking, Share } from 'react-native';
import { Text } from 'react-native-paper';
import { MD3_COLORS } from '../theme/md3Theme';
import { ScreenHeader, ActionButton, FluidCard } from '../components/MD3Components';

export default function AppInfoScreen({ onBack }: { onBack: () => void }) {
  const shareApp = () => {
    Share.share({
      message:
        'Descarga la aplicación móvil oficial de Planner Pastoral (Iglesia Cristiana Luterana El Buen Pastor) desde nuestra plataforma web: https://iclebp.vercel.app',
    });
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Acerca de la App"
        subtitle="Información institucional y soporte"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <FluidCard delay={20} style={{ alignItems: 'center', paddingVertical: 26, marginBottom: 16 }}>
          <View style={styles.logoWrap}>
            <Image
              source={require('../../assets/logo.png')}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.title}>Planner Pastoral</Text>
          <Text style={styles.versionBadge}>v2.6 Fluid Edition • Material Design 3</Text>
          <Text style={styles.subtitle}>
            Iglesia Cristiana Luterana El Buen Pastor{'\n'}Colonia Unión, San Pedro Sula, Cortés
          </Text>
        </FluidCard>

        <FluidCard delay={70} style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Sincronización en Tiempo Real</Text>
          <Text style={styles.paragraph}>
            Diseñada con animaciones nativas a 60/120 fps y controles accesibles. Todo registro
            realizado desde el teléfono se sincroniza al instante con la plataforma web oficial.
          </Text>

          <View style={{ gap: 10, marginTop: 16 }}>
            <ActionButton
              label="Compartir enlace de descarga"
              icon="share-variant"
              variant="secondary"
              onPress={shareApp}
              fullWidth
            />
            <ActionButton
              label="Abrir plataforma Web"
              icon="web"
              variant="tonal"
              onPress={() => Linking.openURL('https://iclebp.vercel.app')}
              fullWidth
            />
          </View>
        </FluidCard>

        <FluidCard delay={120}>
          <Text style={styles.sectionTitle}>Autor y Desarrollo</Text>
          <Text style={styles.authorName}>Edis Pastrana</Text>
          <Text style={styles.paragraph}>
            Arquitectura de software, experiencia móvil fluida e infraestructura en la nube para el
            servicio ministerial de ICLEBP.
          </Text>
        </FluidCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  logoWrap: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: '#F8FAFC',
    padding: 8,
    marginBottom: 14,
  },
  title: { fontSize: 24, fontWeight: '900', color: MD3_COLORS.onSurface, letterSpacing: -0.4 },
  versionBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    marginBottom: 8,
  },
  authorName: {
    fontSize: 18,
    fontWeight: '900',
    color: MD3_COLORS.secondary,
    marginBottom: 4,
  },
  paragraph: {
    fontSize: 14.5,
    color: MD3_COLORS.onSurfaceVariant,
    lineHeight: 22,
  },
});
