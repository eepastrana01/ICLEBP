import React from 'react';
import { View, StyleSheet, ScrollView, Image, Linking, Share } from 'react-native';
import { Text } from 'react-native-paper';
import { MD3_COLORS } from '../theme/md3Theme';
import { ScreenHeader, ActionButton } from '../components/MD3Components';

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
        title="Acerca de la Aplicación"
        subtitle="Información institucional y soporte"
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.cardCenter}>
          <View style={styles.logoWrap}>
            <Image
              source={require('../../assets/logo.png')}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.title}>Planner Pastoral</Text>
          <Text style={styles.versionBadge}>Versión Móvil 2.5 • Material Design 3</Text>
          <Text style={styles.subtitle}>
            Iglesia Cristiana Luterana El Buen Pastor{'\n'}Colonia Unión, San Pedro Sula, Cortés
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Diseño Accesible y Sincronizado</Text>
          <Text style={styles.paragraph}>
            Esta aplicación móvil se conecta en tiempo real con la base de datos oficial de la
            congregación. Todo movimiento registrado desde el teléfono queda respaldado de forma
            inmediata en la plataforma web institucional.
          </Text>

          <View style={{ gap: 10, marginTop: 14 }}>
            <ActionButton
              label="Compartir enlace de descarga"
              icon="share-variant"
              variant="secondary"
              onPress={shareApp}
              fullWidth
            />
            <ActionButton
              label="Abrir versión Web en navegador"
              icon="web"
              variant="tonal"
              onPress={() => Linking.openURL('https://iclebp.vercel.app')}
              fullWidth
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Autor y Desarrollo</Text>
          <Text style={styles.authorName}>Edis Pastrana</Text>
          <Text style={styles.paragraph}>
            Arquitectura de software, diseño Material Design 3 e infraestructura en la nube para
            el servicio ministerial de ICLEBP.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  cardCenter: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  logoWrap: {
    width: 90,
    height: 90,
    borderRadius: 22,
    backgroundColor: '#F8FAFC',
    padding: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  title: { fontSize: 24, fontWeight: '900', color: MD3_COLORS.onSurface },
  versionBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
    backgroundColor: MD3_COLORS.secondaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 6,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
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
    fontSize: 15,
    color: MD3_COLORS.onSurfaceVariant,
    lineHeight: 22,
  },
});
