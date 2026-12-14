import { ExternalLink, TriangleAlert } from "lucide-react";
import type { Answer, Citation } from "../types";

export function RichText({
  text,
  onCitation,
  answer,
}: {
  text: string;
  onCitation: (c: Citation) => void;
  answer: Answer;
}) {
  return (
    <div className="text-[12px] max-1149:text-[13px] max-800:text-[12px] laptop:text-[13px] leading-[1.95] text-text [&_p]:m-0 [&_p]:mb-[16px] [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere] [&_strong]:font-semibold [&_code]:font-mono [&_code]:text-[10px] max-1149:[&_code]:text-[11px] [&_code]:bg-soft [&_code]:py-[2px] [&_code]:px-[4px] [&_code]:border [&_code]:border-border [&_code]:rounded-[4px] [&_code]:whitespace-normal">
      {text.split("\n\n").map((paragraph, p) => (
        <p key={p}>
          {paragraph
            .split(/(\[[^\]]+:\d+(?:-\d+)?\]|`[^`]+`|\*\*[^*]+\*\*)/g)
            .map((part, i) => {
              // Match range [path:10-20] or single line [path:12]
              const match = part.match(/^\[([^\]]+):(\d+)(?:-(\d+))?\]$/);
              if (match) {
                const filePath = match[1];
                const start = +match[2];
                const end = match[3] !== undefined ? +match[3] : start;
                const isSingleLine = match[3] === undefined;

                // Match against existing citations in answer
                const citation = answer.citations.find(
                  (c) =>
                    c.file_path === filePath &&
                    (isSingleLine
                      ? (c.start_line === start && c.end_line === start) ||
                        (c.start_line <= start && c.end_line >= start)
                      : c.start_line === start && c.end_line === end),
                );

                const isValid = Boolean(citation && citation.valid);
                const resolvedCitation: Citation = citation ?? {
                  file_path: filePath,
                  start_line: start,
                  end_line: end,
                  valid: false,
                };

                const displayText = isSingleLine
                  ? `${filePath}:${start}`
                  : `${filePath}:${start}-${end}`;

                return (
                  <button
                    key={i}
                    className={`inline-flex items-center gap-[4px] font-mono text-[8px] max-620:text-[7px] leading-[1.6] py-[2px] px-[5px] border rounded-[5px] align-middle m-[2px] max-w-full ${
                      isValid
                        ? "text-[#6a7b9a] border-[#dfe6f2] bg-[#f4f7fc] hover:bg-[#e4ecfb] hover:border-[#b4c7e6] dark:bg-[#2d3a51] dark:border-[#405375] dark:text-[#bdcdec]"
                        : "text-[#b04d50] border-[#ebc5c6] bg-[#fdf1f1] dark:text-[#eda2a3] dark:bg-[#4b2d32] dark:border-[#764149]"
                    }`}
                    title={
                      isValid
                        ? `View ${displayText}`
                        : "not found in retrieved code"
                    }
                    onClick={() => onCitation(resolvedCitation)}
                  >
                    {isValid ? (
                      <span className="font-sans text-[7px] grid place-items-center w-[12px] h-[12px] rounded-[3px] bg-[#dfe7f4] dark:bg-[#485a7a] dark:text-[#d3e1f8]">
                        {Math.max(1, answer.citations.indexOf(citation!) + 1)}
                      </span>
                    ) : (
                      <TriangleAlert size={12} />
                    )}
                    <span>{displayText}</span>
                    <ExternalLink size={10} />
                  </button>
                );
              }
              if (part.startsWith("`"))
                return <code key={i}>{part.slice(1, -1)}</code>;
              if (part.startsWith("**"))
                return <strong key={i}>{part.slice(2, -2)}</strong>;
              return <span key={i}>{part}</span>;
            })}
        </p>
      ))}
    </div>
  );
}

export default RichText;
