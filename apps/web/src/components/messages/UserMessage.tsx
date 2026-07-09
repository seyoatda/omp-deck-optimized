import React, { useMemo, useState } from "react";
import type { UserMsg } from "@/lib/types";
import { Markdown } from "@/lib/markdown";
import { ChevronDown, ChevronUp } from "lucide-react";

/** Character threshold above which user prompts auto-collapse. */
const COLLAPSE_LEN = 400;

export const UserMessage = React.memo(function UserMessage({ msg }: { msg: UserMsg }) {
	const text = msg.text ?? "";
	const isLong = text.length > COLLAPSE_LEN;
	const [collapsed, setCollapsed] = useState(isLong);

	const displayText = useMemo(() => {
		if (!collapsed || !isLong) return text;
		return text.slice(0, COLLAPSE_LEN) + "…";
	}, [text, collapsed, isLong]);

	return (
		<div
			id={`msg-${msg.id}`}
			className="rounded-lg bg-paper-3/65 px-3 py-2.5 space-y-1.5 border-l-2 border-accent/15 border-y border-r border-line/30"
		>
			<div className="meta">
				you
				{msg.synthetic ? <span className="ml-1.5 text-thinking">· synthetic</span> : null}
			</div>
			{msg.images && msg.images.length > 0 ? (
				<div className="flex flex-wrap gap-1.5">
					{msg.images.map((img, i) => (
						<img
							key={i}
							src={`data:${img.mimeType};base64,${img.data}`}
							alt={`pasted ${i + 1}`}
							className="h-28 w-28 rounded border border-line object-cover"
						/>
					))}
				</div>
			) : null}
			{text ? <Markdown>{displayText}</Markdown> : null}
			{isLong ? (
				<button
					type="button"
					onClick={() => setCollapsed((v) => !v)}
					className="flex items-center gap-1 text-2xs font-mono uppercase tracking-meta text-ink-3 hover:text-accent transition-colors"
				>
					{collapsed ? (
						<>
							<ChevronDown className="h-3 w-3" />
							Show all
						</>
					) : (
						<>
							<ChevronUp className="h-3 w-3" />
							Collapse
						</>
					)}
				</button>
			) : null}
		</div>
	);
});
