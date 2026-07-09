import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Folder } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface DirEntry {
	name: string;
	path: string;
}

interface DirsResponse {
	path: string;
	parent: string;
	directories: DirEntry[];
}

interface FolderPickerDialogProps {
	open: boolean;
	onClose: () => void;
	onSelect: (path: string) => void;
	initialPath?: string;
}

export function FolderPickerDialog({ open, onClose, onSelect, initialPath }: FolderPickerDialogProps) {
	const [inputValue, setInputValue] = useState("");
	const [currentPath, setCurrentPath] = useState("");
	const [dirs, setDirs] = useState<DirEntry[]>([]);
	const [selectedIdx, setSelectedIdx] = useState(0);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");

	const filterSegment = useMemo(() => {
		if (!inputValue || inputValue === currentPath) return "";
		const base = currentPath.endsWith("/") ? currentPath : currentPath + "/";
		if (!inputValue.startsWith(base)) return "";
		return inputValue.slice(base.length).toLowerCase();
	}, [inputValue, currentPath]);

	const filtered = useMemo(() => {
		if (!filterSegment) return dirs;
		return dirs.filter((d) => d.name.toLowerCase().startsWith(filterSegment));
	}, [dirs, filterSegment]);

	useEffect(() => {
		setSelectedIdx(0);
	}, [filtered.length]);

	async function loadDir(dir: string) {
		setLoading(true);
		setError("");
		try {
			const data: DirsResponse = await api.listDirectories(dir);
			setCurrentPath(data.path);
			setDirs(data.directories);
			setInputValue(data.path);
		} catch (err) {
			setError(String(err));
		} finally {
			setLoading(false);
		}
	}

	function navigateTo(dir: string) {
		void loadDir(dir);
	}

	function goUp() {
		const parent = currentPath.split("/").slice(0, -1).join("/") || "/";
		void loadDir(parent);
	}

	function handleTab(e: React.KeyboardEvent) {
		if (e.key === "Tab" && filtered.length > 0) {
			e.preventDefault();
			const selected = filtered[selectedIdx];
			if (!selected) return;
			navigateTo(selected.path);
		}
	}

	function handleKeyDown(e: React.KeyboardEvent) {
		switch (e.key) {
			case "ArrowDown":
				e.preventDefault();
				setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1));
				break;
			case "ArrowUp":
				e.preventDefault();
				setSelectedIdx((i) => Math.max(i - 1, 0));
				break;
			case "Enter": {
				e.preventDefault();
				const selected = filtered[selectedIdx];
				if (!selected) {
					onSelect(currentPath);
					return;
				}
				navigateTo(selected.path);
				break;
			}
			case "Tab":
				handleTab(e);
				break;
			case "Escape":
				onClose();
				break;
		}
	}

	function handleInputChange(value: string) {
		setInputValue(value);
	}

	function handleInputBlur() {
		if (!filterSegment) {
			setInputValue(currentPath);
		}
	}

	useEffect(() => {
		if (open) {
			const start = initialPath || "/home";
			void loadDir(start);
		}
	}, [open]);

	if (!open) return null;

	return createPortal(
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30" onClick={onClose}>
			<div
				className="w-[560px] max-h-[520px] rounded-lg border border-line bg-paper shadow-xl flex flex-col"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex items-center gap-1.5 border-b border-line px-3 py-2">
					<Folder className="h-4 w-4 shrink-0 text-ink-3" />
					<input
						type="text"
						value={inputValue}
						onChange={(e) => handleInputChange(e.target.value)}
						onKeyDown={handleKeyDown}
						onBlur={handleInputBlur}
						placeholder="/path/to/project"
						className="field h-7 flex-1 px-2 font-mono text-xs"
						autoFocus
					/>
				</div>

				<div className="flex-1 overflow-y-auto px-1 py-1">
					{error ? (
						<div className="px-3 py-2 font-mono text-xs text-danger">{error}</div>
					) : loading ? (
						<div className="px-3 py-2 font-mono text-xs text-ink-3">Loading...</div>
					) : (
						<>
							{currentPath !== "/" && (
								<button
									type="button"
									onClick={goUp}
									className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-paper-3/60"
								>
									<ArrowLeft className="h-3.5 w-3.5 text-ink-3" />
									<span className="font-mono text-xs text-ink-2">.. (parent)</span>
								</button>
							)}
							{filtered.map((d, i) => (
								<button
									key={d.path}
									type="button"
									onClick={() => navigateTo(d.path)}
									className={cn(
										"flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-paper-3/60",
										i === selectedIdx && "bg-paper-3/60",
									)}
								>
									<Folder className="h-3.5 w-3.5 shrink-0 text-ink-3" />
									<span className="font-mono text-xs text-ink">{d.name}/</span>
								</button>
							))}
							{filtered.length === 0 && !loading && (
								<div className="px-3 py-2 font-mono text-xs text-ink-3">
									No subdirectories. Press Enter to select this path.
								</div>
							)}
						</>
					)}
				</div>

				<div className="flex items-center justify-between border-t border-line px-3 py-2">
					<div className="truncate font-mono text-2xs text-ink-3" title={currentPath}>
						{currentPath}
					</div>
					<div className="flex gap-1.5">
						<button type="button" onClick={onClose} className="btn-ghost h-7 px-3 text-xs">
							Cancel
						</button>
						<button
							type="button"
							onClick={() => onSelect(currentPath)}
							className="btn-primary h-7 px-3 text-xs"
						>
							Add
						</button>
					</div>
				</div>
			</div>
		</div>,
		document.body,
	);
}
