import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal as RNModal,
} from 'react-native';
import {
  Text,
  TouchableRipple,
  ActivityIndicator,
  Portal,
  Dialog,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { MD3_COLORS } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  parseLocalDate,
  formatReadableDate,
} from '../types/models';

// ==================== TOP SCREEN HEADER ====================
interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightActionIcon?: string;
  rightActionLabel?: string;
  onRightAction?: () => void;
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightActionIcon,
  rightActionLabel,
  onRightAction,
}: ScreenHeaderProps) {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerLeft}>
        {onBack && (
          <TouchableRipple
            onPress={onBack}
            borderless
            style={styles.backButton}
            accessibilityLabel="Volver atrás"
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={26}
              color={MD3_COLORS.onSurface}
            />
          </TouchableRipple>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {onRightAction && (
        <TouchableRipple
          onPress={onRightAction}
          borderless
          style={styles.headerActionBtn}
        >
          <View style={styles.headerActionInner}>
            {rightActionIcon ? (
              <MaterialCommunityIcons
                name={rightActionIcon as any}
                size={20}
                color="#FFFFFF"
              />
            ) : null}
            {rightActionLabel ? (
              <Text style={styles.headerActionText}>{rightActionLabel}</Text>
            ) : null}
          </View>
        </TouchableRipple>
      )}
    </View>
  );
}

// ==================== SENIOR-ACCESSIBLE ACTION BUTTON (54dp) ====================
interface ActionButtonProps {
  label: string;
  icon?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'tonal' | 'outline' | 'danger' | 'whatsapp';
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
}

export function ActionButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  compact = false,
  fullWidth = false,
}: ActionButtonProps) {
  const palette = {
    primary: { bg: MD3_COLORS.primary, text: '#FFFFFF', border: MD3_COLORS.primary },
    secondary: { bg: MD3_COLORS.secondary, text: '#FFFFFF', border: MD3_COLORS.secondary },
    tonal: { bg: MD3_COLORS.surfaceVariant, text: MD3_COLORS.onSurface, border: MD3_COLORS.outlineVariant },
    outline: { bg: '#FFFFFF', text: MD3_COLORS.onSurface, border: MD3_COLORS.outline },
    danger: { bg: MD3_COLORS.errorContainer, text: MD3_COLORS.error, border: '#FDA4AF' },
    whatsapp: { bg: '#15803D', text: '#FFFFFF', border: '#15803D' },
  }[variant];

  return (
    <TouchableRipple
      onPress={disabled || loading ? undefined : onPress}
      borderless
      style={[
        styles.actionBtn,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          minHeight: compact ? 44 : 54,
          paddingHorizontal: compact ? 14 : 20,
          opacity: disabled ? 0.55 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
      ]}
    >
      <View style={styles.actionBtnInner}>
        {loading ? (
          <ActivityIndicator size="small" color={palette.text} />
        ) : icon ? (
          <MaterialCommunityIcons
            name={icon as any}
            size={compact ? 19 : 22}
            color={palette.text}
          />
        ) : null}
        <Text
          style={[
            styles.actionBtnLabel,
            {
              color: palette.text,
              fontSize: compact ? 14 : 16,
            },
          ]}
        >
          {label}
        </Text>
      </View>
    </TouchableRipple>
  );
}

// ==================== VISUAL SPANISH DATE PICKER FOR SENIORS ====================
interface DatePickerFieldProps {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  minYear?: number;
  maxYear?: number;
}

