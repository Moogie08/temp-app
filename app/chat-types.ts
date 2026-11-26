export const MAX_QUESTION_LENGTH = 4000;
export const MAX_CONTEXT_LENGTH = 24_000;

export type ChatReply = {
  text: string;
  dashboardId: string | null;
  dashboardUnavailable: boolean;
};

export type ChatTurn = {
  id: string;
  question: string;
  reply: ChatReply | null;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ChatAttachment = { name: string; data: string };

export function conversationMessages(turns: ChatTurn[]): ChatMessage[] {
  const selected: ChatMessage[][] = [];
  let length = 0;
  for (let index = turns.length - 1; index >= 0; index--) {
    const turn = turns[index];
    // Failed requests are displayed in the transcript but aren't model history.
    if (!turn.reply && index !== turns.length - 1) continue;
    const pair: ChatMessage[] = [{ role: "user", content: turn.question }];
    if (turn.reply) {
      pair.push({ role: "assistant", content: turn.reply.text });
    }
    const pairLength = pair.reduce((sum, item) => sum + item.content.length, 0);
    if (length + pairLength > MAX_CONTEXT_LENGTH || selected.length >= 12) break;
    selected.unshift(pair);
    length += pairLength;
  }
  return selected.flat();
}
