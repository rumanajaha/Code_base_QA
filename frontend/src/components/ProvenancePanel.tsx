import {
  ArrowDown,
  ArrowUpRight,
  GitBranch,
  Search,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import type { Answer, Citation } from "../types";
import { GRAPH_DOT, SECTION_LABEL, SEMANTIC_DOT } from "../uiClasses";

export default function ProvenancePanel({
  answer,
  onOpen,
}: {
  answer: Answer | null;
  onOpen: (c: Citation) => void;
}) {
  if (!answer)
    return (
      <div className="py-[45px] px-[25px]">
        <div className="grid place-items-center w-[55px] h-[55px] mt-0 mx-auto mb-[24px] border border-[#e2ddec] rounded-[14px] bg-lavender text-[#9c8bb8] -rotate-[7deg]">
          <Workflow size={27} />
        </div>
        <h3 className="font-display text-[15px] font-semibold tracking-[-0.4px] m-0 mb-[11px] text-center">
          A clear path to every answer.
        </h3>
        <p className="text-[10px] leading-[1.9] text-muted m-0 mb-[34px] text-center">
          See which code was retrieved, how it was found, and why it matters.
        </p>
        <div className="flex items-center gap-[12px]">
          <span className="w-[34px] h-[34px] grid place-items-center bg-lavender text-[#9a87b2] rounded-[9px]">
            <Search size={17} />
          </span>
          <div>
            <strong className="text-[10px] font-medium">
              Find relevant code
            </strong>
            <p className="text-[8px] text-muted leading-[1.7] mt-[4px] mb-0">
              Semantic search matches your question.
            </p>
          </div>
        </div>
        <div className="h-[23px] w-px bg-border my-[3px] ml-[16px]" />
        <div className="flex items-center gap-[12px]">
          <span className="w-[34px] h-[34px] grid place-items-center bg-mint text-[#7d9f87] rounded-[9px]">
            <GitBranch size={17} />
          </span>
          <div>
            <strong className="text-[10px] font-medium">
              Follow the dependencies
            </strong>
            <p className="text-[8px] text-muted leading-[1.7] mt-[4px] mb-0">
              The graph connects related functions.
            </p>
          </div>
        </div>
        <div className="h-[23px] w-px bg-border my-[3px] ml-[16px]" />
        <div className="flex items-center gap-[12px]">
          <span className="w-[34px] h-[34px] grid place-items-center bg-peach text-[#b1987b] rounded-[9px]">
            <ShieldCheck size={17} />
          </span>
          <div>
            <strong className="text-[10px] font-medium">
              Check the evidence
            </strong>
            <p className="text-[8px] text-muted leading-[1.7] mt-[4px] mb-0">
              Grounding makes uncertainty visible.
            </p>
          </div>
        </div>
      </div>
    );

  const semantic = answer.retrieved.filter(
    (r) => r.source === "semantic",
  ).length;
  const graph = answer.retrieved.length - semantic;
  const cypherAttempts = (answer.trace?.agent?.attempts ?? []).filter(
    (attempt) => Boolean(attempt && (attempt.cypher || attempt.message)),
  );

  return (
    <div className="py-[24px] px-[17px]">
      <div>
        <span className={`${SECTION_LABEL} text-[7px] tracking-[1.1px]`}>
          ANSWER PROVENANCE
        </span>
        <h3 className="font-display text-[18px] font-medium tracking-[-0.7px] mt-[11px] mb-[6px]">
          {answer.retrieved.length} pieces of the picture.
        </h3>
        <p className="text-[9px] text-muted m-0">
          Exactly what went into this answer.
        </p>
        <div className="flex gap-[11px] mt-[16px]">
          <span className="flex items-center gap-[5px] text-[8px] text-muted">
            <i className={SEMANTIC_DOT} />
            {semantic} semantic
          </span>
          <span className="flex items-center gap-[5px] text-[8px] text-muted">
            <i className={`${GRAPH_DOT} ml-0`} />
            {graph} graph
          </span>
        </div>
      </div>
      <div className="my-[22px] bg-soft border border-border rounded-[8px] flex items-center gap-[8px] py-[12px] px-[10px]">
        <Workflow className="text-[#9b90b4]" size={17} />
        <div className="flex flex-col gap-[4px]">
          <span className="text-[7px] text-subtle">
            Detected question type
          </span>
          <strong className="text-[9px] font-medium capitalize">
            {answer.query_type
              ? answer.query_type.replace(/_/g, " ")
              : "not classified (fixed retrieval)"}
          </strong>
        </div>
        <span className="ml-auto text-[7px] text-muted py-[3px] px-[5px] bg-panel border border-border rounded-[4px]">
          {answer.mode}
        </span>
      </div>
      {answer.retrieved.length ? (
        <table
          className="w-full border-collapse table-fixed"
          aria-label="Retrieved code chunks"
        >
          <thead>
            <tr>
              <th
                className="w-[35px] text-left font-normal text-[6px] tracking-[0.6px] text-subtle px-[3px] pb-[10px] border-b border-border"
                scope="col"
              >
                RANK
              </th>
              <th
                className="text-left font-normal text-[6px] tracking-[0.6px] text-subtle px-[3px] pb-[10px] border-b border-border"
                scope="col"
              >
                SOURCE / RETRIEVAL PATH
              </th>
            </tr>
          </thead>
          <tbody>
            {answer.retrieved.map((item) => (
              <tr key={item.chunk.id}>
                <td className="border-b border-border align-top py-[18px] px-[3px] text-[8px] font-mono text-subtle">
                  {String(item.rank).padStart(2, "0")}
                </td>
                <td className="border-b border-border align-top p-0">
                  <button
                    className="w-full bg-transparent border-0 py-[16px] px-0 flex gap-[11px] text-left rounded-[4px] hover:bg-soft"
                    onClick={() => onOpen({ ...item.chunk, valid: true })}
                  >
                    <span className="block flex-1 min-w-0">
                      <div className="flex items-center justify-between font-mono text-[9px] laptop:text-[10px] gap-[5px]">
                        <span className="truncate">{item.chunk.name}</span>
                        <ArrowUpRight className="text-subtle" size={13} />
                      </div>
                      <div className="font-mono text-subtle text-[7px] laptop:text-[8px] leading-[1.8] [overflow-wrap:anywhere] mt-[5px] mb-[7px]">
                        {item.chunk.file_path}:{item.chunk.start_line}-
                        {item.chunk.end_line}
                      </div>
                      <span
                        className={`text-[7px] laptop:text-[8px] inline-flex items-center gap-[4px] py-[4px] px-[5px] rounded-[4px] max-w-full [overflow-wrap:anywhere] ${
                          item.source === "semantic"
                            ? "bg-lavender text-[#9a82b6] dark:text-[#c6b2e2]"
                            : "bg-mint text-[#799e8c] dark:text-[#a1c4b1]"
                        }`}
                      >
                        {item.source === "semantic" ? (
                          <Search size={11} />
                        ) : (
                          <GitBranch size={11} />
                        )}{" "}
                        {item.source === "semantic"
                          ? `semantic ${item.score?.toFixed(2) ?? "—"}`
                          : item.via
                            ? `graph via ${item.via}`
                            : "graph agent"}
                      </span>
                    </span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex items-center flex-col gap-[10px] py-[25px] px-[10px] text-subtle text-[10px] text-center leading-[1.8]">
          <Search size={22} />
          <p>
            {answer.mode === "baseline"
              ? "Baseline mode does not retrieve code."
              : "No supporting chunks were retrieved."}
          </p>
        </div>
      )}
      {cypherAttempts.length > 0 && (
        <div className="my-[16px] p-[10px] bg-soft border border-border rounded-[8px] flex flex-col gap-[8px]">
          <div className="flex items-center justify-between gap-[8px]">
            <span className={SECTION_LABEL}>GENERATED CYPHER</span>
            {typeof answer.trace?.llm_calls === "number" && (
              <span className="text-[8px] text-muted">
                {answer.trace.llm_calls} LLM{" "}
                {answer.trace.llm_calls === 1 ? "call" : "calls"}
              </span>
            )}
          </div>
          {cypherAttempts.map((attempt, idx) => (
            <div key={idx} className="flex flex-col gap-[4px]">
              <div className="flex items-center justify-between text-[8px] text-muted">
                <span>Attempt {idx + 1}</span>
                <span className="py-[2px] px-[6px] rounded-[4px] bg-panel border border-border text-text">
                  {attempt.status ?? "unknown"}
                  {typeof attempt.rows === "number"
                    ? ` · ${attempt.rows} ${attempt.rows === 1 ? "row" : "rows"}`
                    : ""}
                </span>
              </div>
              {attempt.message && (
                <p className="m-0 text-[8px] text-muted">{attempt.message}</p>
              )}
              {attempt.cypher && (
                <pre className="m-0 p-[8px] rounded-[6px] bg-panel border border-border font-mono text-[8px] leading-[1.45] whitespace-pre-wrap break-words overflow-x-auto">
                  <code>{attempt.cypher}</code>
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-center gap-[5px] text-[8px] text-subtle py-[20px]">
        <ArrowDown size={13} />
        <span>
          {answer.tokens_used !== null
            ? `${answer.tokens_used.toLocaleString()} tokens · `
            : ""}
          {(answer.latency_ms / 1000).toFixed(2)}s total
        </span>
      </div>
    </div>
  );
}
