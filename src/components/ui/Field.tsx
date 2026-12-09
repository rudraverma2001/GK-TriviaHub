import type { InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string };

export function Field({ label, id, ...rest }: Props) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <input
        id={id}
        {...rest}
        className="h-11 rounded-[10px] border border-line-strong bg-white px-3.5 text-[15px] text-ink placeholder:text-[#6b6985]"
      />
    </label>
  );
}
