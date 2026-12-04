import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import DonodependenciaQuiz from '@/pages/public/DonodependenciaQuiz'
import DonoQuizLeads from '@/pages/admin/DonoQuizLeads'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/hooks/use-auth'
import Layout from './components/Layout'
import JourneyLayout from './components/JourneyLayout'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import HomeDashboard from './pages/HomeDashboard'
import ParticipantsList from './pages/participants/ParticipantsList'
import ParticipantDetail from './pages/participants/ParticipantDetail'
import ParticipantReport from './pages/participants/ParticipantReport'
import ConversationForm from './pages/conversations/ConversationForm'
import ConversationDiary from './pages/conversations/ConversationDiary'
import DiscoveryForm from './pages/conversations/DiscoveryForm'
import ParticipantForm from './pages/participants/ParticipantForm'
import Commitments from './pages/Commitments'
import EducatorsList from './pages/educators/EducatorsList'
import EducatorForm from './pages/educators/EducatorForm'
import EducatorEdit from './pages/educators/EducatorEdit'
import History from './pages/History'
import Settings from './pages/Settings'
import Conversations from './pages/Conversations'
import AddUser from './pages/admin/AddUser'
import UsersList from './pages/admin/UsersList'
import UserDetail from './pages/admin/UserDetail'
import ContentsAdmin from './pages/admin/ContentsAdmin'
import Companies from './pages/Companies'
import MesaEmpresa from './pages/MesaEmpresa'
import MesaLider from './pages/MesaLider'
import MesaPrograma from './pages/MesaPrograma'
import { CadernoTrabalho } from './pages/CadernoTrabalho'
import AcompanhamentoHub from './pages/AcompanhamentoHub'
import JourneyHome from './pages/journey/JourneyHome'
import JourneyConversations from './pages/journey/JourneyConversations'
import JourneyDeepen from './pages/journey/JourneyDeepen'
import JourneyRealizations from './pages/journey/JourneyRealizations'
import JourneyTrajectory from './pages/journey/JourneyTrajectory'
import JourneySurveys from './pages/journey/JourneySurveys'
import JourneySurveyDetail from './pages/journey/JourneySurveyDetail'
import SurveysAdmin from './pages/admin/SurveysAdmin'
import SurveyDetailAdmin from './pages/admin/SurveyDetailAdmin'
import BalancosAdmin from './pages/admin/BalancosAdmin'
import BalancoDetailAdmin from './pages/admin/BalancoDetailAdmin'
import JourneyBalanco from './pages/journey/JourneyBalanco'
import BalancoColaborador from './pages/public/BalancoColaborador'
import StructuredApplyPublic from './pages/public/StructuredApplyPublic'
import { ApplicationsManager } from './pages/surveys/ApplicationsManager'
import PesquisasModuleHome from './pages/surveys/PesquisasModuleHome'
import InstrumentBuilder from './pages/surveys/InstrumentBuilder'
import InstrumentPreview from './pages/surveys/InstrumentPreview'
import UniversoRelacoes from './pages/UniversoRelacoes'
import UniversoPessoas from './pages/UniversoPessoas'
import NotFound from './pages/NotFound'

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <div className="p-8 text-center text-muted-foreground">Carregando...</div>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

const EducatorRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isAuthenticated, loading } = useAuth()
  if (loading) return <div className="p-8 text-center text-muted-foreground">Carregando...</div>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.role === 'participante' || user?.role === 'cliente')
    return <Navigate to="/jornada" replace />
  return <>{children}</>
}

