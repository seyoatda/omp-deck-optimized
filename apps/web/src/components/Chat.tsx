import { useCallback, useEffect, useRef, useState } from "react";
import { useStore, selectActiveSession } from "@/lib/store";
import { ChatHeader } from "./chat/ChatHeader";
import { SessionPicker } from "./chat/SessionPicker";
import { UserMessage } from "./messages/UserMessage";
import { AssistantMessage } from "./messages/AssistantMessage";
import { Notice } from "./messages/Notice";
import { CompactionLine } from "./messages/CompactionLine";
import { TtsrLine } from "./messages/TtsrLine";
import { IrcLine } from "./messages/IrcLine";
import { QueuedMessage } from "./messages/QueuedMessage";
import { PlanApproval } from "./messages/PlanApproval";
import { ArrowDown } from "lucide-react";

export function Chat() {
	const session = useStore(selectActiveSession);
	const scrollRef = useRef<HTMLDivElement>(null);
	const stickyRef = useRef(true);
	const [showScrollBtn, setShowScrollBtn] = useState(false);

	const messages = session?.messages ?? [];
	const toolCalls = session?.toolCalls ?? {};
	const queuedPrompts = session?.queuedPrompts ?? [];

	useEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		if (stickyRef.current) {
			el.scrollTop = el.scrollHeight;
		}
	}, [messages, toolCalls, queuedPrompts]);

	const handleScroll = useCallback(() => {
		const el = scrollRef.current;
		if (!el) return;
		const fromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
		stickyRef.current = fromBottom < 100;
		// Show the button when scrolled up more than one viewport height
		setShowScrollBtn(fromBottom > el.clientHeight);
	}, []);

	const scrollToBottom = useCallback(() => {
		const el = scrollRef.current;
		if (!el) return;
		el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
	}, []);

	// No active session — show the picker as the main pane instead of a
	// dead-end "go to sidebar" message.
	if (!session) {
		return <SessionPicker />;
	}

	return (
		<div className="flex h-full min-h-0 flex-col">
			<ChatHeader />
			<div className="relative flex-1 min-h-0">
				<div ref={scrollRef} onScroll={handleScroll} className="h-full overflow-y-auto">
					<div className="mx-auto flex max-w-[760px] flex-col gap-7 px-6 py-10">
						{messages.length === 0 ? (
							<div className="text-center font-mono text-2xs uppercase tracking-meta text-ink-3">
								Empty session — send a prompt below.
							</div>
						) : null}

						{messages.map((m) => {
							switch (m.role) {
								case "user":
									return <UserMessage key={m.id} msg={m} />;
								case "assistant":
									return <AssistantMessage key={m.id} msg={m} toolCalls={toolCalls} />;
								case "notice":
									return <Notice key={m.id} msg={m} />;
								case "compaction":
									return <CompactionLine key={m.id} msg={m} />;
								case "ttsr":
									return <TtsrLine key={m.id} msg={m} />;
								case "irc":
									return <IrcLine key={m.id} msg={m} />;
								default:
									return null;
							}
						})}

						{queuedPrompts.map((q) => (
							<QueuedMessage key={q.id} msg={q} />
						))}
						{session.pendingPlanApproval ? (
							<PlanApproval session={session} />
						) : null}
					</div>
				</div>
				{showScrollBtn ? (
					<button
						type="button"
						onClick={scrollToBottom}
						className="absolute right-4 bottom-4 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-paper-2 text-ink-2 shadow-[0_2px_8px_-2px_rgba(26,24,20,0.2)] hover:bg-paper-3 hover:text-ink transition-colors"
						aria-label="Scroll to bottom"
						title="Scroll to bottom"
					>
						<ArrowDown className="h-4 w-4" />
					</button>
				) : null}
			</div>
		</div>
	);
}
