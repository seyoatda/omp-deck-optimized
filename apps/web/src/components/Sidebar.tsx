import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { Check, ChevronDown, ChevronRight, Loader2, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useShallow } from "zustand/react/shallow";
import { cn, shortPath } from "@/lib/utils";
import { FolderPickerDialog } from "@/components/FolderPickerDialog";

export function Sidebar() {
	const {
		workspaces, defaultCwd, sessions, activeId, sessionsById,
		refreshSessions, refreshWorkspaces, createSession, selectSession,
		disposeSession, renameSession, pending, pendingLabel, addWorkspace,
	} = useStore(useShallow((s) => ({
		workspaces: s.workspaces,
		defaultCwd: s.defaultCwd,
		sessions: s.sessions,
		activeId: s.activeId,
		sessionsById: s.sessionsById,
		refreshSessions: s.refreshSessions,
		refreshWorkspaces: s.refreshWorkspaces,
		createSession: s.createSession,
		selectSession: s.selectSession,
		disposeSession: s.disposeSession,
		renameSession: s.renameSession,
		pending: s.pendingSessions,
		pendingLabel: s.pendingLabel,
		addWorkspace: s.addWorkspace,
	})));
	const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
	const [pickerOpen, setPickerOpen] = useState(false);

	const cwdInUse = defaultCwd;

	const toggleCollapsed = (cwd: string) => {
		setCollapsed((prev) => {
			const next = new Set(prev);
			if (next.has(cwd)) next.delete(cwd);
			else next.add(cwd);
			return next;
		});
	};

	// Group sessions by cwd, building collapsed workspace sections.
	// Workspaces with active sessions sort first. Empty workspaces
	// (from the store's workspace registry) are included so newly
	// added workspaces appear immediately even without sessions.
	const workspaceGroups = useMemo(() => {
		const liveSessions = Object.values(sessionsById);
		// Start from registered workspaces so empty ones show up.
		const cwds = new Set(workspaces.map((w) => w.cwd).filter((c) => !c.includes("routine-runs/")));
		for (const s of liveSessions) {
			if (!s.cwd.includes("routine-runs/")) cwds.add(s.cwd);
		}
		for (const s of sessions) {
			if (!s.cwd.includes("routine-runs/")) cwds.add(s.cwd);
		}

		const groups = Array.from(cwds).map((cwd) => {
			const live = liveSessions.filter((s) => s.cwd === cwd);
			const persisted = sessions.filter((s) => s.cwd === cwd && !sessionsById[s.id]);
			return { cwd, live, persisted, total: live.length + persisted.length };
		});

		// Active-session workspaces first, then alphabetically.
		groups.sort((a, b) => {
			const aActive = activeId && a.live.some((s) => s.sessionId === activeId);
			const bActive = activeId && b.live.some((s) => s.sessionId === activeId);
			if (aActive !== bActive) return aActive ? -1 : 1;
			return a.cwd.localeCompare(b.cwd);
		});

		return groups;
	}, [workspaces, sessionsById, sessions, activeId]);

	async function handleNew(cwd: string): Promise<void> {
		try {
			await createSession({ cwd });
		} catch (err) {
			console.error(err);
			alert(`Failed to create session: ${String(err)}`);
		}
	}

	async function handleResume(p: string): Promise<void> {
		try {
			await createSession({ cwd: cwdInUse, resumeFromPath: p });
		} catch (err) {
			console.error(err);
			alert(`Failed to resume: ${String(err)}`);
		}
	}

	async function handleDelete(id: string, sessionPath: string): Promise<void> {
		if (!confirm("Delete this session?")) return;
		try {
			await disposeSession(id, sessionPath);
			void refreshSessions(undefined);
		} catch (err) {
			console.error(err);
			alert(`Failed to delete: ${String(err)}`);
		}
	}

	async function handleRename(id: string, name: string, sessionPath?: string): Promise<void> {
		const trimmed = name.trim();
		if (!trimmed) return;
		try {
			await renameSession(id, trimmed, sessionPath);
		} catch (err) {
			console.error(err);
			alert(`Failed to rename: ${String(err)}`);
		}
	}

	const totalSessions = workspaceGroups.reduce((sum, g) => sum + g.total, 0);

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="space-y-3 px-3 py-3 border-b border-line">
				<button
					type="button"
					className="btn-primary h-8 w-full text-[13px]"
					onClick={() => void handleNew(cwdInUse)}
				>
					<Plus className="h-3.5 w-3.5" />
					New session
				</button>

				<div className="flex items-center justify-between">
					<div className="meta">Workspace</div>
					<button
						type="button"
						className="text-ink-3 hover:text-ink"
						onClick={() => void refreshWorkspaces()}
						aria-label="Refresh workspaces"
					>
						<RefreshCw className="h-3 w-3" />
					</button>
				</div>
				<div className="truncate font-mono text-2xs text-ink-3" title={cwdInUse}>
					{cwdInUse}
				</div>
				<button
					type="button"
					onClick={() => setPickerOpen(true)}
					className="text-2xs text-ink-3 hover:text-accent"
				>
					+ Add workspace
				</button>
				<FolderPickerDialog
					open={pickerOpen}
					onClose={() => setPickerOpen(false)}
					onSelect={async (path) => {
						setPickerOpen(false);
						await addWorkspace(path);
					}}
				/>
			</div>

			{pending.size > 0 ? (
				<div className="px-3 pt-3 pb-0 space-y-1">
					<div className="flex items-center gap-1.5 rounded bg-paper-3/30 px-2 py-1">
						<Loader2 className="h-3 w-3 shrink-0 animate-spin text-accent" />
						<span className="font-mono text-2xs text-ink-2">
							{pendingLabel ?? "Loading session…"}
						</span>
					</div>
				</div>
			) : null}

			<div className="flex items-center justify-between px-3 pt-3 pb-1">
				<div className="meta">Sessions · {totalSessions}</div>
				<button
					type="button"
					className="text-ink-3 hover:text-ink"
					onClick={() => void refreshSessions(undefined)}
					aria-label="Refresh sessions"
				>
					<RefreshCw className="h-3 w-3" />
				</button>
			</div>

			<div className="flex-1 overflow-y-auto px-1 pb-3 space-y-0.5 hide-scrollbar">
				{workspaceGroups.length === 0 ? (
					<div className="px-3 py-6 text-center font-mono text-2xs text-ink-3">
						No sessions yet.
					</div>
				) : (
					workspaceGroups.map((g) => {
						const isOpen = !collapsed.has(g.cwd);
						const basename = g.cwd === "/" ? "/" : (g.cwd.split("/").pop() || g.cwd);
						return (
							<div
								key={g.cwd}
								className={cn(
									"rounded border border-line/40 mb-1",
									isOpen && "border-line/50",
								)}
							>
								<div
									className={cn(
										"flex items-center px-2.5",
										isOpen
											? "bg-paper-3 border-b border-line-strong rounded-t-[inherit]"
											: "bg-paper-3/40 rounded-[inherit]",
									)}
								>
									<button
										type="button"
										onClick={() => toggleCollapsed(g.cwd)}
										className="flex flex-1 items-center gap-1.5 py-2 text-left transition-colors"
									>
										{isOpen ? (
											<ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-3" />
										) : (
											<ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-3" />
										)}
										<span className="flex-1 truncate font-mono text-[15px] font-medium text-ink">
											{basename}
										</span>
									</button>
									<span className="shrink-0 font-mono text-2xs text-ink-3 tabular-nums mr-1">
										{g.live.length}/{g.total}
									</span>
									<button
										type="button"
										onClick={(e) => { e.stopPropagation(); void handleNew(g.cwd); }}
										className="shrink-0 mr-1 rounded p-0.5 text-ink-3 hover:text-accent hover:bg-paper-3/50 transition-colors"
										title={`New session in ${basename}`}
										aria-label={`New session in ${basename}`}
									>
										<Plus className="h-3.5 w-3.5" />
									</button>
								</div>
								{isOpen ? (
									<div>
										<div className="px-2.5 pb-0.5 font-mono text-[10px] text-ink-4 truncate" title={g.cwd}>
											{g.cwd}
										</div>
										<div className="pl-2.5 pr-1 pb-1">
											{g.live.map((s) => (
												<SessionRow
													key={s.sessionId}
													title={s.sessionName || formatSessionId(s.sessionId)}
													subtitle={shortPath(s.cwd, 30)}
													active={s.sessionId === activeId}
													live
													planMode={s.planMode?.enabled === true}
													onClick={() => selectSession(s.sessionId)}
													onDelete={() => void handleDelete(s.sessionId, "")}
													onRename={(name) => void handleRename(s.sessionId, name)}
												/>
											))}
											{g.persisted.map((s) => (
												<SessionRow
													key={s.id}
													sessionId={s.id}
													sessionPath={s.path}
													title={s.title || formatSessionId(s.id)}
													subtitle={`${shortPath(s.cwd, 26)} · ${s.messageCount}m`}
													meta={formatRelative(s.updatedAt || s.createdAt)}
													onClick={() => void handleResume(s.path)}
													onDelete={() => void handleDelete(s.id, s.path)}
													onRename={(name) => void handleRename(s.id, name, s.path)}
												/>
											))}
											{g.live.length === 0 && g.persisted.length === 0 ? (
												<div className="px-2 py-1 font-mono text-2xs text-ink-4">empty</div>
											) : null}
										</div>
									</div>
								) : null}
							</div>
						);
					})
				)}
			</div>
		</div>
	);
}

