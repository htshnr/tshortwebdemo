"use client";

import "@copilotkit/react-core/v2/styles.css";
import "./cms-agent.css";

import {
  CopilotChat,
  CopilotKitProvider,
  useAgent,
  useFrontendTool,
} from "@copilotkit/react-core/v2";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  ArrowUpRight,
  CircleAlert,
  Library,
  Sparkles,
  Tag,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";

const sampleQueries = [
  {
    title: "How many titles do we have?",
    message: "How many titles do we have?",
    Icon: Library,
  },
  {
    title: "Add Drama tag to Ember Line",
    message: "Add Drama tag to Ember Line",
    Icon: Tag,
  },
];

function normalizeSlug(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function NoDisclaimer() {
  return null;
}

function AgentSuggestions({
  suggestions,
  onSelectSuggestion,
  loadingIndexes = [],
}) {
  if (suggestions.length === 0) {
    return null;
  }

  const loading = new Set(loadingIndexes);

  return (
    <div className="cms-agent-suggestions" aria-label="Example CMS Agent tasks">
      <p className="cms-agent-suggestions-heading">Examples</p>
      <div className="cms-agent-suggestions-list">
        {suggestions.map((suggestion, index) => {
          const sample = sampleQueries.find(
            (query) => query.message === suggestion.message,
          );
          const Icon = sample?.Icon ?? Sparkles;
          const isLoading = loading.has(index) || suggestion.isLoading;

          return (
            <button
              key={suggestion.message}
              type="button"
              className="cms-agent-suggestion"
              onClick={() => onSelectSuggestion?.(suggestion, index)}
              disabled={isLoading}
            >
              <span className="cms-agent-suggestion-icon" aria-hidden="true">
                <Icon />
              </span>
              <span className="cms-agent-suggestion-label">
                {suggestion.title}
              </span>
              <ArrowUpRight
                className="cms-agent-suggestion-arrow"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AgentTools({ dashboard, onSelectShow, onRefreshCmsData }) {
  useFrontendTool(
    {
      name: "focusShowInCms",
      description:
        "Switch the visible CMS editor to a known show slug. Convert display titles to kebab-case first, for example Ember Line becomes ember-line.",
      parameters: z.object({
        slug: z
          .string()
          .min(1)
          .describe("Canonical kebab-case show slug, not the display title."),
      }),
      handler: async ({ slug }) => {
        const showSlug = normalizeSlug(slug);
        const exists = dashboard.shows.some((show) => show.slug === showSlug);

        if (!exists) {
          return { ok: false, error: `No visible show with slug ${showSlug}.` };
        }

        const selected = onSelectShow(showSlug);

        if (selected === false) {
          return { ok: false, error: "Selection cancelled due to unsaved changes." };
        }

        return { ok: true, message: `Focused ${showSlug} in the CMS editor.` };
      },
    },
    [dashboard.shows, onSelectShow],
  );

  useFrontendTool(
    {
      name: "getVisibleCmsSnapshot",
      description: "Read the current CMS dashboard summary already loaded in the UI.",
      parameters: z.object({}),
      handler: async () => ({
        catalogCount: dashboard.shows.length,
        statusCounts: dashboard.statusCounts,
        averageReadiness: Math.round(dashboard.averageReadiness),
        needsAttention: dashboard.needsAttention.slice(0, 8).map((show) => ({
          slug: show.slug,
          title: show.title,
          status: show.distributionStatus,
          readiness: show.readinessScore,
          owner: show.cmsOwner,
        })),
      }),
    },
    [dashboard],
  );

  useFrontendTool(
    {
      name: "refreshCmsData",
      description: "Refresh the CMS after a successful catalog mutation.",
      parameters: z.object({}),
      handler: async () => {
        onRefreshCmsData();
        return { ok: true, message: "CMS data refresh requested." };
      },
    },
    [onRefreshCmsData],
  );

  return null;
}

function AgentActivitySync({ onRefreshCmsData }) {
  const { agent } = useAgent({ agentId: "default" });
  const wasRunningRef = useRef(false);

  useEffect(() => {
    if (wasRunningRef.current && !agent.isRunning) {
      onRefreshCmsData();
    }

    wasRunningRef.current = agent.isRunning;
  }, [agent.isRunning, onRefreshCmsData]);

  return null;
}

function AgentPanel({ error, onClearError, onClose }) {
  const { agent } = useAgent({ agentId: "default" });
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const hasConversation =
    hasStartedChat || agent.isRunning || (agent.messages?.length ?? 0) > 0;
  const suggestions = hasConversation
    ? []
    : sampleQueries.map(({ title, message }) => ({
        title,
        message,
      }));

  return (
    <div className="cms-agent-frame fixed inset-x-2 bottom-0 z-50 sm:inset-x-auto sm:right-4 sm:w-[min(32rem,calc(100vw-2rem))]">
      <div className="flex h-12 items-center justify-between border-b border-white/[0.13] bg-white/[0.025] px-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-md bg-amber-400/14 text-amber-200 ring-1 ring-inset ring-amber-300/15">
            <span aria-hidden="true" className="text-sm leading-none">👨‍🍳</span>
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#f3f3f5]">CMS Agent</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] text-[#b0b0ba]">Ready</span>
            </div>
          </div>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={onClose}
          aria-label="Close CMS Agent"
          className="rounded-lg text-[#aaaab5] hover:bg-white/[0.08] hover:text-white"
        >
          <X />
        </Button>
      </div>

      {error ? (
        <div className="m-3 flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/8 p-3 text-[13px] text-amber-100">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
          <p className="min-w-0 flex-1 leading-5">{error}</p>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss AI error"
            className="grid size-11 shrink-0 place-items-center rounded-lg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}

      <div className="cms-agent-chat dark h-[min(650px,calc(100dvh-5rem))] overflow-hidden">
        <CopilotChat
          agentId="default"
          className="h-full"
          suggestions={suggestions}
          suggestionView={AgentSuggestions}
          disclaimer={NoDisclaimer}
          onSubmitMessage={() => setHasStartedChat(true)}
          labels={{
            modalHeaderTitle: "CMS Agent",
            welcomeMessageText: "What should I work on?",
            chatInputPlaceholder: "Ask or update...",
          }}
          onError={({ error: chatError }) => {
            console.error("[cms-agent]", chatError);
          }}
        />
      </div>
    </div>
  );
}

export function CmsAgent({ dashboard, onClose, onRefreshCmsData, onSelectShow }) {
  const [error, setError] = useState("");

  return (
    <CopilotKitProvider
      runtimeUrl="/api/copilotkit"
      credentials="include"
      onError={({ error: agentError }) => {
        setError(agentError?.message ?? "The CMS agent is unavailable right now.");
      }}
    >
      <AgentTools
        dashboard={dashboard}
        onSelectShow={onSelectShow}
        onRefreshCmsData={onRefreshCmsData}
      />
      <AgentActivitySync onRefreshCmsData={onRefreshCmsData} />
      <AgentPanel
        error={error}
        onClearError={() => setError("")}
        onClose={onClose}
      />
    </CopilotKitProvider>
  );
}
