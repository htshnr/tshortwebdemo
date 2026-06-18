"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Check,
  ChevronRight,
  CircleAlert,
  Command,
  Film,
  Play,
  Save,
  Search,
  Sparkles,
} from "lucide-react";

import { refreshCmsDashboard, updateShow } from "@/app/cms/actions";
import { BackLinkContent } from "@/components/trueshort/back-link-content";
import { HeaderActions } from "@/components/trueshort/header-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  normalizeGenres,
  normalizeNewGenres,
} from "@/lib/genres";
import { cn } from "@/lib/utils";

const CmsAgent = dynamic(
  () => import("@/components/trueshort/cms-agent").then((module) => module.CmsAgent),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-x-2 bottom-0 z-50 grid h-32 place-items-center overflow-hidden rounded-t-[13px] border border-b-0 border-white/15 bg-[#1b1c24] shadow-[0_32px_100px_rgba(0,0,0,0.58)] sm:inset-x-auto sm:right-4 sm:w-[min(32rem,calc(100vw-2rem))]">
        <div className="flex items-center gap-2 text-sm text-[#b4b4bf]">
          <Sparkles className="size-4 animate-pulse text-amber-300" />
          Loading agent
        </div>
      </div>
    ),
  },
);

const emptyActionState = { ok: null, message: "" };
const statusFilters = ["All", "Live", "Scheduled", "Needs QA"];

function statusTone(status) {
  if (status === "Live") {
    return "text-emerald-300";
  }

  if (status === "Scheduled") {
    return "text-sky-300";
  }

  return "text-amber-300";
}

function statusDot(status) {
  if (status === "Live") {
    return "bg-emerald-400";
  }

  if (status === "Scheduled") {
    return "bg-sky-400";
  }

  return "bg-amber-400";
}

function StatusBadge({ status }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-7 gap-1.5 rounded-md border-white/14 bg-white/[0.07] px-2.5 text-xs font-medium",
        statusTone(status),
      )}
    >
      <span className={cn("size-1.5 rounded-full", statusDot(status))} />
      {status}
    </Badge>
  );
}

function Panel({ children, className }) {
  return (
    <section className={cn("cms-panel", className)}>
      {children}
    </section>
  );
}

function Field({ label, children, className }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label className="text-xs font-medium tracking-[0.015em] text-[#b4b4be]">
        {label}
      </Label>
      {children}
    </div>
  );
}

function SectionHeader({ title, detail }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.105] px-5 py-3.5">
      <h2 className="text-sm font-semibold tracking-[-0.01em] text-[#eeeef2]">
        {title}
      </h2>
      {detail ? (
        <span className="text-[13px] tabular-nums text-[#aaaab4]">{detail}</span>
      ) : null}
    </div>
  );
}

