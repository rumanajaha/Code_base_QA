import { useState } from "react";
import { ChevronDown, ExternalLink, GitBranch } from "lucide-react";
import type { Citation, Retrieved } from "../types";

interface SourcesUsedListProps {
  retrieved: Retrieved[];
  onCitation: (c: Citation) => void;
}

export default function SourcesUsedList({
  retrieved,
  onCitation,
}: SourcesUsedListProps) {
  const [showSources, setShowSources] = useState(false);

  if (!retrieved || retrieved.length === 0) return null;

  return (
    <div className="mt-[12px] mb-[6px] border-t border-dashed border-border pt-[8px]">
      <button
        type="button"
        className="flex items-center gap-[6px] bg-transparent border-0 py-[3px] text-[11px] font-medium text-muted cursor-pointer transition-colors duration-150 hover:text-text"
        onClick={() => setShowSources(!showSources)}
        aria-expanded={showSources}
      >
        <GitBranch size={13} />
        <span>Sources used ({retrieved.length})</span>
        <ChevronDown
          className={`transition-transform duration-200 ${
            showSources ? "rotate-180" : ""
          }`}
          size={13}
        />
      </button>
      {showSources && (
        <div className="flex flex-wrap gap-[6px] mt-[8px] animate-[appear_0.15s_ease]">
          {retrieved.map((r, idx) => {
            const isSingle = r.chunk.start_line === r.chunk.end_line;
            const locStr = isSingle
              ? `${r.chunk.file_path}:${r.chunk.start_line}`
              : `${r.chunk.file_path}:${r.chunk.start_line}-${r.chunk.end_line}`;
            return (
              <button
                key={`${r.chunk.id || idx}-${idx}`}
                type="button"
                className="inline-flex items-center gap-[5px] bg-panel border border-border rounded-[6px] py-[3px] px-[8px] text-[10px] font-mono text-text cursor-pointer transition-all duration-150 hover:bg-hover hover:border-accent hover:text-accent"
                onClick={() =>
                  onCitation({
                    file_path: r.chunk.file_path,
                    start_line: r.chunk.start_line,
                    end_line: r.chunk.end_line,
                    valid: true,
                  })
                }
                title={`Inspect ${locStr} (${r.chunk.name || r.chunk.qualified_name || r.source})`}
              >
                <span
                  className={`text-[9px] font-semibold uppercase py-[1px] px-[5px] rounded-[4px] tracking-[0.3px] font-sans ${
                    r.source === "semantic"
                      ? "bg-blue-500/12 text-[#3b82f6] dark:bg-blue-400/15 dark:text-[#60a5fa]"
                      : "bg-purple-500/12 text-[#a855f7] dark:bg-purple-400/15 dark:text-[#c084fc]"
                  }`}
                >
                  {r.source}
                </span>
                <span className="max-w-[200px] truncate">{locStr}</span>
                <ExternalLink size={10} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
