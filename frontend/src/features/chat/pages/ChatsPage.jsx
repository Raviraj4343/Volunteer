import { useParams } from "react-router";
import { MessageCircle } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { cn } from "@/lib/utils";
import { ChatList } from "../components/ChatList";
import { ChatRoom } from "../components/ChatRoom";

/**
 * /chats           → list of my mission chats
 * /chats/:missionId → that chat
 * Desktop shows both side by side; mobile shows one at a time.
 */
export function ChatsPage() {
  const { missionId } = useParams();

  return (
    <div className="flex h-[calc(100dvh-4.5rem-env(safe-area-inset-bottom))] lg:h-dvh">
      <aside
        className={cn(
          "w-full shrink-0 overflow-y-auto border-r px-2 pt-6 pb-6 sm:px-4 lg:block lg:w-[360px] lg:pt-10",
          missionId && "hidden"
        )}
      >
        <PageHeader title="Chats" subtitle="One group chat per mission" className="px-2" />
        <ChatList />
      </aside>

      <section className={cn("min-w-0 flex-1", missionId ? "flex flex-col" : "hidden lg:flex lg:flex-col")}>
        {missionId ? (
          <ChatRoom key={missionId} missionId={missionId} />
        ) : (
          <EmptyState
            icon={MessageCircle}
            title="Pick a chat"
            description="Choose a mission on the left to talk to its crew."
            className="m-auto"
          />
        )}
      </section>
    </div>
  );
}
