import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal as RNModal,
  TextInput as NativeTextInput,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  type StyleProp,
  type ViewStyle,
  type KeyboardTypeOptions,
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  FadeInDown,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  MD3_COLORS,
  SOFT_SHADOW,
  SPRING_SNAPPY,
  SPRING_SILKY,
} from '../theme/md3Theme';
import {
  MONTH_NAMES,
  parseLocalDate,
  formatReadableDate,
} from '../types/models';

const SCREEN_HEIGHT = Dimensions.get('window').height;

// ==================== 1. UI-THREAD SPRING PRESSABLE ====================
interface SpringPressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleDown?: number;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SpringPressable({
  children,
  onPress,
  disabled = false,
  scaleDown = 0.968,
  haptic = false,
  style,
}: SpringPressableProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => {
        scale.value = withSpring(scaleDown, SPRING_SNAPPY);
        opacity.value = withTiming(0.92, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, SPRING_SNAPPY);
        opacity.value = withTiming(1, { duration: 140 });
      }}
      onPress={() => {
        if (haptic) {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress?.();
      }}
    >
      <Animated.View style={[style, animatedStyle, disabled && { opacity: 0.5 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

// ==================== 2. SOFT SURFACE CARD ====================
export function FluidCard({
  children,
  style,
  onPress,
  delay = 0,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  delay?: number;
}) {
  const cardContent = (
    <View style={[styles.fluidCard, SOFT_SHADOW, style]}>{children}</View>
  );

  return (
    <Animated.View
      entering={FadeInDown.duration(280)
        .delay(delay)
        .easing(Easing.out(Easing.cubic))}
    >
      {onPress ? (
        <SpringPressable onPress={onPress} haptic scaleDown={0.978}>
          {cardContent}
        </SpringPressable>
      ) : (
        cardContent
      )}
    </Animated.View>
  );
}

// ==================== 3. GLIDING SEGMENTED PILL CONTROL ====================
export function FluidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: T; label: string; icon?: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.key === value)
  );
  const pad = 4;
  const tabWidth =
    containerWidth > 0 ? (containerWidth - pad * 2) / options.length : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth > 0) {
      translateX.value = withSpring(activeIndex * tabWidth, SPRING_SILKY);
    }
  }, [activeIndex, tabWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    width: tabWidth,
  }));

  return (
    <View
      style={styles.segTrack}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      {tabWidth > 0 && (
        <Animated.View style={[styles.segIndicator, SOFT_SHADOW, indicatorStyle]} />
      )}
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            style={styles.segOption}
            onPress={() => {
              if (opt.key !== value) {
                Haptics.selectionAsync().catch(() => {});
                onChange(opt.key);
              }
            }}
          >
            <View style={styles.segOptionInner}>
              {opt.icon ? (
                <MaterialCommunityIcons
                  name={opt.icon as any}
                  size={17}
                  color={active ? MD3_COLORS.onSurface : MD3_COLORS.textMuted}
                />
              ) : null}
              <Text style={[styles.segLabel, active && styles.segLabelActive]}>
                {opt.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ==================== 4. SCULPTED SOFT INPUT (NO BOXY WIREFRAMES) ====================
interface FluidInputProps {
  label?: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  icon?: string;
  rightIcon?: string;
  onRightPress?: () => void;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
  compact?: boolean;
}

export function FluidInput({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  rightIcon,
  onRightPress,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'sentences',
  multiline = false,
  compact = false,
}: FluidInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ marginBottom: compact ? 10 : 14 }}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View
        style={[
          styles.inputBox,
          multiline && { minHeight: 84, alignItems: 'flex-start', paddingVertical: 12 },
          focused && styles.inputBoxFocused,
        ]}
      >
        {icon ? (
          <MaterialCommunityIcons
            name={icon as any}
            size={21}
            color={focused ? MD3_COLORS.secondary : MD3_COLORS.outline}
            style={multiline ? { marginTop: 3 } : undefined}
          />
        ) : null}
        <NativeTextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCapitalize !== 'none'}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.nativeInput,
            multiline && { textAlignVertical: 'top', minHeight: 58 },
          ]}
        />
        {rightIcon ? (
          <Pressable onPress={onRightPress} hitSlop={12}>
            <MaterialCommunityIcons
              name={rightIcon as any}
              size={21}
              color={MD3_COLORS.textMuted}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ==================== 5. SILKY ANIMATED BOTTOM SHEET ====================
interface SmoothSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function SmoothSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: SmoothSheetProps) {
  const [rendered, setRendered] = useState(visible);
  const backdropOpacity = useSharedValue(0);
  const translateY = useSharedValue(SCREEN_HEIGHT * 0.75);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      backdropOpacity.value = withTiming(1, { duration: 220 });
      translateY.value = withSpring(0, {
        damping: 25,
        stiffness: 240,
        mass: 0.78,
      });
    } else if (rendered) {
      backdropOpacity.value = withTiming(0, { duration: 180 });
      translateY.value = withTiming(
        SCREEN_HEIGHT * 0.75,
        { duration: 200, easing: Easing.in(Easing.cubic) }
      );
      const timer = setTimeout(() => setRendered(false), 210);
      return () => clearTimeout(timer);
    }
  }, [visible, rendered, backdropOpacity, translateY]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!rendered) return null;

  return (
    <RNModal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.sheetRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View style={[styles.sheetBackdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View style={[styles.sheetContainer, sheetStyle]}>
          <View style={styles.sheetHandleWrap}>
            <View style={styles.sheetHandle} />
          </View>

          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>{title}</Text>
              {subtitle ? (
                <Text style={styles.sheetSub}>{subtitle}</Text>
              ) : null}
            </View>
            <SpringPressable onPress={onClose} style={styles.closeCircle}>
              <MaterialCommunityIcons
                name="close"
                size={21}
                color={MD3_COLORS.onSurfaceVariant}
              />
            </SpringPressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 12 }}
          >
            {children}
          </ScrollView>

          {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

// ==================== 6. TOP SCREEN HEADER ====================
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
          <SpringPressable
            onPress={onBack}
            haptic
            style={styles.backButton}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={23}
              color={MD3_COLORS.onSurface}
            />
          </SpringPressable>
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
        <SpringPressable onPress={onRightAction} haptic>
          <LinearGradient
            colors={['#0F172A', '#1E3A8A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerActionBtn}
          >
            {rightActionIcon ? (
              <MaterialCommunityIcons
                name={rightActionIcon as any}
                size={19}
                color="#FFFFFF"
              />
            ) : null}
            {rightActionLabel ? (
              <Text style={styles.headerActionText}>{rightActionLabel}</Text>
            ) : null}
          </LinearGradient>
        </SpringPressable>
      )}
    </View>
  );
}

