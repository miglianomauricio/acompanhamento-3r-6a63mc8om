import React from 'react'
import { Info, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import * as PopoverPrimitive from '@radix-ui/react-popover'

export interface DeepeningQuestionsPopoverProps {
  fieldKey:
    | 'revelacao'
    | 'significado'
    | 'experimentacao'
    | 'incorporacao'
    | 'realizacoes'
    | 'resultados'
    | 'regiao_de_lucro'
}

export const DEEPENING_QUESTIONS_DATA: Record<
  DeepeningQuestionsPopoverProps['fieldKey'],
  {
    fieldName: string
    guidingQuestion: string
    highlightedQuestion?: string
    questions: string[]
  }
> = {
  revelacao: {
    fieldName: 'REVELAÇÃO',
    guidingQuestion: 'O que ele passou a enxergar?',
    questions: [
      'O que te surpreendeu nisso?',
      'Você já percebia isso antes?',
      'O que você está vendo agora que não via há alguns meses?',
      'Isso acontece somente nessa situação ou você reconhece um padrão?',
      'O que isso revela sobre a sua forma de liderar?',
    ],
  },
  significado: {
    fieldName: 'SIGNIFICADO',
    guidingQuestion: 'E o que isso muda para ele?',
    questions: [
      'Por que isso importa para você?',
      'O que muda quando você olha dessa maneira?',
      'Que entendimento anterior isso coloca em dúvida?',
      'O que isso diz sobre seu papel como líder?',
      'Se você realmente acreditar nisso, o que precisará mudar?',
    ],
  },
  experimentacao: {
    fieldName: 'EXPERIMENTAÇÃO',
    guidingQuestion: 'O que ele vai colocar à prova?',
    questions: [
      'O que você poderia fazer diferente?',
      'Como poderia testar isso na prática?',
      'Com quem? Em qual situação?',
      'O que você fará antes do nosso próximo encontro?',
      'Como saberemos se essa experiência funcionou?',
    ],
  },
  incorporacao: {
    fieldName: 'INCORPORAÇÃO',
    guidingQuestion: 'O que começa a virar prática?',
    questions: [
      'Você já fez isso outras vezes?',
      'O que aconteceu depois da primeira tentativa?',
      'Você precisou se lembrar de fazer ou já começou a acontecer naturalmente?',
      'Em quais outras situações você utilizou isso?',
      'O que mostra que isso está se tornando parte da sua prática?',
    ],
  },
  realizacoes: {
    fieldName: 'REALIZAÇÕES',
    guidingQuestion: 'O que efetivamente aconteceu?',
    questions: [
      'O que você efetivamente fez desde nossa última conversa?',
      'O que saiu do papel?',
      'O que você concluiu, implantou, mudou ou entregou?',
      'Que conversa finalmente aconteceu?',
      'Qual realização você consegue apontar como fato, e não apenas como intenção?',
    ],
  },
  resultados: {
    fieldName: 'RESULTADOS',
    guidingQuestion: 'E o que mudou por causa disso?',
    highlightedQuestion: 'Como você sabe que funcionou?',
    questions: [
      'O que mudou depois disso?',
      'Qual evidência temos?',
      'Tem algum número?',
      'Melhorou tempo, faturamento, margem, NPS, IGCR, turnover, absenteísmo ou produtividade?',
      'O cliente percebeu alguma diferença?',
      'A equipe percebeu?',
      'O que podemos comparar entre antes e depois?',
    ],
  },
  regiao_de_lucro: {
    fieldName: 'REGIÃO DE LUCRO',
    guidingQuestion: 'Onde mais podemos gerar valor?',
    questions: [
      'Quem apareceu nesta conversa que também precisa se desenvolver?',
      'Há alguma equipe ou área enfrentando um desafio semelhante?',
      'Que necessidade apareceu que a Metanoia poderia ajudar a desenvolver?',
      'Há espaço para continuidade depois deste programa?',
      'Outro programa faria sentido?',
      'O participante mencionou alguém que poderia ser indicado ou convidado para uma jornada?',
    ],
  },
}

export function DeepeningQuestionsPopover({ fieldKey }: DeepeningQuestionsPopoverProps) {
  const [open, setOpen] = React.useState(false)
  const data = DEEPENING_QUESTIONS_DATA[fieldKey]

  if (!data) return null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Perguntas para aprofundar: ${data.fieldName}`}
          title="Perguntas para aprofundar a conversa"
          className="inline-flex items-center justify-center text-muted-foreground/70 hover:text-[#004538] focus:text-[#004538] transition-colors rounded-full p-0.5 -my-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004538]/40"
        >
          <Info className="w-4 h-4 text-emerald-800/70 hover:text-[#004538] transition-colors" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={6}
        className="w-[calc(100vw-2rem)] sm:w-96 max-w-md p-0 shadow-lg border border-stone-200 bg-white rounded-xl overflow-hidden z-50 text-stone-800"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 px-4 py-3 bg-gradient-to-r from-stone-50 via-emerald-50/30 to-stone-50 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#004538]/10 text-[#004538]">
              <Info className="w-3.5 h-3.5" />
            </span>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#004538]">
                {data.fieldName}
              </h4>
              <p className="text-sm font-semibold text-stone-900 leading-tight">
                Perguntas para aprofundar a conversa
              </p>
            </div>
          </div>
          <PopoverPrimitive.Close
            className="rounded-md p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#004538]/30"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </PopoverPrimitive.Close>
        </div>

        {/* Content list */}
        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
          {/* Highlighted Question (Special attention for Resultados) */}
          {data.highlightedQuestion && (
            <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/90 shadow-2xs">
              <div className="flex items-start gap-2">
                <span className="inline-block mt-0.5 text-xs font-bold text-[#D76B00] shrink-0">
                  ★ Provocação Central:
                </span>
              </div>
              <p className="text-sm font-semibold text-amber-950 mt-1 pl-0.5 leading-snug">
                "{data.highlightedQuestion}"
              </p>
              <p className="text-[11px] text-amber-800/80 mt-1 pl-0.5">
                Ajuda a diferenciar ação realizada de resultado efetivamente produzido.
              </p>
            </div>
          )}

          {/* List of deepening questions */}
          <ul className="space-y-2 text-xs sm:text-sm text-stone-700">
            {data.questions.map((q, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="text-[#004538] font-bold mt-0.5 select-none shrink-0">•</span>
                <span className="flex-1">{q}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Subtle footer reminder */}
        <div className="px-4 py-2 bg-stone-50 border-t border-stone-100 text-[11px] text-muted-foreground flex items-center justify-between">
          <span>Provocações opcionais para condução</span>
          <span className="text-[10px] text-stone-400">olhar → provocar → fechar</span>
        </div>
      </PopoverContent>
    </Popover>
  )
}
