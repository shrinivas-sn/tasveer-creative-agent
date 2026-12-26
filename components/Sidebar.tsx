import type { ChatSummary } from "@/lib/history";

type Props = {
  chats: ChatSummary[];
  current?: string;
  open: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
};

export function Sidebar({ chats, current, open, onNew, onOpen, onDelete, onClose }: Props) {
  return (
    <>
      {open && <div className="shade" onClick={onClose} />}
      <nav className={open ? "side open" : "side"} aria-label="Past chats">
        <p className="brand">Tasveer</p>
        <button className="new" onClick={onNew}>
          New chat
        </button>
        {chats.length === 0 && <p className="quiet">Your chats and their pictures will be listed here.</p>}
        <ul>
          {chats.map((chat) => (
            <li key={chat.id} className={chat.id === current ? "chat current" : "chat"}>
              <button className="chat-title" onClick={() => onOpen(chat.id)}>
                {chat.title}
              </button>
              <button className="chat-delete" aria-label={`Delete ${chat.title}`} onClick={() => onDelete(chat.id)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
