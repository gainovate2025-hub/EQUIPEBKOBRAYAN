import { Routes, Route, Navigate } from 'react-router-dom'
import ProtectedRoute from './lib/ProtectedRoute'
import Login from './pages/Login'

import SupervisorLayout from './pages/supervisor/Layout'
import SupervisorDashboard from './pages/supervisor/Dashboard'
import SupervisorComissao from './pages/supervisor/Comissao'
import SupervisorConfiguracoes from './pages/supervisor/Configuracoes'
import SupervisorCrivo from './pages/supervisor/Crivo'
import SupervisorVendasDesempenho from './pages/supervisor/VendasDesempenho'
import SupervisorComprovantes from './pages/supervisor/Comprovantes'
import SupervisorReagendamentos from './pages/supervisor/Reagendamentos'
import SupervisorRelatorioEquipe from './pages/supervisor/RelatorioEquipe'
import SupervisorAssistente from './pages/supervisor/Assistente'
import SupervisorCustCodes from './pages/supervisor/CustCodes'

import BkoLayout from './pages/bko/Layout'
import BkoDashboard from './pages/bko/Dashboard'
import BkoComissao from './pages/bko/Comissao'
import BkoFaturas from './pages/bko/Faturas'
import BkoComprovantes from './pages/bko/Comprovantes'
import BkoReagendamentos from './pages/bko/Reagendamentos'
import BkoAssistente from './pages/bko/Assistente'
import BkoCustCode from './pages/bko/CustCode'
import BkoCasos from './pages/bko/Casos'
import SupervisorCasos from './pages/supervisor/Casos'
import SupervisorFaturasPagas from './pages/supervisor/FaturasPagas'
import SupervisorProducaoBkos from './pages/supervisor/ProducaoBkos'
import Ranking from './pages/Ranking'
import SupervisorMinhaComissao from './pages/supervisor/MinhaComissao'
import SupervisorTarefas from './pages/supervisor/Tarefas'
import Erros from './pages/Erros'
import LoginRsa from './pages/LoginRsa'

import OperacaoLayout from './pages/operacao/Layout'
import OperacaoConfiguracoes from './pages/supervisor/Configuracoes'
import OperacaoVendaCnpj from './pages/operacao/VendaCnpj'
import OperacaoConsultaUnificada from './pages/operacao/ConsultaUnificada'

import CadastroLayout from './pages/cadastro/Layout'
import CadastroVendasParaCadastro from './pages/cadastro/VendasParaCadastro'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/supervisor"
        element={
          <ProtectedRoute roles={['supervisor', 'lider']}>
            <SupervisorLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<SupervisorDashboard />} />
        <Route path="comissao" element={<SupervisorComissao />} />
        <Route path="comprovantes" element={<SupervisorComprovantes />} />
        <Route path="reagendamentos" element={<SupervisorReagendamentos />} />
        <Route path="custcodes" element={<SupervisorCustCodes />} />
        <Route path="ranking" element={<Ranking />} />
        <Route path="crivo" element={<SupervisorCrivo />} />
        <Route path="automacoes" element={<Navigate to="/supervisor/crivo" replace />} />
        <Route path="venda-cnpj" element={<OperacaoVendaCnpj />} />
        <Route path="vendas-desempenho" element={<SupervisorVendasDesempenho />} />
        <Route path="relatorio-comissao" element={<SupervisorProducaoBkos />} />
        <Route path="casos" element={<SupervisorCasos />} />
        <Route path="faturas-pagas" element={<SupervisorFaturasPagas />} />
        <Route path="assistente" element={<SupervisorAssistente />} />
        <Route path="relatorio" element={<SupervisorRelatorioEquipe />} />
        <Route path="minha-comissao" element={<SupervisorMinhaComissao />} />
        <Route path="tarefas" element={<SupervisorTarefas />} />
        <Route path="meu-relatorio" element={<Navigate to="/supervisor/tarefas" replace />} />
        <Route path="configuracoes" element={<SupervisorConfiguracoes />} />
        <Route path="login-rsa" element={<LoginRsa />} />
        <Route path="erros" element={<Erros />} />
      </Route>

      <Route
        path="/bko"
        element={
          <ProtectedRoute roles={['bko']}>
            <BkoLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<BkoDashboard />} />
        <Route path="faturas" element={<BkoFaturas />} />
        <Route path="comprovantes" element={<BkoComprovantes />} />
        <Route path="reagendamentos" element={<BkoReagendamentos />} />
        <Route path="assistente" element={<BkoAssistente />} />
        <Route path="custcode" element={<BkoCustCode />} />
        <Route path="casos" element={<BkoCasos />} />
        <Route path="ranking" element={<Ranking />} />
        <Route path="comissao" element={<BkoComissao />} />
        <Route path="login-rsa" element={<LoginRsa />} />
        <Route path="erros" element={<Erros />} />
      </Route>

      <Route
        path="/operacao"
        element={
          <ProtectedRoute roles={['operacao']}>
            <OperacaoLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OperacaoConsultaUnificada />} />
        <Route path="configuracoes" element={<OperacaoConfiguracoes />} />
        <Route path="login-rsa" element={<LoginRsa />} />
        <Route path="erros" element={<Erros />} />
      </Route>

      <Route
        path="/cadastro"
        element={
          <ProtectedRoute roles={['cadastro']}>
            <CadastroLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<CadastroVendasParaCadastro />} />
        <Route path="configuracoes" element={<OperacaoConfiguracoes />} />
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
