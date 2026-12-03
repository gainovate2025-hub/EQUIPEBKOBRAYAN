/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Tema claro no padrão das telas da TIM (10/11/2026): fundo cinza-
        // azulado, cartões brancos, azul-marinho no menu e azul TIM nos
        // botões. Antes era escuro com dourado.
        paper: 'rgb(var(--paper) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        // subtle escurecido em 10/11/2026: o #8a96ab antigo ficava fraco
        // demais sobre o branco (placeholder e textos de apoio).
        subtle: 'rgb(var(--subtle) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        // Borda dos campos de formulário: mais escura que "line" pra o campo
        // aparecer bem sobre o cartão branco (padrão da tela da TIM).
        field: 'rgb(var(--field) / <alpha-value>)',
        divider: 'rgb(var(--divider) / <alpha-value>)',
        sidebar: {
          DEFAULT: 'rgb(var(--sidebar-default) / <alpha-value>)',
          hover: 'rgb(var(--sidebar-hover) / <alpha-value>)',
          active: 'rgb(var(--sidebar-active) / <alpha-value>)',
          border: 'rgb(var(--sidebar-border) / <alpha-value>)',
          text: 'rgb(var(--sidebar-text) / <alpha-value>)',
          textMuted: 'rgb(var(--sidebar-textmuted) / <alpha-value>)',
        },
        brand: {
          50: 'rgb(var(--brand-50) / <alpha-value>)',
          100: 'rgb(var(--brand-100) / <alpha-value>)',
          200: 'rgb(var(--brand-200) / <alpha-value>)',
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
          800: 'rgb(var(--brand-800) / <alpha-value>)',
          900: 'rgb(var(--brand-900) / <alpha-value>)',
        },
        // Vermelho TIM, usado só em detalhes (risco do logo, obrigatório *).
        tim: '#d6262e',
        // Posições do ranking (1º, 2º, 3º). Ouro e prata claros pra texto
        // escuro ficar legível; bronze escuro pra texto branco (10/11/2026).
        medal: { gold: '#e8c35a', silver: '#cdd5e1', bronze: '#9a5a32' },
        good: { text: 'rgb(var(--good-text) / <alpha-value>)', bg: 'rgb(var(--good-bg) / <alpha-value>)', border: 'rgb(var(--good-border) / <alpha-value>)' },
        warn: { text: 'rgb(var(--warn-text) / <alpha-value>)', bg: 'rgb(var(--warn-bg) / <alpha-value>)', border: 'rgb(var(--warn-border) / <alpha-value>)' },
        bad: { text: 'rgb(var(--bad-text) / <alpha-value>)', bg: 'rgb(var(--bad-bg) / <alpha-value>)', border: 'rgb(var(--bad-border) / <alpha-value>)' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.06)',
        modal: '0 20px 48px rgba(15,31,69,.25)',
        focus: '0 0 0 3px rgba(31,95,209,.2)',
      },
      borderRadius: {
        lg2: '0.5rem',
      },
    },
  },
  plugins: [],
}
