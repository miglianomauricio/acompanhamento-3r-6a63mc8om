import ParticipantReport from '@/pages/participants/ParticipantReport'

/**
 * Página "Meu percurso" na área do cliente (/jornada/meu-percurso).
 *
 * Reutiliza exatamente o mesmo componente de relatório do educador (ParticipantReport),
 * adaptando apenas a fonte de dados (participante logado vinculado a @request.auth)
 * e ocultando controles restritos de educador (edição de recomendações, links administrativos).
 */
export default function JourneyTrajectory() {
  return <ParticipantReport isClientView={true} />
}
