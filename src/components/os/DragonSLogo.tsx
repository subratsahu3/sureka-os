import React from "react";

export function DragonSLogo({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label="Sureka OS Dragon S Logo"
    >
      <defs>
        <linearGradient
          id="surekaDragonGrad"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <path
        d="M47 13L53 9L49 18C44 13 36 11 28 13C20 15 16 21 19 26C22 31 32 30 40 33C49 36 51 44 45 50C38 56 24 55 15 49L10 54L14 44C20 49 32 51 39 46C43 43 42 38 36 36C27 33 16 34 13 26C10 18 17 10 29 8C37 7 43 9 47 13Z"
        fill="url(#surekaDragonGrad)"
      />
      <path d="M17 36L11 33L16 40Z" fill="url(#surekaDragonGrad)" opacity="0.85" />
    </svg>
  );
}
