import type { ButtonHTMLAttributes } from 'react';

const styles = {
  primary: 'bg-brand text-white hover:bg-brand-dark border-transparent',
  secondary: 'bg-white text-ink border-line-strong hover:bg-cream',
  dashed: 'bg-transparent text-ink border-dashed border-[#9c9ab8] hover:bg-white',
} as const;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof styles };

export function Button({ variant = 'primary', className = '', ...rest }: Props) {
  return (
    <button
      {...rest}
      className={`inline-flex h-12 w-full items-center justify-center gap-3 rounded-[10px] border px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`}
    />
  );
}
