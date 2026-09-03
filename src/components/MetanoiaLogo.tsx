import React from 'react'

export function MetanoiaLogo({ className = 'h-8' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Metanoia flower/transformation symbol */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-auto text-[#004538] shrink-0"
        aria-hidden="true"
      >
        <circle cx="18" cy="18" r="16.5" stroke="currentColor" strokeWidth="2.2" />
        {/* Stylized organic petal / sprout */}
        <path
          d="M18 7.5C18 7.5 13 13 13 18C13 20.76 15.24 23 18 23C20.76 23 23 20.76 23 18C23 13 18 7.5 18 7.5Z"
          fill="currentColor"
        />
        <path d="M18 23V28.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="18" cy="18" r="2.2" fill="#D76B00" />
      </svg>
      <div className="flex flex-col leading-none">
        <span className="font-serif text-2xl font-bold tracking-tight text-[#004538] lowercase">
          metanoia
        </span>
        <span className="text-[8px] font-bold tracking-[0.2em] text-[#004538]/70 uppercase mt-0.5">
          Jornadas de Desenvolvimento
        </span>
      </div>
    </div>
  )
}
