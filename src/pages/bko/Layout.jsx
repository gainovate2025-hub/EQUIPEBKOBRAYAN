import {
  LayoutDashboard, Receipt, FileCheck2, CalendarClock, Trophy, Percent, Hash, MessageCircle,
} from 'lucide-react'
import { useAuth } from '../../lib/AuthContext'
import AppShell from '../../components/ui/AppShell'
import { BkoDataProvider } from '../../lib/BkoDataContext'

const NAV_ITEMS = [
  { to: '/bko', label: 'Meu painel', end: true, icon: LayoutDashboard },
  { to: '/bko/assistente', label: 'Assistente', icon: MessageCircle },
  { to: '/bko/faturas', label: 'Faturas', icon: Receipt },
  { to: '/bko/comprovantes', label: 'Comprovantes', icon: FileCheck2 },
  { to: '/bko/custcode', label: 'CustCode', icon: Hash },
  { to: '/bko/reagendamentos', label: 'Reagendamento', icon: CalendarClock },
  { to: '/bko/ranking', label: 'Ranking', icon: Trophy },
  { to: '/bko/comissao', label: 'Minha comissão', icon: Percent },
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
