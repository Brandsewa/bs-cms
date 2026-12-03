import React, { createContext, useContext, useState } from 'react';
import type { Breakpoint } from '../../responsive.js';

interface ResponsiveBreakpointContextValue {
  breakpoint: Breakpoint;
  setBreakpoint: (bp: Breakpoint) => void;
}

const ResponsiveBreakpointContext = createContext<ResponsiveBreakpointContextValue | null>(null);

export interface ResponsiveBreakpointProviderProps {
  breakpoint: Breakpoint;
  onBreakpointChange: (bp: Breakpoint) => void;
  children: React.ReactNode;
}

export function ResponsiveBreakpointProvider({
  breakpoint,
  onBreakpointChange,
  children,
}: ResponsiveBreakpointProviderProps) {
  return (
    <ResponsiveBreakpointContext.Provider
      value={{ breakpoint, setBreakpoint: onBreakpointChange }}
    >
      {children}
    </ResponsiveBreakpointContext.Provider>
  );
}

/**
 * Returns `[breakpoint, setBreakpoint]`. Syncs with `ResponsiveBreakpointProvider`
 * when inside the admin page designer, or falls back to local component state.
 */
export function useResponsiveBreakpoint(): [Breakpoint, (bp: Breakpoint) => void] {
  const ctx = useContext(ResponsiveBreakpointContext);
  const [localBp, setLocalBp] = useState<Breakpoint>('desktop');
  if (ctx) {
    return [ctx.breakpoint, ctx.setBreakpoint];
  }
  return [localBp, setLocalBp];
}

export interface ResponsiveBreakpointBarProps {
  breakpoint: Breakpoint;
  onChange: (bp: Breakpoint) => void;
  hasTabletOverrides?: boolean;
  hasMobileOverrides?: boolean;
  onResetBreakpoint?: () => void;
  readOnly?: boolean;
}

const BREAKPOINTS: { id: Breakpoint; label: string; title: string }[] = [
  { id: 'desktop', label: 'Desktop', title: 'Desktop (base styles)' },
  { id: 'tablet', label: 'Tablet', title: 'Tablet (≤ 1024px)' },
  { id: 'mobile', label: 'Mobile', title: 'Mobile (≤ 767px)' },
];

export function ResponsiveBreakpointBar({
  breakpoint,
  onChange,
  hasTabletOverrides = false,
  hasMobileOverrides = false,
  onResetBreakpoint,
  readOnly = false,
}: ResponsiveBreakpointBarProps) {
  const hasCurrentOverrides =
    (breakpoint === 'tablet' && hasTabletOverrides) ||
    (breakpoint === 'mobile' && hasMobileOverrides);

  return (
    <div className="brx-bp-bar" data-testid="brx-responsive-bar">
      <div className="brx-bp-pills" role="group" aria-label="Screen size breakpoint">
        {BREAKPOINTS.map((bp) => {
          const active = breakpoint === bp.id;
          const hasDot =
            (bp.id === 'tablet' && hasTabletOverrides) ||
            (bp.id === 'mobile' && hasMobileOverrides);
          return (
            <button
              key={bp.id}
              type="button"
              title={bp.title}
              aria-pressed={active}
              data-testid={`brx-bp-${bp.id}`}
              className={`brx-bp-btn ${active ? 'active' : ''}`}
              onClick={() => onChange(bp.id)}
            >
              <span>{bp.label}</span>
              {hasDot && <span className="brx-bp-dot" aria-label="Has overrides" />}
            </button>
          );
        })}
      </div>
      {hasCurrentOverrides && onResetBreakpoint && !readOnly && (
        <button
          type="button"
          className="brx-bp-reset"
          title={`Reset ${breakpoint} overrides`}
          data-testid="brx-bp-reset"
          onClick={onResetBreakpoint}
        >
          Reset
        </button>
      )}
    </div>
  );
}
