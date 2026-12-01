import React from 'react';

export default function ChartCard({ title, subtitle, rightSlot, children, className = '' }) {
  return (
    <div
      className={`rounded-xl bg-[#121318] border border-[#262936] shadow-lg overflow-hidden ${className}`}
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#262936] flex flex-wrap items-center justify-between gap-2 bg-[#161820]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-[#E10600]" />
            <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-xs text-zinc-400 mt-0.5 pl-3">{subtitle}</p>
          )}
        </div>
        {rightSlot && <div className="flex items-center gap-2 flex-wrap">{rightSlot}</div>}
      </div>
      <div className="p-3 sm:p-5">{children}</div>
    </div>
  );
}
