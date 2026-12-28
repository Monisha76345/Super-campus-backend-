import { ChatParticipant } from "../entity/chat-participant.model";

export function groupParticipantsByThreadId(participants: ChatParticipant[]): Map<string, ChatParticipant[]> {
  const byThread = new Map<string, ChatParticipant[]>();
  for (const participant of participants) {
    const list = byThread.get(participant.threadId);
    if (list) list.push(participant);
    else byThread.set(participant.threadId, [participant]);
  }
  return byThread;
}