function SelectField({ label, name, value, options, onValueChange, getLabel, getValue }) {
  return (
    <Field label={label}>
      <Select name={name} value={value} onValueChange={onValueChange}>
        <SelectTrigger className="cms-control w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-xl border border-white/15 bg-[#252630]">
          <SelectGroup>
            {options.map((option) => {
              const optionValue = getValue?.(option) ?? option;

              return (
                <SelectItem
                  key={optionValue}
                  value={optionValue}
                  className="rounded-lg"
                >
                  {getLabel?.(option) ?? option}
                </SelectItem>
              );
            })}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

function createDraft(show) {
  return {
    title: show.title,
    rating: String(show.rating),
    coverImageUrl: show.coverImageUrl,
    trailerVideoUrl: show.trailerVideoUrl,
    description: show.description,
    genres: [...show.genres],
    newGenres: "",
    distributionStatus: show.distributionStatus,
    productionStage: show.productionStage,
    featured: Boolean(show.featured),
    readinessScore: String(show.readinessScore),
    libraryRank: show.libraryRank === undefined ? "" : String(show.libraryRank),
    releaseWindow: show.releaseWindow,
    episodeCount: String(show.episodeCount),
    avgRuntimeMinutes: String(show.avgRuntimeMinutes),
    cmsOwner: show.cmsOwner,
  };
}

function serializeDraft(draft) {
  return JSON.stringify({
    ...draft,
    genres: [...draft.genres].toSorted(),
  });
}

function CatalogRail({ dashboard, selectedSlug, onSelect }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const filteredShows = useMemo(
    () =>
      dashboard.shows.filter((show) => {
        const matchesStatus =
          statusFilter === "All" || show.distributionStatus === statusFilter;
        const matchesQuery =
          !deferredQuery ||
          `${show.title} ${show.genres.join(" ")} ${show.cmsOwner}`
            .toLowerCase()
            .includes(deferredQuery);

        return matchesStatus && matchesQuery;
      }),
    [dashboard.shows, deferredQuery, statusFilter],
  );

  return (
    <aside className="cms-rail">
      <div className="border-b border-white/[0.1] p-3">
        <div className="cms-search">
          <Search className="size-3.5 shrink-0 text-[#a1a1ac]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search catalog"
            aria-label="Search catalog"
          />
          <kbd>⌘K</kbd>
        </div>
      </div>

      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-white/[0.1] px-2 py-2">
        {statusFilters.map((status) => {
          const count =
            status === "All"
              ? dashboard.shows.length
              : dashboard.statusCounts[status] ?? 0;

          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              aria-pressed={statusFilter === status}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition",
                statusFilter === status
                  ? "bg-white/[0.13] text-[#f6f6f8]"
                  : "text-[#a0a0aa] hover:bg-white/[0.075] hover:text-[#d8d8de]",
              )}
            >
              {status}
              <span className="tabular-nums text-[11px] opacity-75">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="cms-catalog-list">
        {filteredShows.map((show) => {
          const selected = show.slug === selectedSlug;

          return (
            <button
              key={show.slug}
              type="button"
              onClick={() => onSelect(show.slug)}
              className={cn("cms-catalog-row", selected && "is-selected")}
            >
              <span className="relative h-11 w-8 shrink-0 overflow-hidden rounded-[5px] bg-[#202026]">
                <Image
                  src={show.coverImageUrl}
                  alt=""
                  fill
                  sizes="32px"
                  className="object-cover"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-[#eeeef2]">
                  {show.title}
                </span>
                <span className="mt-1 flex items-center gap-1.5">
                  <span className={cn("size-1.5 rounded-full", statusDot(show.distributionStatus))} />
                  <span className="truncate text-xs text-[#a7a7b1]">
                    {show.productionStage}
                  </span>
                </span>
              </span>
              <span className="text-xs tabular-nums text-[#b0b0ba]">
                {show.readinessScore}%
              </span>
              <ChevronRight className="size-3.5 text-[#8d8d98]" />
            </button>
          );
        })}

        {filteredShows.length === 0 ? (
          <div className="grid min-h-40 place-items-center px-6 text-center text-xs text-[#a0a0aa]">
            No matching titles
          </div>
        ) : null}
      </div>

      <div className="mt-auto grid grid-cols-3 border-t border-white/[0.1]">
        <CatalogMetric label="Titles" value={dashboard.shows.length} />
        <CatalogMetric
          label="Ready"
          value={`${Math.round(dashboard.averageReadiness)}%`}
        />
        <CatalogMetric label="Review" value={dashboard.needsAttention.length} />
      </div>
    </aside>
  );
}

function CatalogMetric({ label, value }) {
  return (
    <div className="border-r border-white/[0.1] px-2 py-3 last:border-r-0">
      <p className="text-[11px] font-medium text-[#9f9faa]">{label}</p>
      <p className="mt-1 text-[15px] font-semibold tabular-nums text-[#f0f0f3]">{value}</p>
    </div>
  );
}

function PreviewCard({ draft, show }) {
  const previewGenres = [
    ...normalizeGenres(draft.genres),
    ...normalizeNewGenres(draft.newGenres.split(","), draft.genres),
  ].slice(0, 3);

  return (
    <Panel className="overflow-hidden">
      <div className="relative aspect-[16/10] min-h-[260px] bg-[#17171b] sm:aspect-[4/3] xl:aspect-[4/5] xl:min-h-[300px]">
        <Image
          src={draft.coverImageUrl}
          alt=""
          fill
          sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 320px"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,rgba(5,5,7,0.92)_100%)]" />
        <div className="absolute inset-x-4 bottom-4">
          <StatusBadge status={draft.distributionStatus} />
          <h3 className="mt-3 text-[28px] font-semibold leading-[0.95] tracking-[-0.045em] text-white">
            {draft.title || show.title}
          </h3>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {previewGenres.map((genre) => (
              <span
                key={genre}
                className="rounded-md border border-white/12 bg-black/35 px-2 py-1 text-[11px] text-white/82 backdrop-blur-md"
              >
                {genre}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-white/[0.1] p-3">
        <Button asChild size="sm" className="rounded-lg">
          <Link href={`/watch/${show.slug}`} prefetch={false}>
            <Play data-icon="inline-start" />
            Watch
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="rounded-lg border-white/15 bg-white/[0.045]">
          <Link href="/">Library</Link>
        </Button>
      </div>
    </Panel>
  );
}

function RecordHealth({ draft, show }) {
  const readiness = Math.max(0, Math.min(100, Number(draft.readinessScore) || 0));

  return (
    <Panel>
      <SectionHeader title="Properties" detail={show.slug} />
      <dl className="divide-y divide-white/[0.1] px-4">
        <PropertyRow label="Owner" value={draft.cmsOwner} />
        <PropertyRow label="Updated" value={show.updatedAt} />
        <PropertyRow
          label="Runtime"
          value={`${draft.episodeCount} × ${draft.avgRuntimeMinutes}m`}
        />
        <PropertyRow label="Window" value={draft.releaseWindow} />
        <PropertyRow label="Library rank" value={draft.libraryRank || "Default"} />
      </dl>
      <div className="border-t border-white/[0.1] p-4">
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <span className="text-[#aaaab4]">Readiness</span>
          <span className="font-medium tabular-nums text-[#f0f0f3]">{readiness}%</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.12]">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-300",
              readiness >= 82
                ? "bg-emerald-400"
                : readiness >= 60
                  ? "bg-sky-400"
                  : "bg-amber-400",
            )}
            style={{ width: `${readiness}%` }}
          />
        </div>
      </div>
    </Panel>
  );
}

function PropertyRow({ label, value }) {
  return (
    <div className="grid grid-cols-[82px_1fr] gap-3 py-3 text-[13px]">
      <dt className="text-[#9e9ea9]">{label}</dt>
      <dd className="min-w-0 truncate text-right text-[#dedee4]">{value || "—"}</dd>
    </div>
  );
}

function ShowEditor({
  coverImages,
  genres,
  show,
  trailerVideos,
  onDirtyChange,
}) {
  const [state, formAction, isPending] = useActionState(updateShow, emptyActionState);
  const [draft, setDraft] = useState(() => createDraft(show));
  const baselineRef = useRef(serializeDraft(createDraft(show)));
  const refreshedMessageRef = useRef("");
  const formRef = useRef(null);
  const router = useRouter();
  const dirty = serializeDraft(draft) !== baselineRef.current;

  useEffect(() => {
    const nextDraft = createDraft(show);
    setDraft(nextDraft);
    baselineRef.current = serializeDraft(nextDraft);
  }, [show]);

  useEffect(() => {
    if (!state.ok || !state.message || refreshedMessageRef.current === state.message) {
      return;
    }

    refreshedMessageRef.current = state.message;
    baselineRef.current = serializeDraft(draft);
    router.refresh();
  }, [draft, router, state.message, state.ok]);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    onDirtyChange(dirty);

    function handleBeforeUnload(event) {
      if (!dirty) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty, onDirtyChange]);

  function updateField(field) {
    return (event) => {
      setDraft((current) => ({ ...current, [field]: event.target.value }));
    };
  }

  function updateSelect(field) {
    return (value) => {
      setDraft((current) => ({ ...current, [field]: value }));
    };
  }

  function toggleGenre(genre) {
    setDraft((current) => ({
      ...current,
      genres: current.genres.includes(genre)
        ? current.genres.filter((item) => item !== genre)
        : [...current.genres, genre],
    }));
  }

  function normalizeNewGenreField() {
    setDraft((current) => ({
      ...current,
      newGenres: normalizeNewGenres(
        current.newGenres.split(","),
        current.genres,
      ).join(", "),
    }));
  }

  return (
    <form ref={formRef} action={formAction} className="cms-editor">
      <input type="hidden" name="slug" value={show.slug} />

      <div className="cms-editor-bar">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-semibold tracking-[-0.025em] text-[#f0f0f3]">
              {draft.title || show.title}
            </h1>
            <StatusBadge status={draft.distributionStatus} />
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-[#a5a5b0]">
            <span>{show.slug}</span>
            {dirty ? (
              <>
                <span className="size-1 rounded-full bg-amber-400" />
                <span className="text-amber-300">Unsaved</span>
              </>
            ) : state.ok ? (
              <>
                <Check className="size-3 text-emerald-400" />
                <span className="text-emerald-300">Saved</span>
              </>
            ) : null}
          </div>
        </div>

        <Button
          type="submit"
          disabled={isPending || !dirty}
          size="sm"
          className="rounded-lg bg-[#f1f1f3] text-[#121216] hover:bg-white"
        >
          <Save data-icon="inline-start" />
          {isPending ? "Saving" : "Save"}
          <span className="ml-1 hidden items-center gap-0.5 text-[10px] opacity-55 sm:flex">
            <Command className="size-2.5" />S
          </span>
        </Button>
      </div>

      {state.message && !state.ok ? (
        <div className="mx-4 mt-4 flex items-center gap-2 rounded-lg border border-red-400/20 bg-red-500/8 px-3 py-2.5 text-[13px] text-red-200">
          <CircleAlert className="size-3.5 shrink-0" />
          {state.message}
        </div>
      ) : null}

      <div className="cms-editor-grid">
        <div className="flex min-w-0 flex-col gap-3">
          <Panel>
            <SectionHeader title="Public metadata" />
            <div className="grid gap-4 p-5 md:grid-cols-2">
              <Field label="Show title">
                <Input
                  name="title"
                  value={draft.title}
                  onChange={updateField("title")}
                  required
                  className="cms-control"
                />
              </Field>
              <Field label="Rating">
                <Input
                  name="rating"
                  type="number"
                  min="0"
                  max="5"
                  step="0.01"
                  value={draft.rating}
                  onChange={updateField("rating")}
                  className="cms-control"
                />
              </Field>
              <SelectField
                label="Cover image"
                name="coverImageUrl"
                value={draft.coverImageUrl}
                onValueChange={updateSelect("coverImageUrl")}
                options={coverImages}
                getLabel={(image) => image.label}
                getValue={(image) => image.path}
              />
              <SelectField
                label="Trailer / watch video"
                name="trailerVideoUrl"
                value={draft.trailerVideoUrl}
                onValueChange={updateSelect("trailerVideoUrl")}
                options={trailerVideos}
                getLabel={(video) => video.label}
                getValue={(video) => video.path}
              />
              <Field label="Description" className="md:col-span-2">
                <Textarea
                  name="description"
                  value={draft.description}
                  onChange={updateField("description")}
                  required
                  className="cms-control min-h-28 resize-y"
                />
              </Field>
            </div>
          </Panel>

          <Panel>
            <SectionHeader title="Taxonomy" detail={`${draft.genres.length} selected`} />
            <div className="p-5">
              <div className="flex flex-wrap gap-1.5">
                {genres.map((genre) => {
                  const checked = draft.genres.includes(genre);

                  return (
                    <Label key={genre} className="cursor-pointer">
                      <input
                        type="checkbox"
                        name="genres"
                        value={genre}
                        checked={checked}
                        onChange={() => toggleGenre(genre)}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          "inline-flex min-h-11 items-center rounded-md border px-3 py-2 text-xs font-medium transition",
                          checked
                            ? "border-amber-400/35 bg-amber-400/12 text-amber-200"
                            : "border-white/[0.12] bg-white/[0.055] text-[#aaaab4] hover:border-white/20 hover:bg-white/[0.08] hover:text-[#e0e0e5]",
                        )}
                      >
                        {genre}
                      </span>
                    </Label>
                  );
                })}
              </div>
              <Field label="New tags" className="mt-4">
                <Input
                  name="newGenres"
                  value={draft.newGenres}
                  onChange={updateField("newGenres")}
                  onBlur={normalizeNewGenreField}
                  placeholder="Enter comma-separated tags"
                  className="cms-control"
                />
              </Field>
            </div>
          </Panel>

          <Panel>
            <SectionHeader title="Operations" />
            <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
              <SelectField
                label="Distribution"
                name="distributionStatus"
                value={draft.distributionStatus}
                onValueChange={updateSelect("distributionStatus")}
                options={["Live", "Scheduled", "Needs QA"]}
              />
              <SelectField
                label="Production stage"
                name="productionStage"
                value={draft.productionStage}
                onValueChange={updateSelect("productionStage")}
                options={[
                  "Script polish",
                  "Casting",
                  "AI animatic",
                  "Edit lock",
                  "Audio mix",
                  "Localization",
                  "Final QC",
                  "Ready",
                ]}
              />
              <Field label="Featured">
                <Label className="cms-control flex cursor-pointer items-center gap-2.5 px-3">
                  <input
                    type="checkbox"
                    name="featured"
                    checked={draft.featured}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        featured: event.target.checked,
                      }))
                    }
                    className="size-3.5 accent-amber-400"
                  />
                  <span className="text-[13px] text-[#e0e0e5]">Hero eligible</span>
                </Label>
              </Field>
              <Field label="Readiness score">
                <Input
                  name="readinessScore"
                  type="number"
                  min="0"
                  max="100"
                  value={draft.readinessScore}
                  onChange={updateField("readinessScore")}
                  className="cms-control"
                />
              </Field>
              <Field label="Library rank">
                <Input
                  name="libraryRank"
                  type="number"
                  min="0"
                  max="10000"
                  placeholder="Default"
                  value={draft.libraryRank}
                  onChange={updateField("libraryRank")}
                  className="cms-control"
                />
              </Field>
              <Field label="Release window">
                <Input
                  name="releaseWindow"
                  value={draft.releaseWindow}
                  onChange={updateField("releaseWindow")}
                  className="cms-control"
                />
              </Field>
              <Field label="Episodes">
                <Input
                  name="episodeCount"
                  type="number"
                  min="1"
                  max="40"
                  value={draft.episodeCount}
                  onChange={updateField("episodeCount")}
                  className="cms-control"
                />
              </Field>
              <Field label="Avg runtime">
                <Input
                  name="avgRuntimeMinutes"
                  type="number"
                  min="1"
                  max="60"
                  value={draft.avgRuntimeMinutes}
                  onChange={updateField("avgRuntimeMinutes")}
                  className="cms-control"
                />
              </Field>
              <Field label="CMS owner">
                <Input
                  name="cmsOwner"
                  value={draft.cmsOwner}
                  onChange={updateField("cmsOwner")}
                  className="cms-control"
                />
              </Field>
            </div>
          </Panel>
        </div>

        <aside className="cms-editor-aside flex min-w-0 flex-col gap-3 xl:sticky xl:top-[72px] xl:self-start">
          <PreviewCard draft={draft} show={show} />
          <RecordHealth draft={draft} show={show} />
        </aside>
      </div>
    </form>
  );
}