// ==================== 7. TACTILE SPRING ACTION BUTTON ====================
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
  const isGradient = variant === 'primary' || variant === 'secondary' || variant === 'whatsapp';

  const palette = {
    primary: {
      grad: ['#0F172A', '#1E293B'] as [string, string],
      bg: MD3_COLORS.primary,
      text: '#FFFFFF',
      border: 'transparent',
    },
    secondary: {
      grad: ['#1E3A8A', '#2563EB'] as [string, string],
      bg: MD3_COLORS.secondary,
      text: '#FFFFFF',
      border: 'transparent',
    },
    whatsapp: {
      grad: ['#15803D', '#16A34A'] as [string, string],
      bg: '#15803D',
      text: '#FFFFFF',
      border: 'transparent',
    },
    tonal: {
      grad: ['#EEF2F7', '#EEF2F7'] as [string, string],
      bg: '#EEF2F7',
      text: MD3_COLORS.onSurface,
      border: 'transparent',
    },
    outline: {
      grad: ['#FFFFFF', '#FFFFFF'] as [string, string],
      bg: '#FFFFFF',
      text: MD3_COLORS.onSurface,
      border: 'rgba(15,23,42,0.12)',
    },
    danger: {
      grad: ['#FFF1F2', '#FFF1F2'] as [string, string],
      bg: '#FFF1F2',
      text: MD3_COLORS.error,
      border: 'rgba(225,29,72,0.16)',
    },
  }[variant];

  const inner = (
    <View style={styles.actionBtnInner}>
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : icon ? (
        <MaterialCommunityIcons
          name={icon as any}
          size={compact ? 18 : 21}
          color={palette.text}
        />
      ) : null}
      {label ? (
        <Text
          style={[
            styles.actionBtnLabel,
            {
              color: palette.text,
              fontSize: compact ? 13.5 : 15.5,
            },
          ]}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SpringPressable
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      haptic
      style={{ alignSelf: fullWidth ? 'stretch' : 'auto' }}
    >
      {isGradient ? (
        <LinearGradient
          colors={palette.grad}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.actionBtn,
            {
              minHeight: compact ? 42 : 54,
              paddingHorizontal: compact ? (label ? 14 : 11) : 20,
              borderWidth: 0,
            },
          ]}
        >
          {inner}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.actionBtn,
            {
              backgroundColor: palette.bg,
              borderColor: palette.border,
              borderWidth: palette.border === 'transparent' ? 0 : 1,
              minHeight: compact ? 42 : 54,
              paddingHorizontal: compact ? (label ? 14 : 11) : 20,
            },
          ]}
        >
          {inner}
        </View>
      )}
    </SpringPressable>
  );
}

