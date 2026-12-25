export type ChatMessage = {
  id: number;
  sender_id: string;
  client_id: string;
  body: string;
  sent_at: string;
  read_at: string | null;
};

/** What the browser and the server read of a message. */
export const MESSAGE_COLUMNS = "id, sender_id, client_id, body, sent_at, read_at";
export const MESSAGES_PER_PAGE = 50;
export const MESSAGE_MAX = 1000;

export type ChatListItem = {
  matchId: string;
  memberId: string;
  firstName: string;
  isVerified: boolean;
  photo: string | null;
  isNew: boolean;
  last: { body: string; at: string; isMine: boolean } | null;
  unread: number;
};