/** Guarda de rota Master: educador/participante é redirecionado, nunca vê a página. */
const MasterRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isAuthenticated, loading } = useAuth()
  if (loading) return <div className="p-8 text-center text-muted-foreground">Carregando...</div>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (user?.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Routes>
          <Route path="/login" element={<Login />} />
          {/* Quiz público Donodependência — fora do guarda de autenticação (sem login) */}
          <Route path="/donodependencia" element={<DonodependenciaQuiz />} />
          {/* Balanço do Desafio — página pública do colaborador (sem login, com ou sem token no link) */}
          <Route path="/balanco" element={<BalancoColaborador />} />
          <Route path="/balanco/" element={<BalancoColaborador />} />
          <Route path="/balanco/:token" element={<BalancoColaborador />} />
          <Route path="/balanco-lider-link/:id" element={<BalancoColaborador />} />
          {/* Pesquisas Estruturadas — página pública de resposta (sem login) */}
          <Route path="/p/pesquisa/:token" element={<StructuredApplyPublic />} />
          <Route path="/esqueci-minha-senha" element={<Login initialForgotPassword={true} />} />
          <Route path="/recuperar-senha" element={<Login initialForgotPassword={true} />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/redefinir-senha" element={<ResetPassword />} />

          {/* Área Exclusiva do Participante: Minha Jornada */}
          <Route
            path="/jornada"
            element={
              <ProtectedRoute>
                <JourneyLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<JourneyHome />} />
            <Route path="meu-percurso" element={<JourneyTrajectory />} />
            <Route path="conversas" element={<JourneyConversations />} />
            <Route path="aprofundar" element={<JourneyDeepen />} />
            <Route path="pesquisas" element={<JourneySurveys />} />
            <Route path="pesquisas/:slug" element={<JourneySurveyDetail />} />
            <Route path="balanco" element={<JourneyBalanco />} />
            <Route path="realizacoes" element={<JourneyRealizations />} />
            <Route path="historia" element={<History />} />
          </Route>

          {/* Universo de Relações — exclusivo do Master (Bloco 3.1).
              Proteção em DUAS camadas: guarda de rota aqui e, no backend,
              o hook universo_relacoes.js nega não-Master na rota de dados.
              Layout institucional próprio, fora do Layout do educador. */}
          <Route
            path="/universo-de-relacoes"
            element={
              <MasterRoute>
                <UniversoRelacoes />
              </MasterRoute>
            }
          />

          {/* Universo de Pessoas — exclusivo do Master (Bloco 3.3, Entrega 2).
              Mesmas DUAS camadas do Universo de Relações: guarda MasterRoute
              aqui e, no backend, o hook universo_pessoas.js nega não-Master
              na rota de dados. Layout institucional próprio. */}
          <Route
            path="/universo-de-pessoas"
            element={
              <MasterRoute>
                <UniversoPessoas />
              </MasterRoute>
            }
          />

          {/* Painel do Educador / Administrador */}
          <Route
            element={
              <EducatorRoute>
                <Layout />
              </EducatorRoute>
            }
          >
            <Route path="/" element={<HomeDashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/historia" element={<History />} />
            <Route path="/participants/new" element={<ParticipantForm />} />
            <Route path="/participants" element={<ParticipantsList />} />
            <Route path="/participants/:id" element={<ParticipantDetail />} />
            <Route path="/participants/:id/relatorio" element={<ParticipantReport />} />
            <Route path="/participants/:id/edit" element={<ParticipantForm />} />
            <Route path="/participants/:id/conversations/new" element={<ConversationForm />} />
            <Route path="/conversations/diary/:id" element={<ConversationDiary />} />
            <Route path="/conversations/discoveries/new" element={<DiscoveryForm />} />
            <Route path="/conversations/discoveries/:id/edit" element={<DiscoveryForm />} />
            <Route path="/conversations/:id/edit" element={<ConversationForm />} />
            <Route path="/conversations/:id" element={<ConversationForm />} />
            <Route path="/conversations/new" element={<ConversationForm />} />
            <Route path="/conversations" element={<Conversations />} />
            <Route path="/admin/pesquisas" element={<SurveysAdmin />} />
            <Route path="/admin/pesquisas/:id" element={<SurveyDetailAdmin />} />
            <Route path="/admin/balancos" element={<BalancosAdmin />} />
            <Route path="/admin/balancos/:id" element={<BalancoDetailAdmin />} />
            <Route path="/balancos" element={<Navigate to="/admin/balancos" replace />} />
            {/* Módulo Pesquisas (educador) — instrumentos estruturados (Bloco 1) */}
            <Route path="/pesquisas" element={<PesquisasModuleHome />} />
            <Route path="/pesquisas/nova" element={<InstrumentBuilder />} />
            <Route path="/pesquisas/:id/editar" element={<InstrumentBuilder />} />
            <Route path="/pesquisas/:id/previa" element={<InstrumentPreview />} />
            <Route path="/pesquisas/aplicacoes" element={<ApplicationsManager />} />
            <Route path="/pesquisas/aplicacoes/nova" element={<ApplicationsManager />} />
            <Route path="/pesquisas/aplicacoes/:id" element={<ApplicationsManager />} />
            <Route path="/admin/conteudos" element={<ContentsAdmin />} />
            <Route path="/admin/leads" element={<DonoQuizLeads />} />
            <Route path="/leads" element={<Navigate to="/admin/leads" replace />} />
            <Route path="/conteudos" element={<Navigate to="/admin/conteudos" replace />} />
            <Route path="/educadores" element={<EducatorsList />} />
            <Route path="/educadores/new" element={<EducatorForm />} />
            <Route path="/educadores/:id/edit" element={<EducatorEdit />} />
            <Route path="/educators" element={<Navigate to="/educadores" replace />} />
            <Route path="/educators/new" element={<Navigate to="/educadores/new" replace />} />
            <Route path="/commitments" element={<Commitments />} />
            <Route path="/usuarios" element={<UsersList />} />
            <Route path="/usuarios/new" element={<AddUser />} />
            <Route path="/usuarios/:id" element={<UserDetail />} />
            <Route path="/admin/add-user" element={<Navigate to="/usuarios/new" replace />} />
            <Route path="/acompanhamento" element={<AcompanhamentoHub />} />
            <Route path="/obras" element={<Companies />} />
            <Route path="/empresas" element={<Navigate to="/obras" replace />} />
            <Route path="/companies" element={<Navigate to="/obras" replace />} />
            <Route path="/mesa/empresa/:id" element={<MesaEmpresa />} />
            <Route path="/mesa/pessoa/:id" element={<MesaLider />} />
            <Route path="/mesa/lider/:id" element={<Navigate to="/mesa/pessoa/:id" replace />} />
            <Route path="/mesa/programa/:id" element={<MesaPrograma />} />
            <Route path="/caderno/:id" element={<CadernoTrabalho />} />
            <Route path="/meu-perfil" element={<Settings />} />
            <Route path="/settings" element={<Navigate to="/meu-perfil" replace />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
// Release v0.0.223 QA verified - Entrega 4 limpa
