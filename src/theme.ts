import { Platform } from 'react-native';

/** Native driver is only available off-web. */
export const ND = Platform.OS !== 'web';

export const C = {
  bg: '#F5F4F0',
  surface: '#FFFFFF',
  ink: '#15141A',
  inkSoft: '#2A2930',
  text: '#15141A',
  sub: '#6B6875',
  faint: '#A6A3AE',
  line: '#E6E3DD',
  key: '#EFEDE8',
  good: '#1E8A5F',
  goodSoft: '#E3F2EA',
  bad: '#D1453B',
  badSoft: '#FBE6E3',
  pending: '#D9D6CF',
};

export const card = {
  backgroundColor: C.surface,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: C.line,
} as const;