export function CmsConsole({ dashboard, genres, coverImages, trailerVideos }) {
  const [liveDashboard, setLiveDashboard] = useState(dashboard);
  const [liveGenres, setLiveGenres] = useState(genres);
  const [selectedSlug, setSelectedSlug] = useState(dashboard.shows[0]?.slug);
  const [agentOpen, setAgentOpen] = useState(false);
  const [editorDirty, setEditorDirty] = useState(false);
  const [, startRefreshTransition] = useTransition();
  const selectedShow = useMemo(
    () =>
      liveDashboard.shows.find((show) => show.slug === selectedSlug) ??
      liveDashboard.shows[0],
    [liveDashboard.shows, selectedSlug],
  );

  useEffect(() => {
    setLiveDashboard(dashboard);
    setLiveGenres(genres);
  }, [dashboard, genres]);

  useEffect(() => {
    if (!liveDashboard.shows.length) {
      setSelectedSlug(undefined);
      return;
    }

    if (!liveDashboard.shows.some((show) => show.slug === selectedSlug)) {
      setSelectedSlug(liveDashboard.shows[0].slug);
    }
  }, [liveDashboard.shows, selectedSlug]);

  const refreshLiveCmsData = useCallback(() => {
    startRefreshTransition(() => {
      void refreshCmsDashboard().then((snapshot) => {
        setLiveDashboard(snapshot.dashboard);
        setLiveGenres(snapshot.genres);
      });
    });
  }, [startRefreshTransition]);

  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.querySelector('[aria-label="Search catalog"]')?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function selectShow(slug) {
    if (
      slug !== selectedSlug &&
      editorDirty &&
      !window.confirm("Discard unsaved changes?")
    ) {
      return false;
    }

    setEditorDirty(false);
    setSelectedSlug(slug);
    return true;
  }

  return (
    <main className="cms-shell">
      <header className="cms-topbar">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild variant="ghost" size="sm" className="rounded-lg text-[#b5b5bf]">
            <Link href="/">
              <BackLinkContent label="Library" />
            </Link>
          </Button>
          <span className="hidden h-4 w-px bg-white/[0.14] min-[480px]:block" />
          <Link
            href="/"
            className="trueshort-wordmark hidden truncate font-logo text-sm text-[#e8e8eb] min-[480px]:inline-flex"
          >
            TRUESHORT
          </Link>
          <span className="hidden text-[13px] text-[#8e8e99] sm:inline">/</span>
          <span className="hidden text-[13px] font-medium text-[#d0d0d6] sm:inline">
            Content
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAgentOpen((open) => !open)}
            aria-expanded={agentOpen}
            className="cms-agent-trigger"
          >
            <span aria-hidden="true" className="text-sm leading-none">👨‍🍳</span>
            <span className="hidden sm:inline">CMS Agent</span>
          </button>
          <HeaderActions onProfileOpen={() => setAgentOpen(false)} />
        </div>
      </header>

      <div className="cms-workspace">
        <CatalogRail
          dashboard={liveDashboard}
          selectedSlug={selectedShow?.slug}
          onSelect={selectShow}
        />

        {selectedShow ? (
          <ShowEditor
            key={selectedShow.slug}
            coverImages={coverImages}
            genres={liveGenres}
            show={selectedShow}
            trailerVideos={trailerVideos}
            onDirtyChange={setEditorDirty}
          />
        ) : (
          <div className="grid min-h-[60vh] place-items-center">
            <Panel className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
              <Film className="size-4" />
              No catalog titles are available.
            </Panel>
          </div>
        )}
      </div>

      {agentOpen ? (
        <CmsAgent
          dashboard={liveDashboard}
          onClose={() => setAgentOpen(false)}
          onRefreshCmsData={refreshLiveCmsData}
          onSelectShow={selectShow}
        />
      ) : null}
    </main>
  );
}
