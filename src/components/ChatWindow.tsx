import type { Message } from "../types/Message";
import "../App.css";

interface ChatWindowProps {
  messages: Message[];
  botName: string;
  isLoading: boolean;
}

export default function ChatWindow({
  messages,
  botName,
  isLoading,
}: ChatWindowProps) {
  return (
    <div className="chat-window">
      {messages.map((msg, index) => (
        <div
          key={index}
          className={`message ${msg.role === "user" ? "user" : "bot"}`}
        >
          <div className="message-header">
            {msg.role === "user" ? "Anda" : botName}
          </div>
          <div className="message-content">{msg.content}</div>
        </div>
      ))}
      {isLoading && (
        <div className="message bot">
          <div className="message-header">{botName}</div>
          <div className="message-content loading">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      )}
    </div>
  );
}