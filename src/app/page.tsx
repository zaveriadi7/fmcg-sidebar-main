"use client";

import { useState, useEffect } from "react";
import SetupScreen from "@/components/SetupScreen";
import LoadingScreen from "@/components/LoadingScreen";
import ChatInterface from "@/components/ChatInterface";

type AppState = "setup" | "loading" | "chat";

interface ChatConfig {
  purpose: string;
  dataSource: 'google-docs' | 'text-input' | 'file-upload';
  data: string;
  dataUrl?: string;
}

export default function Page() {
  const [appState, setAppState] = useState<AppState>("setup");
  const [chatConfig, setChatConfig] = useState<ChatConfig | null>(null);

  // Clear database function (only for manual clearing)
  const clearDatabase = async () => {
    try {
      await fetch("/api/clear-db", {
        method: "DELETE",
      });
      console.log("🗑️ Database cleared manually");
    } catch (error) {
      console.error("❌ Failed to clear database:", error);
    }
  };

  const handleStartChat = (config: ChatConfig) => {
    setChatConfig(config);
    setAppState("loading");
  };

  const handleLoadingComplete = () => {
    setAppState("chat");
  };

  const handleReset = () => {
    setAppState("setup");
    clearDatabase();
    setChatConfig(null);
  };

  return (
    <div className="h-screen w-full bg-gradient-to-br from-purple-50 via-white to-purple-100 relative overflow-hidden">
      {/* Subtle background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-purple-200/20 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-200/20 rounded-full blur-3xl" />
      </div>
      
      {appState === "setup" && (
        <SetupScreen onStartChat={handleStartChat} />
      )}
      
      {appState === "loading" && chatConfig && (
        <LoadingScreen 
          purpose={chatConfig.purpose}
          data={chatConfig.data}
          dataSource={chatConfig.dataSource}
          dataUrl={chatConfig.dataUrl}
          onComplete={handleLoadingComplete} 
        />
      )}
      
      {appState === "chat" && chatConfig && (
        <ChatInterface 
          purpose={chatConfig.purpose} 
          onReset={handleReset} 
        />
      )}
    </div>
  );
}
