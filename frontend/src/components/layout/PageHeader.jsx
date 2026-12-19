import React from 'react';
import { Eyebrow } from '../ui/Primitives';

export function PageHeader({ eyebrow, title, subtitle, italic = false, actions, breadcrumb }) {
  return (
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {breadcrumb && (
          <div className="text-[10.5px] font-mono text-nexora-muted mb-1 flex items-center gap-1.5">
            <span>NEXORA AI</span>
            <span>/</span>
            <span className="text-nexora-secondary">{breadcrumb}</span>
          </div>
        )}
        {eyebrow && <Eyebrow className="mb-1.5">{eyebrow}</Eyebrow>}
        <h1
          className={`font-display text-2xl md:text-[28px] font-bold tracking-tight text-nexora-text leading-tight ${
            italic ? 'italic uppercase' : ''
          }`}
        >
          {title}
        </h1>
        {subtitle && <p className="text-xs md:text-[13px] text-nexora-secondary mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}
