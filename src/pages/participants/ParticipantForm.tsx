import { useEffect, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Save, ArrowLeft, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { getPrograms } from '@/services/programs'
import { isMetanoiaProgram } from '@/lib/program-utils'
import { extractDate } from '@/lib/date-utils'
import { ProgramName, ProgramBadge } from '@/components/ProgramName'
import { ParticipantAvatar } from '@/components/ParticipantAvatar'
import { extractFieldErrors, getErrorMessage, type FieldErrors } from '@/lib/pocketbase/errors'
import { formatPhoneBR } from '@/lib/phone-utils'
import { useEducatorPrograms } from '@/hooks/use-educator-programs'
import { getParticipantPrograms, syncParticipantPrograms } from '@/services/participant-programs'
import { getUsers } from '@/services/users'
import { Checkbox } from '@/components/ui/checkbox'
import { CompanySelect } from '@/components/CompanySelect'
import { getCompanies, type CompanyRecord } from '@/services/companies'
import { ParticipantDeepenSelector } from '@/components/ParticipantDeepenSelector'
import {
  getParticipantDeepenContents,
  syncParticipantDeepenContents,
} from '@/services/participant-deepen'

interface SelectedProgramItem {
  program_id: string
  educador_id?: string
  status?: 'ativo' | 'concluido' | 'pausado'
}

export default function ParticipantForm() {
  const { id } = useParams()
  const isEdit = !!id
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const paramCompanyId = searchParams.get('company_id') || ''
  const { user } = useAuth()
  const educatorProgramIds = useEducatorPrograms()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [programs, setPrograms] = useState<any[]>([])
  const [educatorsList, setEducatorsList] = useState<any[]>([])
  const [companiesList, setCompaniesList] = useState<CompanyRecord[]>([])
  const [selectedPrograms, setSelectedPrograms] = useState<SelectedProgramItem[]>([])
  const [selectedDeepenContentIds, setSelectedDeepenContentIds] = useState<string[]>([])
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formData, setFormData] = useState({
    name: '',
    birth_date: '',
    celular: '',
    email: '',
    company: '',
    company_id: '',
    role: '',
    program_id: '',
    educador_id: '',
    team: '',
    status: 'ativo',
    periodicity_days: 15,
    next_date: '',
    goals: '',
  })

  useEffect(() => {
    getPrograms()
      .then((progs) => setPrograms(progs.filter((p) => isMetanoiaProgram(p.name))))
      .catch(() => {})
    getUsers("role = 'educador' || role = 'admin'")
      .then((edus) => setEducatorsList(edus))
      .catch(() => {})
    getCompanies()
      .then((comps) => {
        setCompaniesList(comps)
        if (!isEdit && paramCompanyId) {
          const matched = comps.find((c) => c.id === paramCompanyId)
          if (matched) {
            setFormData((prev) => ({
              ...prev,
              company_id: matched.id,
              company: matched.name,
            }))
          }
        }
      })
      .catch(() => {})
  }, [isEdit, paramCompanyId])

  useEffect(() => {
    if (isEdit && id) {
      Promise.all([
        pb.collection('participants').getOne(id),
        getParticipantPrograms(id).catch(() => []),
        getParticipantDeepenContents(id).catch(() => []),
      ])
        .then(([data, ppList, deepenList]) => {
          setSelectedDeepenContentIds(deepenList.map((d) => d.content_id))
          setFormData({
            name: data.name || '',
            birth_date: extractDate(data.birth_date),
            celular: data.celular || '',
            email: data.email || '',
            company: data.company || '',
            company_id: data.company_id || '',
            role: data.role || '',
            program_id: data.program_id || '',
            educador_id: data.educador_id || '',
            team: data.team || '',
            status: data.status || 'ativo',
            periodicity_days: data.periodicity_days || 15,
            next_date: extractDate(data.next_date),
            goals: data.goals || '',
          })
          if (ppList.length > 0) {
            setSelectedPrograms(
              ppList.map((pp) => ({
                program_id: pp.program_id,
                educador_id: pp.educador_id || data.educador_id || '',
                status: pp.status || (data.status as any) || 'ativo',
              })),
            )
          } else if (data.program_id) {
            setSelectedPrograms([
              {
                program_id: data.program_id,
                educador_id: data.educador_id || '',
                status: (data.status as any) || 'ativo',
              },
            ])
          }
        })
        .catch(() => navigate('/participants'))
    }
  }, [id, isEdit, navigate, user?.role, educatorProgramIds])

  const allowedPrograms = programs

  const handleChange = (field: string, value: any) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  const handleCelularChange = (value: string) =>
    setFormData((prev) => ({ ...prev, celular: formatPhoneBR(value) }))

  const toggleProgram = (progId: string) => {
    setSelectedPrograms((prev) => {
      const exists = prev.some((p) => p.program_id === progId)
      if (exists) return prev.filter((p) => p.program_id !== progId)
      return [
        ...prev,
        {
          program_id: progId,
          educador_id: formData.educador_id || user?.id || '',
          status: (formData.status as any) || 'ativo',
        },
      ]
    })
  }

  const updateProgramEducator = (progId: string, educadorId: string) => {
    setSelectedPrograms((prev) =>
      prev.map((item) =>
        item.program_id === progId ? { ...item, educador_id: educadorId } : item,
      ),
    )
  }

  const handleSave = async () => {
    if (!formData.name.trim()) {
      return toast({ description: 'Nome é obrigatório.', variant: 'destructive' })
    }
    // Se o colaborador NÃO estiver vinculado a uma Obra, exige ao menos um programa.
    // Se estiver vinculado a uma Obra (company_id ou company), o programa é opcional.
    const hasCompany = Boolean(formData.company_id || formData.company.trim())
    if (!hasCompany && selectedPrograms.length === 0) {
      return toast({
        description: 'Vincule a uma Obra ou selecione ao menos um programa.',
        variant: 'destructive',
      })
    }
    setLoading(true)
    setFieldErrors({})
    try {
      const primaryProgramId = selectedPrograms[0]?.program_id || formData.program_id || ''
      const primaryEducatorId = selectedPrograms[0]?.educador_id || formData.educador_id || user?.id

      const fd = new FormData()
      fd.append('name', formData.name)
      fd.append('birth_date', extractDate(formData.birth_date))
      fd.append('celular', formData.celular)
      fd.append('email', formData.email)
      fd.append('company', formData.company)
      if (formData.company_id) {
        fd.append('company_id', formData.company_id)
      } else {
        fd.append('company_id', '')
      }
      fd.append('role', formData.role)
      if (primaryProgramId) {
        fd.append('program_id', primaryProgramId)
      } else {
        fd.append('program_id', '')
      }
      if (primaryEducatorId) {
        fd.append('educador_id', primaryEducatorId)
      }
      fd.append('team', formData.team)
      fd.append('status', formData.status)
      fd.append('periodicity_days', String(formData.periodicity_days))
      fd.append('next_date', extractDate(formData.next_date))
      fd.append('goals', formData.goals)
      if (isEdit && id) {
        const updatedParticipant = await pb.collection('participants').update(id, fd)
        await syncParticipantPrograms(id, selectedPrograms)
        await syncParticipantDeepenContents(id, selectedDeepenContentIds, user?.id)

        // Sincronização automática com a conta de usuário (users) se houver user_id ou email correspondente
        const targetUserId = updatedParticipant.user_id
        const targetEmail = updatedParticipant.email ? updatedParticipant.email.trim() : ''

        const userUpdateData: Record<string, any> = {
          name: formData.name.trim(),
          celular: formData.celular.trim(),
          birth_date: extractDate(formData.birth_date),
        }

        try {
          if (targetUserId) {
            const existingUser = await pb
              .collection('users')
              .getOne(targetUserId)
              .catch(() => null)
            if (
              targetEmail &&
              existingUser &&
              existingUser.email?.toLowerCase() !== targetEmail.toLowerCase()
            ) {
              userUpdateData.email = targetEmail
              userUpdateData.emailConfirm = targetEmail
            }
            await pb.collection('users').update(targetUserId, userUpdateData)
          } else if (targetEmail) {
            const matchedUser = await pb
              .collection('users')
              .getFirstListItem(`email = "${targetEmail.toLowerCase()}"`)
              .catch(() => null)
            if (matchedUser?.id) {
              if (matchedUser.email?.toLowerCase() !== targetEmail.toLowerCase()) {
                userUpdateData.email = targetEmail
                userUpdateData.emailConfirm = targetEmail
              }
              await pb.collection('users').update(matchedUser.id, userUpdateData)
              // Também vincular o user_id no participante para manter relação formal
              await pb.collection('participants').update(id, { user_id: matchedUser.id })
            }
          }
        } catch (syncErr) {
          console.warn(
            'Aviso: Não foi possível sincronizar automaticamente o registro de usuário:',
            syncErr,
          )
        }

        navigate(`/participants/${id}`)
      } else {
        fd.append('educador_id', user?.id || '')
        const createdParticipant = await pb.collection('participants').create(fd)
        await syncParticipantPrograms(createdParticipant.id, selectedPrograms)
        await syncParticipantDeepenContents(
          createdParticipant.id,
          selectedDeepenContentIds,
          user?.id,
        )

        // Se já existir usuário com esse e-mail, vinculá-lo
        if (formData.email) {
          try {
            const matchedUser = await pb
              .collection('users')
              .getFirstListItem(`email = "${formData.email.trim()}"`)
            if (matchedUser?.id) {
              await pb
                .collection('participants')
                .update(createdParticipant.id, { user_id: matchedUser.id })
            }
          } catch {
            /* intentionally ignored */
          }
        }

        navigate('/usuarios')
      }
      toast({ description: 'Cliente salvo com sucesso.' })
    } catch (e) {
      console.error(e)
      setFieldErrors(extractFieldErrors(e))
      toast({ description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-serif font-bold">
          {isEdit ? 'Editar Cliente' : 'Novo Cliente'}
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Dados Principais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Avatar do Cliente</Label>
            <div className="flex items-center gap-4">
              <ParticipantAvatar name={formData.name || formData.email || 'Cliente'} size="lg" />
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-stone-700">Iniciais do Nome + Sobrenome</p>
                <p>Exibição automática com paleta temática Metanoia.</p>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Nome *</Label>
            <Input
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Nome do cliente"
            />
            {fieldErrors.name && <p className="text-sm text-red-500">{fieldErrors.name}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input
                type="date"
                value={formData.birth_date}
                onChange={(e) => handleChange('birth_date', e.target.value)}
              />
              {fieldErrors.birth_date && (
                <p className="text-sm text-red-500">{fieldErrors.birth_date}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Número do Celular</Label>
              <Input
                type="tel"
                value={formData.celular}
                onChange={(e) => handleCelularChange(e.target.value)}
                placeholder="(00) 00000-0000"
              />
              {fieldErrors.celular && <p className="text-sm text-red-500">{fieldErrors.celular}</p>}
            </div>
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="participante@exemplo.com"
              />
              {fieldErrors.email && <p className="text-sm text-red-500">{fieldErrors.email}</p>}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Obra</Label>
              <CompanySelect
                companies={companiesList}
                value={formData.company}
                companyId={formData.company_id}
                onChange={(cId, cName) => {
                  setFormData((prev) => ({ ...prev, company_id: cId, company: cName }))
                }}
                onCompanyCreated={(newComp) => {
                  setCompaniesList((prev) =>
                    [...prev, newComp].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
                  )
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>Cargo</Label>
              <Input
                value={formData.role}
                onChange={(e) => handleChange('role', e.target.value)}
                placeholder="Cargo ou função"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Equipe</Label>
            <Input value={formData.team} onChange={(e) => handleChange('team', e.target.value)} />
          </div>

          {/* Programas Múltiplos com Educador Próprio */}
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-base font-semibold">
                Programas Metanoia do Cliente{' '}
                <span className="text-xs font-normal text-muted-foreground">
                  (obrigatório apenas se não vinculado a uma Obra)
                </span>
              </Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                O cliente pode participar de vários programas ao mesmo tempo na mesma jornada única,
                ou ser apenas colaborador vinculado à Obra. Defina o educador próprio por programa
                quando aplicável.
              </p>
            </div>

            <div className="space-y-2 border rounded-lg p-3 divide-y">
              {allowedPrograms.map((prog) => {
                const isChecked = selectedPrograms.some((item) => item.program_id === prog.id)
                const currentConfig = selectedPrograms.find((item) => item.program_id === prog.id)
                return (
                  <div key={prog.id} className="pt-2 first:pt-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id={`form-prog-${prog.id}`}
                          checked={isChecked}
                          onCheckedChange={() => toggleProgram(prog.id)}
                        />
                        <Label
                          htmlFor={`form-prog-${prog.id}`}
                          className="cursor-pointer font-medium"
                        >
                          <ProgramName name={prog.name} />
                        </Label>
                      </div>
                      {isChecked && <ProgramBadge name={prog.name} size="sm" />}
                    </div>

                    {isChecked && (
                      <div className="pl-6 flex items-center gap-2">
                        <Label className="text-xs text-muted-foreground whitespace-nowrap">
                          Educador do programa:
                        </Label>
                        <Select
                          value={
                            currentConfig?.educador_id || formData.educador_id || user?.id || ''
                          }
                          onValueChange={(val) => updateProgramEducator(prog.id, val)}
                        >
                          <SelectTrigger className="h-8 text-xs max-w-xs">
                            <SelectValue placeholder="Selecione o educador" />
                          </SelectTrigger>
                          <SelectContent>
                            {educatorsList.map((edu) => (
                              <SelectItem key={edu.id} value={edu.id}>
                                {edu.name || edu.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Seção Para Aprofundar individualizada */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Para Aprofundar</CardTitle>
          <p className="text-xs text-muted-foreground">
            Escolha os conteúdos recomendados especialmente para este cliente. O participante verá
            apenas estas indicações no aplicativo.
          </p>
        </CardHeader>
        <CardContent>
          <ParticipantDeepenSelector
            selectedContentIds={selectedDeepenContentIds}
            onChange={setSelectedDeepenContentIds}
            disabled={loading}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Jornada</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={formData.status} onValueChange={(v) => handleChange('status', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ativo">Ativo</SelectItem>
                <SelectItem value="concluido">Concluído</SelectItem>
                <SelectItem value="pausado">Pausado</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Periodicidade (dias)</Label>
              <Input
                type="number"
                value={formData.periodicity_days}
                onChange={(e) => handleChange('periodicity_days', Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Próxima Data</Label>
              <Input
                type="date"
                value={formData.next_date}
                onChange={(e) => handleChange('next_date', e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Objetivos</Label>
            <Textarea
              rows={3}
              value={formData.goals}
              onChange={(e) => handleChange('goals', e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          Cancelar
        </Button>

        <Button onClick={handleSave} disabled={loading}>
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salvar
        </Button>
      </div>
    </div>
  )
}
