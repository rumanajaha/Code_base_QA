import { Globe, Moon, Server, Settings as SettingsIcon, Sun, X } from "lucide-react";
import { apiBase, isDemo } from "../api";
import type { BackendStatus } from "../hooks/useBackendStatus";
import type { Settings } from "../hooks/useSettings";
import type { Mode } from "../types";
import {
  ICON_BTN,
  INPUT_WRAP,
  MODAL_BACKDROP,
  PRIMARY_BTN,
  STATUS_CHIP_FAIL,
  STATUS_CHIP_OK,
  statusLightClass,
} from "../uiClasses";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: Settings;
  onUpdateSettings: (updates: Partial<Settings>) => void;
  backendStatus: BackendStatus;
}

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  backendStatus,
}: SettingsModalProps) {
  if (!isOpen) return null;

  return (
    <div className={MODAL_BACKDROP} onClick={onClose}>
      <div
        className="w-[520px] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-60px)] bg-panel border border-border rounded-[20px] shadow-[0_30px_80px_rgba(0,0,0,0.25)] flex flex-col overflow-hidden animate-[rise_0.2s_ease]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between py-[20px] px-[24px] border-b border-border">
          <div className="flex items-center gap-[12px]">
            <span className="w-[36px] h-[36px] grid place-items-center rounded-[10px] bg-hover text-accent">
              <SettingsIcon size={18} />
            </span>
            <div>
              <h2
                id="settings-dialog-title"
                className="text-[16px] font-semibold m-0 leading-[1.3]"
              >
                Settings & Preferences
              </h2>
              <span className="text-[11px] text-muted">
                Customized for this browser
              </span>
            </div>
          </div>
          <button
            type="button"
            className={ICON_BTN}
            onClick={onClose}
            aria-label="Close settings dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="py-[20px] px-[24px] overflow-y-auto flex flex-col gap-[20px]">
          {/* Section: Profile */}
          <div className="flex flex-col gap-[8px]">
            <label
              className="text-[12px] font-semibold text-text tracking-[-0.2px]"
              htmlFor="settings-display-name"
            >
              Display Name
            </label>
            <div className={INPUT_WRAP}>
              <input
                className="border-0 bg-transparent text-text text-[11px] w-full min-w-0 outline-none placeholder:text-subtle"
                id="settings-display-name"
                type="text"
                placeholder="You"
                value={settings.displayName}
                onChange={(e) =>
                  onUpdateSettings({ displayName: e.target.value })
                }
              />
            </div>
            <span className="text-[11px] text-muted leading-[1.4]">
              Used in message bubbles and your profile avatar initial.
            </span>
          </div>

          {/* Section: Default Mode */}
          <div className="flex flex-col gap-[8px]">
            <label
              className="text-[12px] font-semibold text-text tracking-[-0.2px]"
              htmlFor="settings-default-mode"
            >
              Default Retrieval Mode
            </label>
            <select
              id="settings-default-mode"
              className="w-full py-[10px] px-[12px] bg-panel text-text border border-border rounded-[8px] text-[12.5px] cursor-pointer outline-none focus:border-accent"
              value={settings.defaultMode}
              onChange={(e) =>
                onUpdateSettings({ defaultMode: e.target.value as Mode })
              }
            >
              <option value="hybrid">
                Hybrid (Semantic + Dependency Graph - recommended)
              </option>
              <option value="semantic">
                Semantic (Vector search by meaning)
              </option>
              <option value="paper_graph">
                Paper-style graph (LLM-generated Cypher)
              </option>
              <option value="paper_both">
                Paper-style both (Semantic + Cypher agent)
              </option>
              <option value="baseline">
                Baseline (Direct generation without retrieval)
              </option>
            </select>
            <span className="text-[11px] text-muted leading-[1.4]">
              Hybrid combines ChromaDB semantic search with Neo4j dependency expansion.
            </span>
          </div>

          {/* Section: Theme */}
          <div className="flex flex-col gap-[8px]">
            <span className="text-[12px] font-semibold text-text tracking-[-0.2px]">
              Appearance & Theme
            </span>
            <div className="grid grid-cols-2 gap-[10px]">
              <button
                type="button"
                className={`flex items-center justify-center gap-[8px] py-[10px] px-[14px] border rounded-[10px] text-[12.5px] cursor-pointer transition-all duration-150 hover:bg-hover hover:text-text ${
                  settings.theme === "light"
                    ? "bg-hover text-accent border-accent font-semibold"
                    : "bg-panel text-muted border-border font-medium"
                }`}
                onClick={() => onUpdateSettings({ theme: "light" })}
              >
                <Sun size={15} />
                <span>Light</span>
              </button>
              <button
                type="button"
                className={`flex items-center justify-center gap-[8px] py-[10px] px-[14px] border rounded-[10px] text-[12.5px] cursor-pointer transition-all duration-150 hover:bg-hover hover:text-text ${
                  settings.theme === "dark"
                    ? "bg-hover text-accent border-accent font-semibold"
                    : "bg-panel text-muted border-border font-medium"
                }`}
                onClick={() => onUpdateSettings({ theme: "dark" })}
              >
                <Moon size={15} />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Section: View Preferences */}
          <div className="flex flex-col gap-[8px]">
            <span className="text-[12px] font-semibold text-text tracking-[-0.2px]">
              Workspace Preferences
            </span>
            <label className="flex items-start gap-[10px] py-[10px] px-[12px] border border-border rounded-[10px] cursor-pointer transition-colors duration-120 hover:bg-hover">
              <input
                type="checkbox"
                className="mt-[3px] accent-accent cursor-pointer w-[16px] h-[16px]"
                checked={settings.compactCode}
                onChange={(e) =>
                  onUpdateSettings({ compactCode: e.target.checked })
                }
              />
              <div className="flex flex-col gap-[2px]">
                <strong className="text-[12.5px] font-[550] text-text">
                  Compact code view
                </strong>
                <span className="text-[11px] text-muted leading-[1.35]">
                  Reduces line spacing in the right evidence panel
                </span>
              </div>
            </label>

            <label className="flex items-start gap-[10px] py-[10px] px-[12px] border border-border rounded-[10px] cursor-pointer transition-colors duration-120 hover:bg-hover">
              <input
                type="checkbox"
                className="mt-[3px] accent-accent cursor-pointer w-[16px] h-[16px]"
                checked={settings.showRetrievalByDefault}
                onChange={(e) =>
                  onUpdateSettings({
                    showRetrievalByDefault: e.target.checked,
                  })
                }
              />
              <div className="flex flex-col gap-[2px]">
                <strong className="text-[12.5px] font-[550] text-text">
                  Show Retrieval tab by default
                </strong>
                <span className="text-[11px] text-muted leading-[1.35]">
                  Opens the graph & ranking inspector instead of code when selecting answers
                </span>
              </div>
            </label>
          </div>

          {/* Section: Read-only Diagnostics */}
          <div className="flex flex-col gap-[10px] bg-hover border border-border rounded-[12px] py-[14px] px-[16px]">
            <span className="text-[12px] font-semibold text-text tracking-[-0.2px]">
              Environment & Diagnostics
            </span>
            <div className="flex items-center justify-between gap-[12px] text-[11.5px]">
              <div className="flex items-center gap-[6px] text-muted shrink-0">
                <Globe size={13} />
                <span>API URL</span>
              </div>
              <span
                className="flex items-center gap-[6px] font-mono text-text truncate"
                title={apiBase || (isDemo ? "Demo mode" : "None")}
              >
                {apiBase || (isDemo ? "Demo mode (no remote API)" : "Not configured")}
              </span>
            </div>

            <div className="flex items-center justify-between gap-[12px] text-[11.5px]">
              <div className="flex items-center gap-[6px] text-muted shrink-0">
                <Server size={13} />
                <span>Backend status</span>
              </div>
              <span className="flex items-center gap-[6px] font-mono text-text truncate">
                <span className={statusLightClass(backendStatus.state)} />
                <span className="capitalize">{backendStatus.state}</span>
                {backendStatus.latencyMs != null && (
                  <span className="text-muted ml-[4px]">
                    · {backendStatus.latencyMs} ms
                  </span>
                )}
              </span>
            </div>

            {backendStatus.details && (
              <div className="flex gap-[5px] flex-wrap mt-[6px]">
                {typeof backendStatus.details.neo4j === "boolean" && (
                  <span
                    className={
                      backendStatus.details.neo4j
                        ? STATUS_CHIP_OK
                        : STATUS_CHIP_FAIL
                    }
                  >
                    Neo4j: {backendStatus.details.neo4j ? "ok" : "failed"}
                  </span>
                )}
                {typeof backendStatus.details.chroma === "boolean" && (
                  <span
                    className={
                      backendStatus.details.chroma
                        ? STATUS_CHIP_OK
                        : STATUS_CHIP_FAIL
                    }
                  >
                    Chroma: {backendStatus.details.chroma ? "ok" : "failed"}
                  </span>
                )}
                {typeof backendStatus.details.llm_configured === "boolean" && (
                  <span
                    className={
                      backendStatus.details.llm_configured
                        ? STATUS_CHIP_OK
                        : STATUS_CHIP_FAIL
                    }
                  >
                    LLM:{" "}
                    {backendStatus.details.llm_configured ? "ok" : "missing"}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end py-[16px] px-[24px] border-t border-border bg-panel">
          <button type="button" className={PRIMARY_BTN} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
