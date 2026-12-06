import React from 'react';
import { motion } from 'framer-motion';

export function GrimoireCard({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClick}
      className={`rounded-xl border border-[#322c23] bg-[#1c1a17] shadow-lg shadow-black/30 ${
        onClick ? 'cursor-pointer transition-colors hover:border-[#c89d4a]/60' : ''
      } ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function GoldButton({
  children,
  onClick,
  disabled,
  type = 'button',
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#c89d4a] bg-[#c89d4a]/15 px-4 py-2 text-sm font-medium text-[#f4d799] transition-all hover:bg-[#c89d4a]/25 disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  disabled,
  type = 'button',
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#3a3329] bg-[#24211d] px-3.5 py-2 text-sm font-medium text-[#e3dacb] transition-colors hover:border-[#685a45] hover:bg-[#2c2822] disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
    >
      {children}
    </button>
  );
}

export function GrimoireBadge({
  children,
  tone = 'gold',
}: {
  children: React.ReactNode;
  tone?: 'gold' | 'stone' | 'emerald' | 'crimson' | 'amber';
}) {
  const styles: Record<string, string> = {
    gold: 'border-[#c89d4a]/45 bg-[#c89d4a]/10 text-[#ebd094]',
    stone: 'border-[#3d362c] bg-[#25221d] text-[#c7beae]',
    emerald: 'border-emerald-700/50 bg-emerald-950/50 text-emerald-300',
    crimson: 'border-rose-800/50 bg-rose-950/50 text-rose-300',
    amber: 'border-amber-700/50 bg-amber-950/50 text-amber-300',
  };
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}>
      {children}
    </span>
  );
}

export function SectionHeading({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#2c2720] pb-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-wide text-[#f2e8d5]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#a69b89]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const inputClass =
  'w-full rounded-lg border border-[#383127] bg-[#141210] px-3 py-2 text-sm text-[#f2ece1] placeholder-[#766c5c] focus:border-[#c89d4a] focus:outline-none';
export const labelClass = 'mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#b6a992]';