// ==================== 8. ANIMATED PROGRESS BAR ====================
export function FluidProgressBar({
  progress, // 0..100
  color = '#2563EB',
  height = 8,
}: {
  progress: number;
  color?: string;
  height?: number;
}) {
  const clamped = Math.max(0, Math.min(100, progress));
  const widthPct = useSharedValue(0);

  useEffect(() => {
    widthPct.value = withSpring(clamped, { damping: 22, stiffness: 140 });
  }, [clamped, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }]}>
      <Animated.View
        style={[
          { height: '100%', backgroundColor: color, borderRadius: height / 2 },
          fillStyle,
        ]}
      />
    </View>
  );
}

// ==================== 9. BREATHING SHIMMER SKELETON ====================
export function SkeletonList({ count = 3 }: { count?: number }) {
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 750 }),
        withTiming(0.45, { duration: 750 })
      ),
      -1,
      true
    );
  }, [pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={{ gap: 12, marginTop: 6 }}>
      {Array.from({ length: count }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.skeletonCard, animStyle]}>
          <View style={styles.skeletonCircle} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[styles.skeletonBar, { width: '68%' }]} />
            <View style={[styles.skeletonBar, { width: '42%', height: 11 }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

// ==================== 10. VISUAL SPANISH DATE PICKER (SMOOTH SHEET) ====================
export function DatePickerField({
  label,
  value,
  onChange,
  minYear = 1925,
  maxYear = 2032,
}: {
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
  minYear?: number;
  maxYear?: number;
}) {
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
      <SpringPressable onPress={openPicker} haptic style={styles.dateButton}>
        <View style={styles.dateButtonInner}>
          <View style={styles.dateIconWrap}>
            <MaterialCommunityIcons
              name="calendar-month-outline"
              size={22}
              color={MD3_COLORS.secondary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dateValueText}>
              {value ? formatReadableDate(value) : 'Seleccionar fecha'}
            </Text>
            <Text style={styles.dateHintText}>Toca para elegir día, mes y año</Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-down"
            size={22}
            color={MD3_COLORS.textMuted}
          />
        </View>
      </SpringPressable>

      <SmoothSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        subtitle={`${validDay} de ${MONTH_NAMES[selMonth].toLowerCase()} de ${selYear}`}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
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
        }
      >
        <View style={styles.yearRow}>
          <SpringPressable
            haptic
            style={styles.yearStepBtn}
            onPress={() => setSelYear((y) => Math.max(minYear, y - 1))}
          >
            <MaterialCommunityIcons name="minus" size={22} color={MD3_COLORS.onSurface} />
          </SpringPressable>

          <SpringPressable
            haptic
            style={styles.yearCenterChip}
            onPress={() => setShowYearList((v) => !v)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.yearCenterText}>Año {selYear}</Text>
              <MaterialCommunityIcons
                name={showYearList ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={MD3_COLORS.secondary}
              />
            </View>
          </SpringPressable>

          <SpringPressable
            haptic
            style={styles.yearStepBtn}
            onPress={() => setSelYear((y) => Math.min(maxYear, y + 1))}
          >
            <MaterialCommunityIcons name="plus" size={22} color={MD3_COLORS.onSurface} />
          </SpringPressable>
        </View>

        {showYearList ? (
          <View style={styles.yearGrid}>
            {years.map((yr) => {
              const active = yr === selYear;
              return (
                <SpringPressable
                  key={yr}
                  haptic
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
                </SpringPressable>
              );
            })}
          </View>
        ) : (
          <View>
            <Text style={styles.subSectionLabel}>Mes</Text>
            <View style={styles.monthGrid}>
              {MONTH_NAMES.map((mName, idx) => {
                const active = idx === selMonth;
                return (
                  <SpringPressable
                    key={mName}
                    haptic
                    onPress={() => setSelMonth(idx)}
                    style={[
                      styles.monthChip,
                      active && { backgroundColor: MD3_COLORS.secondary },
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
                  </SpringPressable>
                );
              })}
            </View>

            <Text style={[styles.subSectionLabel, { marginTop: 14 }]}>Día</Text>
            <View style={styles.dayGrid}>
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dNum) => {
                const active = dNum === validDay;
                return (
                  <SpringPressable
                    key={dNum}
                    haptic
                    onPress={() => setSelDay(dNum)}
                    style={[
                      styles.dayCell,
                      active && { backgroundColor: MD3_COLORS.primary },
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
                  </SpringPressable>
                );
              })}
            </View>
          </View>
        )}
      </SmoothSheet>
    </View>
  );
}

// ==================== 11. SMOOTH CONFIRMATION SHEET ====================
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  danger = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <SmoothSheet
      visible={visible}
      onClose={onCancel}
      title={title}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <ActionButton
              label="Cancelar"
              variant="tonal"
              onPress={onCancel}
              fullWidth
            />
          </View>
          <View style={{ flex: 1 }}>
            <ActionButton
              label={confirmLabel}
              icon={danger ? 'trash-can-outline' : 'check'}
              variant={danger ? 'danger' : 'primary'}
              onPress={onConfirm}
              fullWidth
            />
          </View>
        </View>
      }
    >
      <Text style={styles.confirmMessage}>{message}</Text>
    </SmoothSheet>
  );
}

