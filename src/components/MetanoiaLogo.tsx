import React from 'react'

export function MetanoiaLogo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-col justify-center leading-none ${className}`}>
      <span className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#004538] lowercase leading-none">
        metanoia
      </span>
      <span className="text-[9px] font-bold tracking-[0.22em] text-[#004538]/75 uppercase mt-1">
        Jornadas de Desenvolvimento
      </span>
    </div>
  )
}