export function DatePickerField({
  label,
  value,
  onChange,
  minYear = 1925,
  maxYear = 2032,
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const parsed = parseLocalDate(value || undefined);

  const [selYear, setSelYear] = useState(parsed.getFullYear());
  const [selMonth, setSelMonth] = useState(parsed.getMonth());
  const [selDay, setSelDay] = useState(parsed.getDate());
  const [showYearList, setShowYearList] = useState(false);

  const openPicker = () => {
    const d = parseLocalDate(value || undefined);
    setSelYear(d.getFullYear());
    setSelMonth(d.getMonth());
    setSelDay(d.getDate());
    setShowYearList(false);
    setOpen(true);
  };

  const daysInMonth = new Date(selYear, selMonth + 1, 0).getDate();
  const validDay = Math.min(selDay, daysInMonth);

  const handleConfirm = () => {
    const m = String(selMonth + 1).padStart(2, '0');
    const d = String(validDay).padStart(2, '0');
    onChange(`${selYear}-${m}-${d}`);
    setOpen(false);
  };

  const years: number[] = [];
  for (let y = maxYear; y >= minYear; y--) {
    years.push(y);
  }

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableRipple
        onPress={openPicker}
        borderless
        style={styles.dateButton}
      >
        <View style={styles.dateButtonInner}>
          <View style={styles.dateIconWrap}>
            <MaterialCommunityIcons
              name="calendar-month"
              size={24}
              color={MD3_COLORS.secondary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dateValueText}>
              {value ? formatReadableDate(value) : 'Seleccionar fecha'}
            </Text>
            <Text style={styles.dateHintText}>Toca aquí para elegir día, mes y año</Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-down"
            size={24}
            color={MD3_COLORS.onSurfaceVariant}
          />
        </View>
      </TouchableRipple>

      <RNModal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dateModalSheet}>
            <View style={styles.dateModalHeader}>
              <Text style={styles.dateModalTitle}>{label}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            {/* Selector de Año Grande */}
            <View style={styles.yearRow}>
              <TouchableRipple
                borderless
                style={styles.yearStepBtn}
                onPress={() => setSelYear((y) => Math.max(minYear, y - 1))}
              >
                <MaterialCommunityIcons name="minus" size={24} color={MD3_COLORS.onSurface} />
              </TouchableRipple>

              <TouchableRipple
                borderless
                style={styles.yearCenterChip}
                onPress={() => setShowYearList((v) => !v)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.yearCenterText}>Año {selYear}</Text>
                  <MaterialCommunityIcons
                    name={showYearList ? 'chevron-up' : 'chevron-down'}
                    size={22}
                    color={MD3_COLORS.secondary}
                  />
                </View>
              </TouchableRipple>

              <TouchableRipple
                borderless
                style={styles.yearStepBtn}
                onPress={() => setSelYear((y) => Math.min(maxYear, y + 1))}
              >
                <MaterialCommunityIcons name="plus" size={24} color={MD3_COLORS.onSurface} />
              </TouchableRipple>
            </View>

            {showYearList ? (
              <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={styles.yearGrid}>
                {years.map((yr) => {
                  const active = yr === selYear;
                  return (
                    <TouchableRipple
                      key={yr}
                      borderless
                      onPress={() => {
                        setSelYear(yr);
                        setShowYearList(false);
                      }}
                      style={[
                        styles.yearGridItem,
                        active && { backgroundColor: MD3_COLORS.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.yearGridText,
                          active && { color: '#FFFFFF', fontWeight: '800' },
                        ]}
                      >
                        {yr}
                      </Text>
                    </TouchableRipple>
                  );
                })}
              </ScrollView>
            ) : (
              <ScrollView style={{ maxHeight: 350 }} showsVerticalScrollIndicator={false}>
                {/* Meses */}
                <Text style={styles.subSectionLabel}>Mes</Text>
                <View style={styles.monthGrid}>
                  {MONTH_NAMES.map((mName, idx) => {
                    const active = idx === selMonth;
                    return (
                      <TouchableRipple
                        key={mName}
                        borderless
                        onPress={() => setSelMonth(idx)}
                        style={[
                          styles.monthChip,
                          active && {
                            backgroundColor: MD3_COLORS.secondary,
                            borderColor: MD3_COLORS.secondary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.monthChipText,
                            active && { color: '#FFFFFF', fontWeight: '800' },
                          ]}
                        >
                          {mName.substring(0, 3)}
                        </Text>
                      </TouchableRipple>
                    );
                  })}
                </View>

                {/* Días */}
                <Text style={[styles.subSectionLabel, { marginTop: 14 }]}>Día del mes</Text>
                <View style={styles.dayGrid}>
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dNum) => {
                    const active = dNum === validDay;
                    return (
                      <TouchableRipple
                        key={dNum}
                        borderless
                        onPress={() => setSelDay(dNum)}
                        style={[
                          styles.dayCell,
                          active && {
                            backgroundColor: MD3_COLORS.primary,
                            borderColor: MD3_COLORS.primary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayCellText,
                            active && { color: '#FFFFFF', fontWeight: '800' },
                          ]}
                        >
                          {dNum}
                        </Text>
                      </TouchableRipple>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            <View style={styles.dateModalFooter}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setOpen(false)}
                  fullWidth
                />
              </View>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Confirmar"
                  icon="check"
                  variant="primary"
                  onPress={handleConfirm}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </RNModal>
    </View>
  );
}

// ==================== CONFIRMATION DIALOG ====================
interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  danger = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onCancel}
        style={{ backgroundColor: '#FFFFFF', borderRadius: 24 }}
      >
        <Dialog.Title style={{ fontWeight: '800', fontSize: 20, color: MD3_COLORS.onSurface }}>
          {title}
        </Dialog.Title>
        <Dialog.Content>
          <Text style={{ fontSize: 16, lineHeight: 23, color: MD3_COLORS.onSurfaceVariant }}>
            {message}
          </Text>
        </Dialog.Content>
        <Dialog.Actions style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
          <ActionButton label="Cancelar" variant="tonal" compact onPress={onCancel} />
          <ActionButton
            label={confirmLabel}
            variant={danger ? 'danger' : 'primary'}
            compact
            onPress={onConfirm}
          />
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

// ==================== EMPTY STATE ====================
export function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIconCircle}>
        <MaterialCommunityIcons name={icon as any} size={36} color={MD3_COLORS.outline} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: MD3_COLORS.outlineVariant,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: MD3_COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    marginTop: 1,
  },
  headerActionBtn: {
    backgroundColor: MD3_COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 46,
    justifyContent: 'center',
  },
  headerActionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  actionBtn: {
    borderRadius: 16,
    borderWidth: 1.2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnLabel: {
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    marginBottom: 6,
  },
  dateButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.4,
    borderColor: MD3_COLORS.outlineVariant,
    minHeight: 60,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  dateButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: MD3_COLORS.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateValueText: {
    fontSize: 16,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  dateHintText: {
    fontSize: 12,
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  dateModalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 20,
    maxHeight: '90%',
  },
  dateModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  dateModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  yearStepBtn: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: MD3_COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCenterChip: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    backgroundColor: MD3_COLORS.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCenterText: {
    fontSize: 18,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 6,
  },
  yearGridItem: {
    width: '30%',
    height: 46,
    borderRadius: 12,
    backgroundColor: MD3_COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearGridText: {
    fontSize: 16,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  subSectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  monthChip: {
    width: '22.8%',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  dayCell: {
    width: 43,
    height: 43,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellText: {
    fontSize: 15,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  dateModalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 28,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: MD3_COLORS.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14,
    color: MD3_COLORS.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 20,
  },
});
