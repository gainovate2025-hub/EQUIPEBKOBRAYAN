import {
  LayoutDashboard, Percent, Trophy, Settings, Zap, PhoneCall, TrendingUp, Receipt, CalendarClock, Hash, KeyRound, ListTodo, Wallet, ExternalLink, ClipboardList, MessageCircle, Bug, BarChart3, Table2, BadgeCheck } from 'lucide-react'
import { useAuth } from '../../lib/AuthContext'
import AppShell from '../../components/ui/AppShell'
import { SupervisorDataProvider } from '../../lib/SupervisorDataContext'

const NAV_ITEMS = [
  { to: '/supervisor', label: 'Início', end: true, icon: LayoutDashboard },
  { to: '/supervisor/assistente', label: 'Assistente', icon: MessageCircle, soDe: 'brayan' },
  { to: '/supervisor/tarefas', label: 'Tarefas', icon: ListTodo },
  { to: '/supervisor/comprovantes', label: 'Faturas enviadas', icon: Receipt, grupo: 'Produção da equipe' },
  { to: '/supervisor/custcodes', label: 'Contestações', icon: Hash, grupo: 'Produção da equipe' },
  { to: '/supervisor/reagendamentos', label: 'Reagendamentos', icon: CalendarClock, grupo: 'Produção da equipe' },
  { to: '/supervisor/vendas-desempenho', label: 'Vendas', icon: TrendingUp, grupo: 'Produção da equipe' },
  { to: '/supervisor/casos', label: 'Casos (planilha)', icon: Table2, grupo: 'Produção da equipe' },
  { to: '/supervisor/faturas-pagas', label: 'Pagas e contestadas', icon: BadgeCheck, grupo: 'Produção da equipe' },
  { to: '/supervisor/relatorio-comissao', label: 'Relatório e comissão', icon: BarChart3, grupo: 'Produção da equipe' },
  { to: '/supervisor/relatorio', label: 'Relatório da equipe', icon: ClipboardList, grupo: 'Resultados' },
  { to: '/supervisor/comissao', label: 'Comissão da equipe', icon: Percent, grupo: 'Resultados' },
  { to: '/supervisor/minha-comissao', label: 'Minha comissão', icon: Wallet, grupo: 'Resultados' },
  { to: '/supervisor/ranking', label: 'Ranking', icon: Trophy, grupo: 'Resultados' },
  { to: '/supervisor/venda-cnpj', label: 'Consulta CNPJ e venda', icon: PhoneCall, grupo: 'Automações' },
  { to: '/supervisor/crivo', label: 'Crivo TIM', icon: Zap, grupo: 'Automações' },
  { to: 'https://p2b-automation-frontend.onrender.com', label: 'P2B (CustCode)', icon: ExternalLink, externo: true, grupo: 'Automações' },
  { to: '/supervisor/login-rsa', label: 'Login automático', icon: KeyRound, grupo: 'Automações' },
  { to: '/supervisor/erros', label: 'ERROS', icon: Bug, grupo: 'Automações' },
  { to: '/supervisor/configuracoes', label: 'Configurações', icon: Settings, grupo: 'Conta' },
]

export default function SupervisorLayout() {
  const { profile } = useAuth()
  // Assistente só aparece na matrícula do dono.
  const items = NAV_ITEMS.filter((i) => !i.soDe || i.soDe === profile?.username)
  return (
    <SupervisorDataProvider>
      <AppShell
        titulo="BKO · Supervisão"
        inicio="/supervisor"
        items={items}
        preto={profile?.role === 'supervisor' || profile?.role === 'lider'}
      />
    </SupervisorDataProvider>
  )
}
