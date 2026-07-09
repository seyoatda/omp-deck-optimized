import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { AssistantMsg, ToolCallStream } from "@/lib/types";
import { Markdown } from "@/lib/markdown";
import { cn, formatCost, formatDurationMs, formatTokens } from "@/lib/utils";
import { ThinkingBlock } from "./ThinkingBlock";
import { ToolCallCard } from "../tools/ToolCallCard";

interface Props {
	msg: AssistantMsg;
	toolCalls: Record<string, ToolCallStream>;
}

export const AssistantMessage = React.memo(function AssistantMessage({ msg, toolCalls }: Props) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [workingCollapsed, setWorkingCollapsed] = useState(false);
	const [answerCollapsed, setAnswerCollapsed] = useState(false);
	const [headerSticky, setHeaderSticky] = useState(false);

	const workingBlocks = useMemo(
		() => msg.blocks.filter((b) => b.type === "thinking" || b.type === "redactedThinking" || b.type === "toolCall"),
		[msg.blocks],
	);
	const textBlocks = useMemo(() => msg.blocks.filter((b) => b.type === "text"), [msg.blocks]);

	const hasWorking = workingBlocks.length > 0;
	const hasAnswer = textBlocks.length > 0;
	const lastTextIdx = textBlocks.length - 1;

	useEffect(() => {
		const el = containerRef.current?.querySelector("[data-header]");
		if (!el) return;
		const observer = new IntersectionObserver(
			([e]) => { if (e) setHeaderSticky(!e.isIntersecting); },
			{ rootMargin: "-48px 0px 0px 0px", threshold: 0 },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	return (
		<div ref={containerRef} className="space-y-2">
			<div
				data-header
				className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-2xs uppercase tracking-meta text-ink-3"
			>
				<span className="text-ink-2">omp</span>
				{msg.model ? <span className="text-ink-4 normal-case tracking-normal">{msg.model}</span> : null}
				{msg.isStreaming ? <span className="text-accent">· streaming</span> : null}
				{msg.stopReason && !msg.isStreaming ? (
					<span className={msg.stopReason === "stop" ? "text-ink-4" : "text-warn"}>
						· {msg.stopReason}
					</span>
				) : null}
				{msg.usage?.totalTokens ? (
					<span className="text-ink-4">
						· {formatTokens(msg.usage.totalTokens)} tok · {formatCost(msg.usage.cost)}
					</span>
				) : null}
				{msg.durationMs ? (
					<span className="text-ink-4">· {formatDurationMs(msg.durationMs)}</span>
				) : null}
			</div>

			{headerSticky && !msg.isStreaming ? (
				<div className="sticky top-0 z-10 -mx-3 -mt-3 mb-2 flex items-center gap-2 rounded-b-md border-b border-line bg-paper-2/90 px-3 py-1.5 backdrop-blur-sm shadow-[0_1px_3px_rgba(26,24,20,0.06)]">
					<span className="font-mono text-2xs uppercase tracking-meta text-ink-2">omp</span>
					{msg.model ? <span className="font-mono text-2xs text-ink-4 normal-case">{msg.model}</span> : null}
					{msg.usage?.totalTokens ? (
						<span className="font-mono text-2xs text-ink-4">
							{formatCost(msg.usage.cost)}
						</span>
					) : null}
					<div className="flex-1" />
					{hasWorking ? (
						<button
							type="button"
							onClick={() => setWorkingCollapsed(!workingCollapsed)}
							className="font-mono text-2xs text-ink-3 hover:text-accent transition-colors"
						>
							{workingCollapsed ? `+ working (${workingBlocks.length})` : `- working`}
						</button>
					) : null}
					{hasAnswer ? (
						<button
							type="button"
							onClick={() => setAnswerCollapsed(!answerCollapsed)}
							className="font-mono text-2xs text-ink-3 hover:text-accent transition-colors ml-2"
						>
							{answerCollapsed ? "+ answer" : "- answer"}
						</button>
					) : null}
				</div>
			) : null}

			{msg.errorMessage ? (
				<div className="border-l-2 border-danger pl-3 font-mono text-xs text-danger">
					{msg.errorMessage}
				</div>
			) : null}

			{msg.blocks.length === 0 && msg.isStreaming ? (
				<div className="cursor-blink font-mono text-xs text-ink-3">…</div>
			) : null}

			{hasWorking ? (
				<div className="space-y-2">
					<button
						type="button"
						onClick={() => setWorkingCollapsed(!workingCollapsed)}
						className={cn(
							"flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left transition-colors",
							workingCollapsed
								? "bg-paper-3/50 border border-line/50"
								: "hover:text-accent",
						)}
					>
						{workingCollapsed ? (
							<ChevronRight className="h-3 w-3 shrink-0 text-ink-3" />
						) : (
							<ChevronDown className="h-3 w-3 shrink-0 text-ink-3" />
						)}
						<span className="font-mono text-2xs text-ink-3">
							Working ({workingBlocks.length})
						</span>
						{workingCollapsed ? (
							<span className="font-mono text-2xs text-ink-4 ml-1">— collapsed</span>
						) : null}
					</button>
					{!workingCollapsed ? (
						<div className="space-y-3 pl-3 border-l-2 border-line">
							{workingBlocks.map((b, i) => {
								if (b.type === "thinking") {
									return <ThinkingBlock key={i} text={b.thinking} streaming={msg.isStreaming} />;
								}
								if (b.type === "redactedThinking") {
									return <ThinkingBlock key={i} text="(redacted thinking)" streaming={false} redacted />;
								}
								if (b.type === "toolCall") {
									const stream = toolCalls[b.id];
									return (
										<ToolCallCard
											key={b.id || i}
											toolCallId={b.id}
											name={b.name}
											args={b.arguments}
											intent={b.intent}
											stream={stream}
										/>
									);
								}
								return null;
							})}
						</div>
					) : null}
				</div>
			) : null}

			{hasAnswer ? (
				<div className="space-y-2">
					<button
						type="button"
						onClick={() => setAnswerCollapsed(!answerCollapsed)}
						className={cn(
							"flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left transition-colors",
							answerCollapsed
								? "bg-paper-3/50 border border-line/50"
								: "hover:text-accent",
						)}
					>
						{answerCollapsed ? (
							<ChevronRight className="h-3 w-3 shrink-0 text-ink-3" />
						) : (
							<ChevronDown className="h-3 w-3 shrink-0 text-ink-3" />
						)}
						<span className="font-mono text-2xs text-ink-3">Answer</span>
						{answerCollapsed ? (
							<span className="font-mono text-2xs text-ink-4 ml-1">— collapsed</span>
						) : null}
					</button>
					{!answerCollapsed ? (
						<div>
							{textBlocks.map((b, i) => {
								const last = i === lastTextIdx;
								return (
									<Markdown key={i} streaming={msg.isStreaming && last}>
										{b.text}
									</Markdown>
								);
							})}
						</div>
					) : null}
				</div>
			) : null}
		</div>
	);
});
