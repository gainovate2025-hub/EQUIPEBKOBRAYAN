import BkoCasos from '../bko/Casos'
import { useAuth } from '../../lib/AuthContext'

// Mesma tela de casos do BKO; o supervisor (não o líder) também escolhe a aba
// e o nome do filtro da planilha de fatura.
export default function SupervisorCasos() {
  const { role } = useAuth()
  return <BkoCasos supervisor={role === 'supervisor'} />
}
