'use client';

import { useCallback, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useApp } from '@/components/app-provider';

const STORAGE_KEY = 'shb-hide-balances';

export function useHiddenBalances() {
  const [hidden, setHidden] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggle = useCallback(() => {
    setHidden((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Storage may be unavailable; the toggle still works for this page.
      }
      return next;
    });
  }, []);

  return { hidden, toggle };
}

export function BalanceToggleButton({
  hidden,
  onToggle,
  className = '',
  testId = 'balance-visibility-toggle',
}: {
  hidden: boolean;
  onToggle: () => void;
  className?: string;
  testId?: string;
}) {
  const { dict } = useApp();
  const label = hidden ? dict.dash.c.showBalance : dict.dash.c.hideBalance;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={hidden}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${className}`}
    >
      {hidden ? (
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}

export const MASKED_BALANCE = '••••••';
