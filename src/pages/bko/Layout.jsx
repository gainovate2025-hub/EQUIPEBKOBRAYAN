import {
  LayoutDashboard, Receipt, FileCheck2, CalendarClock, Trophy, Percent, Hash, KeyRound, MessageCircle, Bug, Table2,
} from 'lucide-react'
import { useAuth } from '../../lib/AuthContext'
import AppShell from '../../components/ui/AppShell'
import { BkoDataProvider } from '../../lib/BkoDataContext'

const NAV_ITEMS = [
  { to: '/bko', label: 'Início', end: true, icon: LayoutDashboard },
  { to: '/bko/assistente', label: 'Assistente', icon: MessageCircle },
  { to: '/bko/casos', label: 'Casos', icon: Table2, grupo: 'Meu trabalho' },
  { to: '/bko/faturas', label: 'Clientes com fatura', icon: Receipt, grupo: 'Meu trabalho' },
  { to: '/bko/comprovantes', label: 'Enviar fatura', icon: FileCheck2, grupo: 'Meu trabalho' },
  { to: '/bko/custcode', label: 'Enviar contestação', icon: Hash, grupo: 'Meu trabalho' },
  { to: '/bko/reagendamentos', label: 'Reagendamentos', icon: CalendarClock, grupo: 'Meu trabalho' },
  { to: '/bko/comissao', label: 'Minha comissão', icon: Percent, grupo: 'Meus resultados' },
  { to: '/bko/ranking', label: 'Ranking', icon: Trophy, grupo: 'Meus resultados' },
  { to: '/bko/login-rsa', label: 'Login automático', icon: KeyRound, grupo: 'Ferramentas' },
  { to: '/bko/erros', label: 'ERROS', icon: Bug, grupo: 'Ferramentas' },
]

export default function BkoLayout() {
  const { portabilidade } = useAuth()
  const items = portabilidade ? NAV_ITEMS.filter((i) => i.to !== '/bko/assistente') : NAV_ITEMS
  return (
    <BkoDataProvider>
      <AppShell titulo="Painel BKO" inicio="/bko" items={items} />
    </BkoDataProvider>
  )
}