// ==================== 12. EMPTY STATE ====================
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
    <Animated.View entering={FadeInDown.duration(280)} style={[styles.emptyBox, SOFT_SHADOW]}>
      <View style={styles.emptyIconCircle}>
        <MaterialCommunityIcons name={icon as any} size={34} color={MD3_COLORS.outline} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fluidCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  segTrack: {
    flexDirection: 'row',
    backgroundColor: '#E8ECF3',
    borderRadius: 18,
    padding: 4,
    position: 'relative',
    minHeight: 48,
    alignItems: 'center',
  },
  segIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
  },
  segOption: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  segOptionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  segLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
  segLabelActive: {
    color: MD3_COLORS.onSurface,
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
    marginLeft: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MD3_COLORS.inputFill,
    borderRadius: 18,
    minHeight: 56,
    paddingHorizontal: 15,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  inputBoxFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: MD3_COLORS.secondary,
  },
  nativeInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: MD3_COLORS.onSurface,
    paddingVertical: 10,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 22,
    paddingBottom: Platform.OS === 'ios' ? 32 : 22,
    maxHeight: '91%',
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 6,
  },
  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  sheetTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.3,
  },
  sheetSub: {
    fontSize: 13.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  closeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.05)',
  },
  headerContainer: {
    backgroundColor: MD3_COLORS.background,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  headerTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  headerActionBtn: {
    borderRadius: 16,
    paddingHorizontal: 15,
    minHeight: 44,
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
    borderRadius: 18,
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
  progressTrack: {
    width: '100%',
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  skeletonCircle: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#E2E8F0',
  },
  skeletonBar: {
    height: 15,
    borderRadius: 7,
    backgroundColor: '#E2E8F0',
  },
  dateButton: {
    backgroundColor: MD3_COLORS.inputFill,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(148,163,184,0.18)',
    minHeight: 58,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  dateButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateValueText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  dateHintText: {
    fontSize: 12,
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  yearStepBtn: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCenterChip: {
    flex: 1,
    height: 48,
    borderRadius: 15,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCenterText: {
    fontSize: 17,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  yearGridItem: {
    width: '31%',
    height: 44,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearGridText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  subSectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: MD3_COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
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
    borderRadius: 13,
    backgroundColor: '#F4F6FA',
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
    borderRadius: 13,
    backgroundColor: '#F4F6FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellText: {
    fontSize: 15,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  confirmMessage: {
    fontSize: 16,
    lineHeight: 24,
    color: MD3_COLORS.onSurfaceVariant,
    paddingVertical: 6,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 32,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  emptyIconCircle: {
    width: 66,
    height: 66,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14,
    color: MD3_COLORS.textMuted,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 21,
  },
});