/* ─── Context Menu ──────────────────────────────────────────────────────── */

interface CtxMenuState {
	x: number;
	y: number;
	sessionId: string;
	sessionPath: string;
	title: string;
	live: boolean;
}

function SessionRow({
	title,
	subtitle,
	meta,
	active,
	live,
	planMode,
	onClick,
	onDelete,
	onRename,
	sessionId,
	sessionPath,
}: {
	title: string;
	subtitle?: string;
	meta?: string;
	active?: boolean;
	live?: boolean;
	planMode?: boolean;
	onClick: () => void;
	onDelete?: () => void;
	onRename?: (name: string) => void;
	sessionId?: string;
	sessionPath?: string;
}) {
	const [ctxMenu, setCtxMenu] = useState<CtxMenuState | null>(null);
	const [renaming, setRenaming] = useState(false);
	const [draft, setDraft] = useState(title);
	const renameRef = useRef<HTMLInputElement>(null);
	const ctxRef = useRef<HTMLDivElement>(null);

	// Close context menu on outside click / Escape
	useEffect(() => {
		if (!ctxMenu) return;
		function onDown(e: MouseEvent) {
			if (ctxRef.current && !ctxRef.current.contains(e.target as Node)) setCtxMenu(null);
		}
		function onKey(e: KeyboardEvent) {
			if (e.key === "Escape") setCtxMenu(null);
		}
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [ctxMenu]);

	// Auto-focus rename input
	useEffect(() => {
		if (renaming && renameRef.current) {
			renameRef.current.focus();
			renameRef.current.select();
		}
	}, [renaming]);

	const handleContextMenu = useCallback(
		(e: React.MouseEvent) => {
			if (!onDelete && !onRename) return;
			e.preventDefault();
			e.stopPropagation();
			setCtxMenu({
				x: e.clientX,
				y: e.clientY,
				sessionId: sessionId ?? "",
				sessionPath: sessionPath ?? "",
				title,
				live: !!live,
			});
		},
		[onDelete, onRename, sessionId, sessionPath, title, live],
	);

	function commitRename() {
		const trimmed = draft.trim();
		if (trimmed && trimmed !== title && onRename) {
			onRename(trimmed);
		}
		setRenaming(false);
		setCtxMenu(null);
	}

	function cancelRename() {
		setDraft(title);
		setRenaming(false);
		setCtxMenu(null);
	}

	if (renaming) {
		return (
			<div className="w-full rounded-md px-2 py-1.5 text-[13px]">
				<div className="flex items-center gap-1">
					{live ? (
						<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="live" />
					) : (
						<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" />
					)}
					<input
						ref={renameRef}
						value={draft}
						onChange={(e) => setDraft(e.target.value)}
						onBlur={commitRename}
						onKeyDown={(e) => {
							if (e.key === "Enter") { e.preventDefault(); commitRename(); }
							if (e.key === "Escape") cancelRename();
						}}
						className="field h-6 flex-1 px-1 text-[13px]"
					/>
					<button
						type="button"
						onClick={commitRename}
						className="shrink-0 text-ink-3 hover:text-success transition-colors"
						aria-label="Confirm rename"
					>
						<Check className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						onClick={cancelRename}
						className="shrink-0 text-ink-3 hover:text-danger transition-colors"
						aria-label="Cancel rename"
					>
						<X className="h-3.5 w-3.5" />
					</button>
				</div>
			</div>
		);
	}

	return (
		<>
			<button
				type="button"
				onClick={onClick}
				onContextMenu={handleContextMenu}
				className={cn(
					"group block w-full rounded-md px-2 py-1.5 text-left text-[13px] transition-colors",
					active ? "bg-paper-3/60 text-ink" : "text-ink-2 hover:bg-paper-3/30",
				)}
			>
				<div className="flex items-center gap-1.5">
					{live ? (
						<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="live" />
					) : (
						<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" />
					)}
					<span className="truncate">{title}</span>
					{planMode ? (
						<span
							className="ml-auto shrink-0 rounded border border-thinking/40 bg-thinking/10 px-1 py-px font-mono text-[10px] uppercase tracking-meta text-thinking"
							title="Plan mode active"
						>
							plan
						</span>
					) : null}
				</div>
				{subtitle ? (
					<div className="mt-0.5 truncate pl-3 font-mono text-2xs text-ink-3">
						{subtitle}
					</div>
				) : null}
				{meta ? (
					<div className="truncate pl-3 font-mono text-2xs text-ink-4">{meta}</div>
				) : null}
			</button>

			{ctxMenu ? (
				<SessionContextMenu
					ref={ctxRef}
					ctx={ctxMenu}
					onRename={() => {
						setDraft(title);
						setRenaming(true);
						setCtxMenu(null);
					}}
					onDelete={() => {
						setCtxMenu(null);
						onDelete?.();
					}}
					onClose={() => setCtxMenu(null)}
				/>
			) : null}
		</>
	);
}

/* ─── Context Menu Portal ────────────────────────────────────────────────── */

const SessionContextMenu = React.forwardRef<
	HTMLDivElement,
	{
		ctx: CtxMenuState;
		onRename: () => void;
		onDelete: () => void;
		onClose: () => void;
	}
>(function SessionContextMenu({ ctx, onRename, onDelete, onClose }, ref) {
	// Position the menu; clamp so it doesn't overflow the viewport.
	const [pos, setPos] = useState({ x: ctx.x, y: ctx.y });
	const innerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const el = innerRef.current;
		if (!el) return;
		const rect = el.getBoundingClientRect();
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		let x = ctx.x;
		let y = ctx.y;
		if (x + rect.width > vw - 8) x = vw - rect.width - 8;
		if (y + rect.height > vh - 8) y = vh - rect.height - 8;
		if (x < 4) x = 4;
		if (y < 4) y = 4;
		setPos({ x, y });
	}, [ctx.x, ctx.y]);

	return ReactDOM.createPortal(
		<div
			ref={(node) => {
				// Merge refs
				(innerRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
				if (typeof ref === "function") ref(node);
				else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
			}}
			className="fixed z-50 min-w-[140px] rounded-md border border-line bg-paper-2 py-1 shadow-[0_8px_24px_-8px_rgba(26,24,20,0.25)]"
			style={{ left: pos.x, top: pos.y }}
		>
			<button
				type="button"
				className="flex w-full items-center gap-2 px-3 py-1.5 text-[13px] text-ink-2 hover:bg-paper-3 transition-colors"
				onClick={onRename}
			>
				<Pencil className="h-3 w-3" />
				Rename
			</button>
			<button
				type="button"
				className="flex w-full items-center gap-2 px-3 py-1.5 text-[13px] text-danger rounded-b-md bg-danger/5 hover:bg-danger/15 transition-colors"
				onClick={onDelete}
			>
				<Trash2 className="h-3 w-3" />
				Delete
			</button>
		</div>,
		document.body,
	);
});

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function formatSessionId(id: string): string {
	if (id.length <= 8) return id;
	return `${id.slice(0, 4)}…${id.slice(-4)}`;
}

const RELATIVE_THRESHOLDS: Array<[number, string]> = [
	[60_000, "just now"],
	[3_600_000, "m"],
	[86_400_000, "h"],
	[2_592_000_000, "d"],
];

function formatRelative(ts: string): string {
	if (!ts) return "";
	const d = new Date(ts);
	if (Number.isNaN(d.getTime())) return ts;
	const diff = Date.now() - d.getTime();
	if (diff < 0) return d.toLocaleDateString();
	const first = RELATIVE_THRESHOLDS[0];
	if (!first || diff < first[0]) return "just now";
	for (let i = 1; i < RELATIVE_THRESHOLDS.length; i++) {
		const cur = RELATIVE_THRESHOLDS[i];
		const prev = RELATIVE_THRESHOLDS[i - 1];
		if (!cur || !prev) continue;
		if (diff < cur[0]) return `${Math.floor(diff / prev[0])}${cur[1]} ago`;
	}
	return d.toLocaleDateString();
}
