import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, RotateCw, X } from "lucide-react";
import { apiBase, isDemo } from "../api";
import type { BackendStatus } from "../hooks/useBackendStatus";
import {
  STATUS_CHIP_FAIL,
  STATUS_CHIP_OK,
  statusLightClass,
} from "../uiClasses";

interface StatusPopoverProps {
  status: BackendStatus;
}

export default function StatusPopover({ status }: StatusPopoverProps) {
  const [showPopover, setShowPopover] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const footerBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showPopover) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPopover(false);
        footerBtnRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        footerBtnRef.current &&
        !footerBtnRef.current.contains(e.target as Node)
      ) {
        setShowPopover(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showPopover]);

  return (
    <div className="relative w-full">
      {showPopover && (
        <div
          ref={popoverRef}
          className="absolute bottom-[calc(100%+8px)] left-0 w-[260px] bg-panel border border-border rounded-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.15)] p-[12px] z-[100] text-[11px] text-text flex flex-col gap-[9px] text-left"
          role="dialog"
          aria-modal="false"
          aria-label="Backend connection status"
        >
          <div className="flex items-center justify-between border-b border-border pb-[6px]">
            <span className="font-semibold text-[11px] flex items-center gap-[6px]">
              <span className={statusLightClass(status.state)} />
              Backend status
            </span>
            <button
              type="button"
              className="w-[18px] h-[18px] p-[2px] border-0 bg-transparent text-muted inline-flex items-center justify-center rounded-[8px] shrink-0 hover:enabled:bg-hover hover:enabled:text-text"
              onClick={() => setShowPopover(false)}
              aria-label="Close status popover"
            >
              <X size={12} />
            </button>
          </div>

          <div className="flex justify-between items-start gap-[8px] text-[10px]">
            <span className="text-muted shrink-0">API URL:</span>
            <span
              className="font-mono text-[10px] break-all text-right"
              title={apiBase || ""}
            >
              {apiBase || (isDemo ? "Demo (no backend)" : "(empty)")}
            </span>
          </div>

          <div className="flex justify-between items-start gap-[8px] text-[10px]">
            <span className="text-muted shrink-0">State:</span>
            <span className="font-mono text-[10px] break-all text-right">
              {status.state}
            </span>
          </div>

          <div className="flex justify-between items-start gap-[8px] text-[10px]">
            <span className="text-muted shrink-0">Latency:</span>
            <span className="font-mono text-[10px] break-all text-right">
              {status.latencyMs != null ? `${status.latencyMs} ms` : "—"}
            </span>
          </div>

          <div className="flex justify-between items-start gap-[8px] text-[10px]">
            <span className="text-muted shrink-0">Last check:</span>
            <span className="font-mono text-[10px] break-all text-right">
              {status.lastChecked
                ? status.lastChecked.toLocaleTimeString()
                : "Never"}
            </span>
          </div>

          {status.details && (
            <div className="flex gap-[5px] flex-wrap mt-[3px]">
              {typeof status.details.neo4j === "boolean" && (
                <span
                  className={
                    status.details.neo4j ? STATUS_CHIP_OK : STATUS_CHIP_FAIL
                  }
                >
                  Neo4j: {status.details.neo4j ? "ok" : "failed"}
                </span>
              )}
              {typeof status.details.chroma === "boolean" && (
                <span
                  className={
                    status.details.chroma ? STATUS_CHIP_OK : STATUS_CHIP_FAIL
                  }
                >
                  Chroma: {status.details.chroma ? "ok" : "failed"}
                </span>
              )}
              {typeof status.details.llm_configured === "boolean" && (
                <span
                  className={
                    status.details.llm_configured
                      ? STATUS_CHIP_OK
                      : STATUS_CHIP_FAIL
                  }
                >
                  LLM: {status.details.llm_configured ? "ok" : "missing"}
                </span>
              )}
            </div>
          )}

          {status.message && (
            <div className="py-[6px] px-[8px] bg-red-500/8 rounded-[6px] text-red-500 text-[10px] leading-[1.4] break-words">
              {status.message}
            </div>
          )}

          <div className="flex gap-[6px] mt-[2px] pt-[6px] border-t border-border">
            <button
              type="button"
              className="flex-1 py-[5px] px-[8px] bg-soft border border-border rounded-[6px] text-text text-[10px] font-medium cursor-pointer text-center inline-flex items-center justify-center gap-[4px] transition-all duration-150 hover:bg-hover"
              onClick={() => status.retry()}
            >
              <RotateCw size={11} />
              Check again
            </button>
            {!isDemo && apiBase && (
              <a
                href={`${apiBase}/docs`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-[5px] px-[8px] bg-soft border border-border rounded-[6px] text-text text-[10px] font-medium cursor-pointer text-center no-underline inline-flex items-center justify-center gap-[4px] transition-all duration-150 hover:bg-hover"
              >
                Open API docs ↗
              </a>
            )}
          </div>
        </div>
      )}

      <button
        ref={footerBtnRef}
        type="button"
        className="flex items-center gap-[6px] mt-[18px] text-[8px] text-muted border-0 bg-transparent px-[4px] w-full cursor-pointer transition-[opacity,color] duration-150 hover:text-text focus-visible:outline-2 focus-visible:outline-blue focus-visible:outline-offset-2 focus-visible:rounded-[4px]"
        onClick={() => setShowPopover((open) => !open)}
        aria-expanded={showPopover}
        aria-haspopup="dialog"
        aria-label="Backend status"
      >
        <span className={statusLightClass(status.state)} />
        <span>
          {status.state === "connected" &&
            (status.latencyMs != null
              ? `Backend connected · ${status.latencyMs} ms`
              : "Backend connected")}
          {status.state === "checking" && "Checking backend…"}
          {status.state === "unreachable" && "Backend unreachable"}
          {status.state === "misconfigured" && "Backend URL misconfigured"}
          {status.state === "demo" && "Demo mode · sample code"}
        </span>
        <ArrowUpRight className="ml-auto" size={12} />
      </button>
    </div>
  );
}
