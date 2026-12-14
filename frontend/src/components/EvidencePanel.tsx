import { Code2, Layers3, Workflow } from "lucide-react";
import type { Answer, Citation, Repository } from "../types";
import { GRAPH_DOT, PANEL_SURFACE, SEMANTIC_DOT } from "../uiClasses";
import CodeViewer from "./CodeViewer";
import ProvenancePanel from "./ProvenancePanel";

interface EvidencePanelProps {
  showEvidence: boolean;
  onCloseEvidence: () => void;
  tab: "code" | "retrieval";
  onTabChange: (tab: "code" | "retrieval") => void;
  repo: Repository | undefined;
  citation: Citation | null;
  onOpenCitation: (c: Citation) => void;
  selectedAnswer: Answer | null;
  compactCode?: boolean;
}

export default function EvidencePanel({
  showEvidence,
  onCloseEvidence,
  tab,
  onTabChange,
  repo,
  citation,
  onOpenCitation,
  selectedAnswer,
  compactCode = false,
}: EvidencePanelProps) {
  if (!showEvidence) return null;

  return (
    <>
      <div
        className="hidden max-1149:block fixed inset-0 bg-overlay z-[44] max-620:z-[54] backdrop-blur-[1px]"
        onClick={onCloseEvidence}
      />
      <aside
        className={`${PANEL_SURFACE} flex-none w-[322px] wide:w-[360px] max-1270:w-[285px] max-1149:fixed max-1149:right-[15px] max-1149:top-[87px] max-1149:bottom-[35px] max-1149:w-[365px] max-1149:z-[45] max-1149:shadow-[0_14px_50px_#101b3a25] max-800:top-[72px] max-800:w-[350px] max-620:top-[9px] max-620:bottom-[9px] max-620:right-[9px] max-620:w-[min(365px,calc(100%-18px))] max-620:z-[55] max-620:animate-[rise_0.2s_ease] flex flex-col`}
      >
        <div className="h-[62px] px-[19px] flex items-center justify-between shrink-0 [&>div]:flex [&>div]:items-center [&>div]:gap-[9px] [&_svg]:text-muted">
          <div>
            <span className="flex">
              <Layers3 size={17} />
            </span>
            <h2 className="text-[13px] laptop:text-[14px] font-semibold m-0">
              Evidence
            </h2>
          </div>
        </div>
        <div
          className="flex border-b border-border h-[45px] px-[19px] gap-[21px] shrink-0"
          role="tablist"
          aria-label="Evidence view"
        >
          <button
            role="tab"
            aria-selected={tab === "code"}
            aria-controls="evidence-content"
            onClick={() => onTabChange("code")}
            className={`flex items-center gap-[7px] border-0 bg-transparent text-[10px] border-b-2 pb-[12px] relative top-[1px] ${
              tab === "code"
                ? "text-text border-[#7d94b8]"
                : "text-muted border-transparent"
            }`}
          >
            <Code2 size={15} />
            Code
          </button>
          <button
            role="tab"
            aria-selected={tab === "retrieval"}
            aria-controls="evidence-content"
            onClick={() => onTabChange("retrieval")}
            className={`flex items-center gap-[7px] border-0 bg-transparent text-[10px] border-b-2 pb-[12px] relative top-[1px] ${
              tab === "retrieval"
                ? "text-text border-[#7d94b8]"
                : "text-muted border-transparent"
            }`}
          >
            <Workflow size={15} />
            Retrieval
            <span className="text-[8px] text-subtle bg-soft py-[1px] px-[4px] rounded-[4px]">
              {selectedAnswer?.retrieved.length ?? 0}
            </span>
          </button>
        </div>
        <div
          id="evidence-content"
          role="tabpanel"
          className="min-h-0 flex-1 overflow-auto"
        >
          {tab === "code" ? (
            <CodeViewer
              repo={repo}
              citation={citation}
              onOpen={onOpenCitation}
              compactCode={compactCode}
            />
          ) : (
            <ProvenancePanel
              answer={selectedAnswer}
              onOpen={onOpenCitation}
            />
          )}
        </div>
        <div className="flex items-center justify-center gap-[5px] shrink-0 py-[17px] px-[5px] text-[7px] text-subtle border-t border-border">
          <span className={SEMANTIC_DOT} />
          Semantic search
          <span className={GRAPH_DOT} />
          Dependency graph
        </div>
      </aside>
    </>
  );
}
