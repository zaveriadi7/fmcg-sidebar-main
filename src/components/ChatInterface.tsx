"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ChatInterfaceProps {
  purpose: string;
  onReset: () => void;
}

type Message = { 
  role: "user" | "assistant"; 
  content: string; 
  timestamp: Date;
  interrupted?: boolean;
};

type LoadingStage = "thinking" | "searching" | "generating" | "complete";
type VoiceState = "idle" | "listening" | "processing" | "error";

// TypeScript declarations for Speech Recognition API
declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
  length: number;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent {
  error: string;
  message: string;
}

export default function ChatInterface({ purpose, onReset }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([
            { 
              role: "assistant", 
              content: `Hello! I'm your ${purpose} assistant. I can help you analyze and answer questions about your uploaded data. What would you like to know?`, 
              timestamp: new Date()
            },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>("thinking");
  const [isTyping, setIsTyping] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [isVoiceSupported, setIsVoiceSupported] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const typewriterIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  // Language options
  const languageOptions = [
    { value: "English", label: "English", code: "en" },
    { value: "Hindi", label: "हिन्दी", code: "hi" },
    { value: "Bangla", label: "বাংলা", code: "bn" },
    { value: "Marathi", label: "मराठी", code: "mr" }
  ];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle scroll detection
  useEffect(() => {
    const chatContainer = chatContainerRef.current;
    if (!chatContainer) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = chatContainer;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
      setShowScrollButton(!isNearBottom);
    };

    chatContainer.addEventListener('scroll', handleScroll);
    return () => chatContainer.removeEventListener('scroll', handleScroll);
  }, []);

  // Scroll to bottom function
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Clear database function
  const clearDatabase = async () => {
    setIsClearing(true);
    try {
      const response = await fetch("/api/clear-db", {
        method: "DELETE",
      });
      
      if (response.ok) {
        console.log("🗑️ Database cleared successfully");
        // Show a brief message to user
        setMessages(prev => [...prev, { 
          role: "assistant", 
          content: "🗑️ Database cleared. You can now upload new data.", 
          timestamp: new Date() 
        }]);
      } else {
        console.error("❌ Failed to clear database");
      }
    } catch (error) {
      console.error("❌ Error clearing database:", error);
    } finally {
      setIsClearing(false);
    }
  };

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        setIsVoiceSupported(true);
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';
        
        recognition.onstart = () => {
          setVoiceState("listening");
        };
        
        recognition.onresult = (event: SpeechRecognitionEvent) => {
          const transcript = event.results[0][0].transcript;
          setInput(transcript);
          setVoiceState("processing");
        };
        
        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          console.error('Speech recognition error:', event.error);
          setVoiceState("error");
          setTimeout(() => setVoiceState("idle"), 2000);
        };
        
        recognition.onend = () => {
          setVoiceState("idle");
        };
        
        recognitionRef.current = recognition;
      }
    }
  }, []);

  // Cleanup effect
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (typewriterIntervalRef.current) {
        clearInterval(typewriterIntervalRef.current);
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Voice recording functions
  const startVoiceRecording = () => {
    if (recognitionRef.current && voiceState === "idle") {
      try {
        recognitionRef.current.start();
      } catch (error) {
        console.error('Failed to start voice recording:', error);
        setVoiceState("error");
        setTimeout(() => setVoiceState("idle"), 2000);
      }
    }
  };

  const stopVoiceRecording = () => {
    if (recognitionRef.current && voiceState === "listening") {
      recognitionRef.current.stop();
    }
  };

  const simulateLoadingStages = async () => {
    const stages = [
      { stage: "thinking" as LoadingStage, text: "Analyzing your question...", duration: 1500 },
      { stage: "searching" as LoadingStage, text: "Searching through your data...", duration: 2000 },
      { stage: "generating" as LoadingStage, text: "Generating response...", duration: 1500 },
    ];

    for (const { stage, text, duration } of stages) {
      setLoadingStage(stage);
      await new Promise(resolve => setTimeout(resolve, duration));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || isLoading) return;

    // Abort any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (typewriterIntervalRef.current) {
      clearInterval(typewriterIntervalRef.current);
      typewriterIntervalRef.current = null;
    }

    // Reset states
    setIsTyping(false);
    setIsLoading(false);
    setLoadingStage("thinking");

    // Add user message
    setMessages(prev => [...prev, { 
      role: "user", 
      content: question, 
      timestamp: new Date() 
    }]);
    setInput("");
    setIsLoading(true);

    try {
      // Create new abort controller
      abortControllerRef.current = new AbortController();
      
      // Simulate loading stages
      await simulateLoadingStages();
      
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, language: selectedLanguage, purpose }),
        signal: abortControllerRef.current.signal,
      });
      
      if (abortControllerRef.current.signal.aborted) {
        return;
      }
      
      const data = await response.json();
      
      if (data.error === "Request aborted") {
        return;
      }
      
      const content: string = data?.answer || "I'm sorry, I couldn't process your request.";
      
      // Add assistant message with typewriter effect
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: "", 
        timestamp: new Date() 
      }]);
      setIsTyping(true);
      
      // Typewriter effect
      const words = content.split(' ');
      let currentWordIndex = 0;
      let currentText = '';
      
      typewriterIntervalRef.current = setInterval(() => {
        if (abortControllerRef.current?.signal.aborted) {
          if (typewriterIntervalRef.current) {
            clearInterval(typewriterIntervalRef.current);
            typewriterIntervalRef.current = null;
          }
          setMessages(prev => {
            const newMessages = [...prev];
            if (newMessages.length > 0) {
              newMessages[newMessages.length - 1] = {
                ...newMessages[newMessages.length - 1],
                interrupted: true
              };
            }
            return newMessages;
          });
          setIsTyping(false);
          return;
        }
        
        if (currentWordIndex < words.length) {
          currentText += (currentWordIndex > 0 ? ' ' : '') + words[currentWordIndex];
          
          setMessages(prev => {
            const newMessages = [...prev];
            if (newMessages.length > 0) {
              newMessages[newMessages.length - 1] = {
                ...newMessages[newMessages.length - 1],
                content: currentText
              };
            }
            return newMessages;
          });
          
          currentWordIndex++;
        } else {
          if (typewriterIntervalRef.current) {
            clearInterval(typewriterIntervalRef.current);
            typewriterIntervalRef.current = null;
          }
          setIsTyping(false);
        }
      }, 100);

    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: `Error: ${msg}`, 
        timestamp: new Date() 
      }]);
    } finally {
      setIsLoading(false);
      setLoadingStage("complete");
      abortControllerRef.current = null;
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <motion.div 
      className="h-full bg-gradient-to-br from-purple-50 via-white to-purple-100 flex flex-col overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      {/* Header */}
      <motion.div 
        className="bg-white/95 backdrop-blur-lg border-b border-purple-200/50 p-3 shadow-lg"
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6 }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <motion.div
              className="w-5 h-5 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-lg"
              // animate={{ 
              //   scale: [1, 1.1, 1],
              //   rotate: [0, 5, -5, 0]
              // }}
              transition={{ 
                duration: 2, 
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
            </motion.div>
            <div>
              <h1 className="text-lg font-bold text-gray-800">{purpose} Assistant</h1>
              {/* <p className="text-xs text-gray-600">Powered by AI</p> */}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <motion.div
              className="relative"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
            >
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="appearance-none bg-white/90 backdrop-blur-sm border border-purple-300 rounded-lg px-2 py-1 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 hover:bg-white pr-6"
                disabled={isLoading}
              >
                {languageOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <motion.div
                className="absolute right-1 top-1/2 transform -translate-y-1/2 pointer-events-none"
                animate={{ rotate: isLoading ? 360 : 0 }}
                transition={{ duration: 1, repeat: isLoading ? Infinity : 0 }}
              >
                🌐
              </motion.div>
            </motion.div>
            
            <button
              onClick={clearDatabase}
              disabled={isClearing}
              className="px-3 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors duration-200 font-medium text-xs disabled:opacity-50"
            >
              {isClearing ? "Clearing..." : "Clear DB"}
            </button>
            
            <button
              onClick={onReset}
              className="px-3 py-1 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg transition-colors duration-200 font-medium text-xs"
            >
              Reset
            </button>
          </div>
        </div>
      </motion.div>

      {/* Chat Messages */}
      <div 
        ref={chatContainerRef}
        className="flex-1 w-full p-3 overflow-y-auto custom-scrollbar relative" 
        style={{ maxHeight: 'calc(100vh - 140px)' }}
      >
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                transition={{ duration: 0.4 }}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} mb-3`}
              >
                <div className={`flex items-end gap-2 max-w-[90%] ${message.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                  {/* Avatar */}
                  {message.role === "assistant" && (
                    <motion.div 
                      className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center font-bold text-xs shadow-lg"
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      animate={{ 
                        boxShadow: [
                          "0 0 0 0 rgba(147, 51, 234, 0.4)",
                          "0 0 0 6px rgba(147, 51, 234, 0)",
                          "0 0 0 0 rgba(147, 51, 234, 0.4)"
                        ]
                      }}
                      transition={{ 
                        boxShadow: { duration: 2, repeat: Infinity }
                      }}
                    >
                      AI
                    </motion.div>
                  )}

                  {message.role === "user" && (
                    <motion.div 
                      className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-white flex items-center justify-center font-bold text-xs shadow-lg"
                      whileHover={{ scale: 1.1, rotate: -5 }}
                    >
                      U
                    </motion.div>
                  )}

                  {/* Message Bubble */}
                  <motion.div
                    className={`rounded-xl px-3 py-2 shadow-md ${
                      message.role === "user" 
                        ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white" 
                        : "bg-white border border-purple-200 text-gray-800"
                    }`}
                    whileHover={{ scale: 1.01, y: -1 }}
                    transition={{ type: "spring", damping: 25 }}
                  >
                    <div className="text-xs leading-relaxed">
                      {message.content}
                      {message.interrupted && (
                        <span className={`text-xs ml-1 italic ${
                          message.role === "user" ? "text-blue-100" : "text-gray-500"
                        }`}>
                          (interrupted)
                        </span>
                      )}
                      {isTyping && index === messages.length - 1 && message.role === "assistant" && !message.interrupted && (
                        <motion.span
                          className="inline-block w-0.5 h-3 bg-current ml-1"
                          animate={{ opacity: [0, 1, 0] }}
                          transition={{ duration: 0.8, repeat: Infinity }}
                        />
                      )}
                    </div>
                    <div className={`text-xs mt-1 ${
                      message.role === "user" ? "text-blue-100" : "text-gray-500"
                    }`}>
                      {formatTime(message.timestamp)}
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Loading Animation */}
          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex justify-start"
            >
              <div className="max-w-[80%] bg-white/80 backdrop-blur-sm border border-white/20 rounded-2xl px-1 py-3">
                <div className="flex items-center gap-2">
                  <motion.div
                    className="flex gap-1"
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  > <motion.div 
                  className="flex-shrink-0 w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center font-bold text-xs shadow-lg"
                  whileHover={{ scale: 1.1, rotate: 5 }}
                  animate={{ 
                    boxShadow: [
                      "0 0 0 0 rgba(147, 51, 234, 0.4)",
                      "0 0 0 6px rgba(147, 51, 234, 0)",
                      "0 0 0 0 rgba(147, 51, 234, 0.4)"
                    ]
                  }}
                  transition={{ 
                    boxShadow: { duration: 2, repeat: Infinity }
                  }}
                >
                  AI
                </motion.div>
                    {loadingStage === "thinking" && (
                      <motion.div
                        className="flex items-center gap-2"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <motion.div
                          className="w-2 h-2 bg-purple-500 rounded-full"
                          animate={{ scale: [1, 1.5, 1] }}
                          transition={{ duration: 0.8, repeat: Infinity }}
                        />
                        <span>Analyzing your question...</span>
                      </motion.div>
                    )}
                    {loadingStage === "searching" && (
                      <motion.div
                        className="flex items-center gap-2"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <motion.div
                          className="w-2 h-2 bg-pink-500 rounded-full"
                          animate={{ scale: [1, 1.5, 1] }}
                          transition={{ duration: 0.8, repeat: Infinity }}
                        />
                        <span>Searching through your data...</span>
                      </motion.div>
                    )}
                    {loadingStage === "generating" && (
                      <motion.div
                        className="flex items-center gap-2"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <motion.div
                          className="w-2 h-2 bg-blue-500 rounded-full"
                          animate={{ scale: [1, 1.5, 1] }}
                          transition={{ duration: 0.8, repeat: Infinity }}
                        />
                        <span>Generating response...</span>
                      </motion.div>
                    )}
                  </motion.div>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={chatEndRef} />
        </div>
        
        {/* Scroll to Bottom Button */}
        {showScrollButton && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={scrollToBottom}
            className="absolute bottom-4 right-4 w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 flex items-center justify-center z-10"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            <motion.div
              animate={{ y: [0, -1, 0] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="text-sm"
            >
              ↓
            </motion.div>
          </motion.button>
        )}
      </div>

      {/* Input Form */}
      <motion.div 
        className="bg-white/95 backdrop-blur-lg border-t border-purple-200/50 p-3 shadow-lg"
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <form onSubmit={handleSubmit} className="flex gap-2">
          <motion.input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything about your data or speak your question..."
            className="flex-1 px-3 py-2 rounded-lg border border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 disabled:opacity-60 shadow-sm text-sm"
            disabled={isLoading}
            whileFocus={{ scale: 1.01 }}
          />
            
            {/* Voice Recording Button */}
            {isVoiceSupported ? (
              <motion.button
                type="button"
                onClick={voiceState === "listening" ? stopVoiceRecording : startVoiceRecording}
                disabled={isLoading || voiceState === "processing"}
                className={`rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 relative overflow-hidden transition-all duration-300 ${
                  voiceState === "listening" 
                    ? "bg-red-500 hover:bg-red-600" 
                    : voiceState === "error"
                    ? "bg-red-500"
                    : "bg-blue-500 hover:bg-blue-600"
                }`}
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.98 }}
                animate={voiceState === "listening" ? { scale: [1, 1.05, 1] } : {}}
                transition={{ 
                  scale: voiceState === "listening" ? { duration: 1, repeat: Infinity } : {}
                }}
              >
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  animate={{ x: ["-100%", "100%"] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                />
                <span className="relative z-10 flex items-center gap-1">
                  {voiceState === "listening" ? (
                    <>
                      <motion.div
                        className="w-1.5 h-1.5 bg-white rounded-full"
                        animate={{ opacity: [1, 0, 1] }}
                        transition={{ duration: 0.8, repeat: Infinity }}
                      />
                      Stop
                    </>
                  ) : voiceState === "processing" ? (
                    <>
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      >
                        ⏳
                      </motion.span>
                      Processing
                    </>
                  ) : voiceState === "error" ? (
                    "❌"
                  ) : (
                    "🎤"
                  )}
                </span>
              </motion.button>
            ) : (
              <motion.div
                className="rounded-lg px-3 py-2 text-xs text-gray-500 bg-gray-200 flex items-center gap-1"
                title="Voice input not supported in this browser"
              >
                🎤
                <span className="text-xs">Not supported</span>
              </motion.div>
            )}
            
            <motion.button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold rounded-lg hover:from-purple-600 hover:to-pink-600 disabled:opacity-90 transition-all duration-300 shadow-lg hover:shadow-xl text-xs"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: ["-100%", "100%"] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              />
              <span className="relative z-10">
                {isLoading ? (
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  >
                    ⏳
                  </motion.span>
                ) : (
                  "Send"
                )}
              </span>
            </motion.button>
          </form>
      </motion.div>
    </motion.div>
  );
}
