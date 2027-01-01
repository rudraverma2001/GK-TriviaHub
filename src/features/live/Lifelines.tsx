import { LIFELINES, type LiveState } from './types';

/** Contestant's lifeline chips. They only ask; the quiz master does the rest. Only lifelines switched on for the room appear. */
export function Lifelines({ s, onAsk }: { s: LiveState; onAsk: (kind: string) => void }) {
  const list = LIFELINES.filter((l) => s.lifelines.includes(l.key));
  if (list.length === 0) return null;
  const canAsk = s.phase === 'options' && !s.lifeline_active;
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      {list.map((l) => {
        const used = s.lifelines_used.includes(l.key);
        const asked = s.lifeline_request === l.key;
        const live = s.lifeline_active === l.key;
        const off = used || (!canAsk && !asked && !live);
        return (
          <button key={l.key} type="button" disabled={used || live || (!canAsk && !asked)} aria-pressed={asked || live}
                  onClick={() => onAsk(asked ? '' : l.key)}
                  className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold transition-colors ${
                    used ? 'border-[#2a4257]/60 text-[#7f95a8]/60 line-through'
                    : asked || live ? 'border-[#f4a98a] bg-[#f4a98a] text-[#0f1923]'
                    : off ? 'border-[#2a4257] text-[#7f95a8]' : 'border-[#2a4257] bg-[#243b50] text-white hover:border-[#f4a98a]/70'}`}>
            {l.label}{asked && ' · asked'}{live && ' · in use'}
          </button>
        );
      })}
    </div>
  );
}
