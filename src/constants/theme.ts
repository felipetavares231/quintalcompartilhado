/**
 * Paleta do QuintalCompartilhado — tons de verde e creme, inspirados no protótipo.
 */
export const Colors = {
  primary: '#2E7D32',
  primaryDark: '#1B5E20',
  primarySoft: '#E3F0DF',
  background: '#F6F3EA',
  surface: '#FFFFFF',
  surfaceMuted: '#EFEBDF',
  border: '#E2DDCF',
  text: '#1F2A1F',
  textSecondary: '#6B7368',
  textMuted: '#9AA096',
  warning: '#B7791F',
  warningSoft: '#FCEFD6',
  danger: '#C62828',
  dangerSoft: '#FBE3E1',
  info: '#2B6CB0',
  white: '#FFFFFF',
} as const;

export const Radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const Spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const Shadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
} as const;
