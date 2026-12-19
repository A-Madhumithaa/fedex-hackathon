/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        nexora: {
          base: '#050816',
          surface: '#0A1024',
          raised: '#0F1730',
          hover: '#16204A',
          border: 'rgba(148,163,184,0.12)',
          'border-strong': 'rgba(99,102,241,0.35)',
          cyan: '#22D3EE',
          blue: '#3B82F6',
          indigo: '#6366F1',
          violet: '#8B5CF6',
          magenta: '#D946EF',
          healthy: '#22C55E',
          warning: '#F59E0B',
          critical: '#EF4444',
          info: '#38BDF8',
          idle: '#64748B',
          text: '#E6EAF5',
          secondary: '#9AA6C7',
          muted: '#64709A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        eyebrow: ['10.5px', { lineHeight: '14px', letterSpacing: '0.16em' }],
      },
      borderRadius: {
        card: '12px',
        panel: '16px',
      },
      boxShadow: {
        'glow-cyan': '0 0 24px -4px rgba(34, 211, 238, 0.35)',
        'glow-indigo': '0 0 28px -6px rgba(99, 102, 241, 0.4)',
        'glow-violet': '0 0 28px -6px rgba(139, 92, 246, 0.4)',
        'glow-critical': '0 0 26px -4px rgba(239, 68, 68, 0.42)',
        'glow-healthy': '0 0 22px -6px rgba(34, 197, 94, 0.35)',
        'glow-warning': '0 0 22px -6px rgba(245, 158, 11, 0.35)',
        glass: 'inset 0 1px 0 0 rgba(255,255,255,0.06), 0 12px 32px -12px rgba(2,6,23,0.75)',
      },
      backgroundImage: {
        'nexora-hero': 'linear-gradient(135deg, #0B1230 0%, #1B1650 55%, #2A1B6B 100%)',
        'nexora-accent': 'linear-gradient(90deg, #22D3EE 0%, #3B82F6 50%, #8B5CF6 100%)',
        'nexora-accent-magenta': 'linear-gradient(135deg, #3B82F6 0%, #8B5CF6 55%, #D946EF 100%)',
        'nexora-card': 'linear-gradient(180deg, rgba(15,23,48,0.72) 0%, rgba(10,16,36,0.82) 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'aurora-1': 'aurora1 22s ease-in-out infinite',
        'aurora-2': 'aurora2 28s ease-in-out infinite',
        'border-spin': 'borderSpin 4s linear infinite',
        shimmer: 'shimmer 1.8s linear infinite',
        dash: 'dash 1.2s linear infinite',
        'critical-pulse': 'criticalPulse 2.4s ease-in-out infinite',
        'orbit-slow': 'spin 18s linear infinite',
      },
      keyframes: {
        aurora1: {
          '0%, 100%': { transform: 'translate(0%, 0%) scale(1)' },
          '50%': { transform: 'translate(6%, 8%) scale(1.12)' },
        },
        aurora2: {
          '0%, 100%': { transform: 'translate(0%, 0%) scale(1)' },
          '50%': { transform: 'translate(-8%, -6%) scale(1.08)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        dash: {
          to: { strokeDashoffset: '-24' },
        },
        criticalPulse: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(239,68,68,0.28), inset 0 1px 0 0 rgba(239,68,68,0.35)' },
          '50%': { boxShadow: '0 0 22px 2px rgba(239,68,68,0.42), inset 0 1px 0 0 rgba(239,68,68,0.65)' },
        },
        borderSpin: {
          '0%': { '--angle': '0deg' },
          '100%': { '--angle': '360deg' },
        },
      },
    },
  },
  plugins: [],
};
