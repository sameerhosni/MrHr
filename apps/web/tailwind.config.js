import { colors } from '@availo/ui-tokens';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: colors.primary,
          dark: colors.primaryDark,
          light: colors.primaryLight,
        },
        ink: {
          DEFAULT: colors.ink,
          muted: colors.inkMuted,
          subtle: colors.inkSubtle,
        },
        surface: {
          DEFAULT: colors.surface,
          alt: colors.surfaceAlt,
          sunken: colors.surfaceSunken,
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
      borderRadius: {
        xl: '16px',
        '2xl': '20px',
      },
    },
  },
  plugins: [],
};
