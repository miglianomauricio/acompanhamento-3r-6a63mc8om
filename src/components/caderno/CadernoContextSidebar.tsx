import React from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Building2,
  User,
  GraduationCap,
  Calendar,
  Layers,
  History,
  FileText,
  Compass,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import type { CadernoContextData } from '@/services/caderno-trabalho'
import { Link } from 'react-router-dom'

interface CadernoContextSidebarProps {
  data: CadernoContextData
  onLoadPreviousPlan?: (planId: string) => void
}

export function CadernoContextSidebar({ data }: CadernoContextSidebarProps) {
  const { companyDetails, participantDetails, programDetails, previousPlans } = data

  return (
    <div className="space-y-4">
      {/* Contexto da Empresa */}
      {companyDetails && (
        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="p-3 pb-2 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Building2 className="h-3.5 w-3.5 text-slate-600" />
                Empresa: {companyDetails.name}
              </div>
              <Button asChild variant="ghost" size="sm" className="h-6 w-6 p-0 text-slate-500">
                <Link
                  to={`/mesa/empresa/${companyDetails.id}`}
                  target="_blank"
                  title="Abrir Mesa da Empresa em nova aba"
                >
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-3 space-y-2 text-xs">
            {companyDetails.desafioAtual ? (
              <div className="rounded bg-amber-50/60 p-2 border border-amber-100">
                <span className="font-semibold text-amber-900 block mb-0.5">
                  Desafio Atual da Empresa:
                </span>
                <p className="text-slate-700 text-[11px] leading-relaxed line-clamp-3">
                  {companyDetails.desafioAtual}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground text-[11px]">
                Nenhum desafio registrado em notas.
              </p>
            )}

            {/* Construções Educativas Relevantes */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-medium text-slate-700 flex items-center gap-1">
                  <Layers className="h-3 w-3 text-indigo-500" />
                  Construções ({companyDetails.artifactsCount})
                </span>
              </div>
              {companyDetails.artifacts.length > 0 ? (
                <div className="space-y-1">
                  {companyDetails.artifacts.slice(0, 3).map((art) => (
                    <div
                      key={art.id}
                      className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-medium text-slate-800" title={art.title}>
                        {art.title}
                      </span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 uppercase">
                        {art.artifact_type} v{art.version}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground italic">
                  Nenhuma construção ativa ainda.
                </p>
              )}
            </div>

            {/* Contadores da Empresa */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
              <div className="rounded bg-slate-50 p-1.5 text-center">
                <span className="text-slate-500 block text-[10px]">Conversas</span>
                <span className="font-semibold text-slate-800">
                  {companyDetails.conversationsCount}
                </span>
              </div>
              <div className="rounded bg-slate-50 p-1.5 text-center">
                <span className="text-slate-500 block text-[10px]">Descobertas</span>
                <span className="font-semibold text-slate-800">
                  {companyDetails.discoveriesCount}
                </span>
              </div>
              <div className="rounded bg-slate-50 p-1.5 text-center">
                <span className="text-slate-500 block text-[10px]">Compromissos</span>
                <span className="font-semibold text-slate-800">
                  {companyDetails.commitmentsCount}
                </span>
              </div>
              <div className="rounded bg-slate-50 p-1.5 text-center">
                <span className="text-slate-500 block text-[10px]">Balanços</span>
                <span className="font-semibold text-slate-800">{companyDetails.balancosCount}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Contexto do Líder */}
      {participantDetails && (
        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="p-3 pb-2 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <User className="h-3.5 w-3.5 text-slate-600" />
                Líder: {participantDetails.name}
              </div>
              <Button asChild variant="ghost" size="sm" className="h-6 w-6 p-0 text-slate-500">
                <Link
                  to={`/mesa/pessoa/${participantDetails.id}`}
                  target="_blank"
                  title="Abrir Mesa do Líder em nova aba"
                >
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-3 space-y-2 text-xs">
            {participantDetails.currentChallenge ? (
              <div className="rounded bg-indigo-50/60 p-2 border border-indigo-100">
                <span className="font-semibold text-indigo-900 block mb-0.5">
                  Desafio do Líder / Ponto A:
                </span>
                <p className="text-slate-700 text-[11px] leading-relaxed line-clamp-3">
                  {participantDetails.currentChallenge}
                </p>
              </div>
            ) : null}

            {participantDetails.vitalPriorities ? (
              <div className="rounded bg-emerald-50/60 p-2 border border-emerald-100">
                <span className="font-semibold text-emerald-900 block mb-0.5">O que é Vital:</span>
                <p className="text-slate-700 text-[11px] leading-relaxed line-clamp-2">
                  {participantDetails.vitalPriorities}
                </p>
              </div>
            ) : null}

            {participantDetails.pontoBExpectations ? (
              <div className="rounded bg-sky-50/60 p-2 border border-sky-100">
                <span className="font-semibold text-sky-900 block mb-0.5">
                  Ponto B / Conquistas desejadas:
                </span>
                <p className="text-slate-700 text-[11px] leading-relaxed line-clamp-2">
                  {participantDetails.pontoBExpectations}
                </p>
              </div>
            ) : null}

            {/* Contadores do Líder */}
            <div className="grid grid-cols-3 gap-1 pt-1 text-[11px]">
              <div className="rounded bg-slate-50 p-1 text-center">
                <span className="text-slate-500 block text-[9px]">Conversas</span>
                <span className="font-semibold text-slate-800">
                  {participantDetails.conversationsCount}
                </span>
              </div>
              <div className="rounded bg-slate-50 p-1 text-center">
                <span className="text-slate-500 block text-[9px]">Descobertas</span>
                <span className="font-semibold text-slate-800">
                  {participantDetails.discoveriesCount}
                </span>
              </div>
              <div className="rounded bg-slate-50 p-1 text-center">
                <span className="text-slate-500 block text-[9px]">Compromissos</span>
                <span className="font-semibold text-slate-800">
                  {participantDetails.commitmentsCount}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Contexto do Programa / Turma / Encontros */}
      {programDetails && (
        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="p-3 pb-2 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <GraduationCap className="h-3.5 w-3.5 text-slate-600" />
                Programa: {programDetails.name}
              </div>
              <Button asChild variant="ghost" size="sm" className="h-6 w-6 p-0 text-slate-500">
                <Link
                  to={`/mesa/programa/${programDetails.id}`}
                  target="_blank"
                  title="Abrir Mesa do Programa em nova aba"
                >
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{programDetails.cohortsCount} turmas</span>
              <span>{programDetails.participantsCount} participantes</span>
              <span>{programDetails.sessionsCount} encontros</span>
            </div>

            {programDetails.sessions.length > 0 && (
              <div className="space-y-1 pt-1">
                <span className="font-medium text-slate-700 block text-[11px]">
                  Encontros da Trilha:
                </span>
                <div className="space-y-1">
                  {programDetails.sessions.slice(0, 4).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-[11px]"
                    >
                      <span className="truncate text-slate-800" title={s.title}>
                        {s.title}
                      </span>
                      {s.date ? (
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(s.date).toLocaleDateString('pt-BR')}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Planejamentos Anteriores do mesmo contexto */}
      {previousPlans.length > 0 && (
        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="p-3 pb-2 bg-slate-50/70 border-b border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <History className="h-3.5 w-3.5 text-slate-600" />
              Planejamentos Anteriores ({previousPlans.length})
            </div>
          </CardHeader>
          <CardContent className="p-3 space-y-1.5 text-xs">
            {previousPlans.slice(0, 4).map((p) => (
              <Link
                key={p.id}
                to={`/caderno/${p.id}`}
                className="block rounded border border-slate-100 bg-slate-50/50 p-2 hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center justify-between mb-0.5">
                  <span className="font-medium text-slate-800 truncate text-[11px]">{p.title}</span>
                  <Badge variant="outline" className="text-[9px] px-1 py-0 h-4">
                    {p.status || 'em_preparacao'}
                  </Badge>
                </div>
                {p.educational_intention && (
                  <p className="text-slate-500 text-[10px] line-clamp-2">
                    {p.educational_intention}
                  </p>
                )}
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
