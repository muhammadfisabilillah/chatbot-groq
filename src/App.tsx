import { useState } from "react";
import type { Message } from "./types/Message";
import { sendMessage } from "./services/groqService";
import chatbotConfig from "./config/chatbotConfig";
import ChatWindow from "./components/ChatWindow";
import ChatInput from "./components/ChatInput";
import "./App.css";

function App() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "model", content: chatbotConfig.welcomeMessage },
  ]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async (userMessage: string) => {
    const newUserMessage: Message = { role: "user", content: userMessage };
    setMessages((prev) => [...prev, newUserMessage]);
    setIsLoading(true);

    try {
      const aiResponse = await sendMessage(userMessage, messages);
      const newAiMessage: Message = { role: "model", content: aiResponse };
      setMessages((prev) => [...prev, newAiMessage]);
    } catch (error) {
      const errorMessage: Message = {
        role: "model",
        content:
          error instanceof Error
            ? `Error: ${error.message}`
            : "Terjadi kesalahan yang tidak diketahui.",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app">
      <div className="chat-container">
        <div className="chat-header">
          <h1>{chatbotConfig.botName}</h1>
        </div>
        <ChatWindow
          messages={messages}
          botName={chatbotConfig.botName}
          isLoading={isLoading}
        />
        <ChatInput onSend={handleSend} disabled={isLoading} />
      </div>
    </div>
  );
}

export default App;