import { useEffect, useRef, useState } from "react";
import { Check, Code2, Copy, FileCode2, Loader2, RotateCw } from "lucide-react";
import { api } from "../api";
import { demoFiles } from "../demo";
import type { Citation, CodeFile, Repository } from "../types";
import { ICON_BTN_SM, SECONDARY_BTN, SECTION_LABEL } from "../uiClasses";

function highlight(line: string) {
  return line
    .split(
      /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#.*$|\b(?:from|import|def|async|class|return|if|is|None|not|True|False|await|raise|else|and|or|for|in)\b|\b\d+\b)/g,
    )
    .map((token, i) => {
      let cls = "";
      if (/^['"]/.test(token)) {
        cls = "text-[#6f9477] dark:text-[#a6c79f]";
      } else if (token.startsWith("#")) {
        cls = "text-[#9ca3b0] dark:text-[#7f8a9c] italic";
      } else if (
        /^(from|import|def|async|class|return|if|is|None|not|True|False|await|raise|else|and|or|for|in)$/.test(
          token,
        )
      ) {
        cls = "text-[#8e6db0] dark:text-[#c8a3e8]";
      } else if (/^\d+$/.test(token)) {
        cls = "text-[#ba9860]";
      }
      return (
        <span key={i} className={cls}>
          {token}
        </span>
      );
    });
}

export default function CodeViewer({
  repo,
  citation,
  onOpen,
  compactCode = false,
}: {
  repo?: Repository;
  citation: Citation | null;
  onOpen: (c: Citation) => void;
  compactCode?: boolean;
}) {
  const [file, setFile] = useState<CodeFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState(false);
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current = true;
    setFile(null);
    setError("");
    if (!repo || !citation) return;
    setLoading(true);
    api
      .code(repo.id, citation.file_path, citation.start_line, citation.end_line)
      .then((f) => {
        if (current) setFile(f);
      })
      .catch((e) => {
        if (current) setError(e.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [
    repo?.id,
    citation?.file_path,
    citation?.start_line,
    citation?.end_line,
    retry,
  ]);

  useEffect(() => {
    if (file)
      lineRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [file]);

  const copy = async () => {
    if (!file) return;
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(
        "Copy is unavailable in this browser. You can select the code to copy it.",
      );
    }
  };

  if (!citation)
    return (
      <div className="pt-[35px] px-[21px] pb-0 wide:pt-[43px] max-1270:px-[17px] max-1149:py-[35px] max-1149:px-[23px] short-desktop:pt-[25px] text-center">
        <div className="relative h-[118px] short-desktop:h-[106px] w-[155px] mt-0 mx-auto mb-[15px] short-desktop:scale-90 short-desktop:mb-[12px]">
          <div className="absolute inset-[4px_14px_0_11px] border border-dashed border-[#e2e5ec] dark:border-[#3e424e] rounded-full -rotate-[20deg]" />
          <div className="absolute w-[54px] h-[65px] border border-[#dcdfea] dark:border-[#514560] rounded-[9px] flex items-start justify-center flex-col gap-[5px] p-[10px] bg-[#f4f1fb] dark:bg-[#3b324e] text-[#a095bb] shadow-[0_4px_9px_#3f3d5e06] top-[16px] left-[26px] -rotate-[15deg]">
            <GitLine />
          </div>
          <div className="absolute rounded-[9px] border flex items-start justify-center flex-col gap-[5px] p-[10px] shadow-[0_4px_9px_#3f3d5e06] bg-[#f2f5fc] border-[#dcdfea] text-[#8a9ebf] dark:bg-[#303b52] dark:border-[#455270] dark:text-[#9cafd0] w-[63px] h-[75px] top-[30px] left-[69px] rotate-[12deg]">
            <Code2 className="h-[21px] mb-[4px]" size={27} />
            <span className="h-[3px] w-[32px] rounded-[2px] bg-[#d6deed] dark:bg-[#53617c]" />
            <span className="h-[3px] w-[22px] rounded-[2px] bg-[#d6deed] dark:bg-[#53617c]" />
          </div>
          <span className="bg-[#e9f2e5] dark:bg-[#3c4b35] border-2 border-panel rounded-full absolute top-[80px] left-[47px] w-[24px] h-[24px] grid place-items-center text-[#89a279] dark:text-[#b0c2a2]">
            <Check size={14} />
          </span>
        </div>
        <h3 className="font-display text-[15px] wide:text-[17px] max-1270:text-[14px] max-1149:text-[16px] laptop:text-[16px] font-semibold tracking-[-0.4px] m-0 mb-[11px]">
          Go straight to the source.
        </h3>
        <p className="text-[10px] wide:text-[11px] max-1149:text-[11px] laptop:text-[11px] leading-[1.9] text-muted m-0">
          Click any citation in an answer to see
          <br />
          the exact code behind it.
        </p>
        <div className="mt-[36px] wide:mt-[43px] short-desktop:mt-[26px] text-left border-t border-border pt-[22px] short-desktop:pt-[20px]">
          <div className={`${SECTION_LABEL} text-[8px] tracking-[1px] mb-[13px]`}>
            {repo?.demo ? "EXPLORE THE SAMPLE" : "YOUR CODE, IN CONTEXT"}
          </div>
          {repo?.demo ? (
            Object.keys(demoFiles).map((path, i) => (
              <button
                key={path}
                className="border-0 bg-transparent w-full py-[11px] px-[6px] wide:py-[13px] max-1149:py-[13px] short-desktop:py-[9px] flex items-center gap-[8px] text-muted font-mono text-[9px] wide:text-[10px] max-1149:text-[10px] laptop:text-[10px] rounded-[6px] hover:bg-soft hover:text-text"
                onClick={() =>
                  onOpen({
                    file_path: path,
                    start_line: i === 0 ? 10 : 1,
                    end_line:
                      i === 0
                        ? 34
                        : Math.min(16, demoFiles[path].split("\n").length),
                    valid: true,
                  })
                }
              >
                <FileCode2 className="text-[#a7aebb] w-[13px]" size={15} />
                <span>{path}</span>
                <span className="ml-auto text-[13px] text-[#bcc1cd]">↗</span>
              </button>
            ))
          ) : (
            <p className="text-[10px] text-muted leading-[1.9]">
              {repo
                ? "Ask your first question to explore relevant source files."
                : "Connect a repository to start exploring."}
            </p>
          )}
        </div>
        <div className="mt-[34px] short-desktop:mt-[20px] bg-soft rounded-[7px] flex items-center justify-center gap-[6px] text-[8px] text-subtle py-[12px] px-[5px]">
          <span className="text-[#98a59b]">
            <ShieldIcon />
          </span>
          <span>Every answer. Backed by code.</span>
        </div>
      </div>
    );

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-[7px] pt-[16px] px-[16px] pb-[8px] text-[10px]">
        <FileCode2 className="text-[#9aa6bc]" size={15} />
        <span
          className="truncate font-mono text-[9px] laptop:text-[10px]"
          title={citation.file_path}
        >
          {citation.file_path}
        </span>
        <button
          className={`${ICON_BTN_SM} ml-auto`}
          aria-label="Copy code"
          title="Copy code"
          onClick={copy}
          disabled={!file}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>
      <div className="flex items-center gap-[5px] text-muted text-[8px] px-[19px] pb-[15px]">
        <span className="w-[5px] h-[5px] rounded-full bg-[#b5a173]" />
        Python
        <span className="ml-auto font-mono text-[7px]">
          Lines {citation.start_line}–{citation.end_line}
        </span>
      </div>
      {loading ? (
        <div className="flex-1 flex items-center justify-center flex-col gap-[7px] text-[11px] text-muted p-[25px] leading-[1.8] text-center">
          <Loader2 className="animate-spin" size={23} />
          <p>Opening source…</p>
        </div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center flex-col gap-[7px] text-[11px] text-[#b06b66] p-[25px] leading-[1.8] text-center">
          <p>{error}</p>
          <button
            className={SECONDARY_BTN}
            onClick={() => setRetry((r) => r + 1)}
          >
            <RotateCw size={14} />
            Retry
          </button>
        </div>
      ) : file ? (
        <div
          className="overflow-auto flex-1 bg-code-bg border-t border-b border-border py-[16px]"
          tabIndex={0}
          aria-label={`${file.file_path} source code`}
        >
          <div className="min-w-max">
            {file.content.split("\n").map((line, i) => {
              const n = file.start_line + i;
              const selected =
                n >= citation.start_line && n <= citation.end_line;
              return (
                <div
                  className={`flex font-mono min-h-[23px] border-l-2 ${
                    compactCode
                      ? "py-[1px] text-[11.5px] leading-[1.35]"
                      : "text-[9px] laptop:text-[10px] leading-[23px] laptop:leading-[24px]"
                  } ${
                    selected
                      ? "bg-code-highlight border-l-[#9bb0d8]"
                      : "border-l-transparent"
                  }`}
                  ref={n === citation.start_line ? lineRef : undefined}
                  key={n}
                >
                  <span
                    className={`shrink-0 text-right pr-[14px] select-none ${
                      compactCode
                        ? "min-w-[36px] text-[10.5px]"
                        : "w-[40px] text-[8px]"
                    } ${selected ? "text-[#8097bf]" : "text-[#b0b5c0]"}`}
                    aria-hidden="true"
                  >
                    {n}
                  </span>
                  <code className="pr-[20px] whitespace-pre">
                    {highlight(line) || " "}
                  </code>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="flex items-center justify-center gap-[6px] py-[15px] px-[8px] text-[8px] text-muted">
        <span className="bg-code-highlight border border-[#ced9ed] w-[9px] h-[9px] rounded-[2px]" />
        {citation.valid
          ? "Cited lines highlighted"
          : "Citation not found in retrieved code"}
      </div>
    </div>
  );
}

function GitLine() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
      <path
        d="M7 5v16M19 5v5a6 6 0 0 1-6 6H7"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle
        cx="7"
        cy="5"
        r="3"
        fill="var(--panel)"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle
        cx="19"
        cy="5"
        r="3"
        fill="var(--panel)"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle
        cx="7"
        cy="21"
        r="3"
        fill="var(--panel)"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="15" viewBox="0 0 14 15" fill="none">
      <path
        d="m7 1 5 2v4c0 3-5 6-5 6S2 10 2 7V3l5-2Z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="m4.5 6.5 1.7 1.7 3.3-3.4"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
}
