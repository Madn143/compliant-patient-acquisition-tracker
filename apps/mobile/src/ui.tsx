import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
export const colors = {
  ink: '#152b3b',
  muted: '#607487',
  accent: '#087e75',
  bg: '#f3f7f7',
  line: '#d7e2e5',
  danger: '#a83232',
  white: '#fff',
};
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <View style={s.root}>
      <Text accessibilityRole="alert" style={s.banner}>
        Demo data only · Never enter real patient information
      </Text>
      <View style={s.nav}>
        {(
          [
            ['Dashboard', '/'],
            ['Content', '/content'],
            ['Capture lead', '/lead'],
            ['Bookings', '/bookings'],
            ['Audit log', '/audit'],
          ] as [string, string][]
        ).map(([label, href]) => (
          <Text
            key={href}
            accessibilityRole="link"
            onPress={() => router.push(href)}
            style={s.navItem}
          >
            {label}
          </Text>
        ))}
      </View>
      <ScrollView contentContainerStyle={s.page}>{children}</ScrollView>
    </View>
  );
}
export function Title({ children }: { children: string }) {
  return <Text style={s.title}>{children}</Text>;
}
export function Button({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[s.button, disabled && { opacity: 0.5 }]}
    >
      <Text style={s.buttonText}>{label}</Text>
    </Pressable>
  );
}
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'numeric';
}) {
  return (
    <View style={{ gap: 5, marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        keyboardType={keyboardType}
        style={s.input}
      />
    </View>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  return <View style={s.card}>{children}</View>;
}
export function State({
  loading,
  error,
  empty,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
}) {
  if (loading)
    return (
      <View style={{ padding: 20 }}>
        <ActivityIndicator />
        <Text>Loading…</Text>
      </View>
    );
  if (error)
    return (
      <Text accessibilityRole="alert" style={{ color: colors.danger, padding: 12 }}>
        {error}
      </Text>
    );
  if (empty)
    return (
      <Text style={{ color: colors.muted, padding: 12 }}>
        No records yet. Demo records will appear here when available.
      </Text>
    );
  return null;
}
export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  banner: {
    backgroundColor: '#fff1cf',
    color: '#624a05',
    padding: 10,
    textAlign: 'center',
    fontWeight: '700',
  },
  nav: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  navItem: { padding: 8, color: colors.accent, fontWeight: '700' },
  page: { width: '100%', maxWidth: 960, alignSelf: 'center', padding: 20, gap: 12 },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, marginVertical: 6 },
  button: { backgroundColor: colors.accent, padding: 12, borderRadius: 8, alignSelf: 'flex-start' },
  buttonText: { color: colors.white, fontWeight: '700' },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    padding: 11,
    color: colors.ink,
  },
  label: { fontWeight: '700', color: colors.ink },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
});
