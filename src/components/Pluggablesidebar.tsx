"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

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

type Msg = { role: "user" | "assistant"; content: string; interrupted?: boolean };
type LoadingStage = "gathering" | "analyzing" | "preparing" | "complete";
type VoiceState = "idle" | "listening" | "processing" | "error";

export default function PluggableSidebar() {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Ask about inventory data or analysis." },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState<LoadingStage>("gathering");
  const [isVisible, setIsVisible] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [isVoiceSupported, setIsVoiceSupported] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  
  // Language options
  const languageOptions = [
    { value: "English", label: "English", code: "en" },
    { value: "Bangla", label: "বাংলা", code: "bn" },
    { value: "Hindi", label: "हिन्दी", code: "hi" },
    { value: "Marathi", label: "मराठी", code: "mr" }
  ];
  
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const typewriterIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    setIsVisible(true);
  }, []);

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
          setChatInput(transcript);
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Cleanup effect
  useEffect(() => {
    return () => {
      // Cleanup on unmount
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


  // Enhanced loading stages
  const simulateLoadingStages = async () => {
    const stages = [
      { stage: "gathering" as LoadingStage, text: "Gathering camera data...", duration: 1500 },
      { stage: "analyzing" as LoadingStage, text: "Analyzing footage...", duration: 2000 },
      { stage: "preparing" as LoadingStage, text: "Preparing response...", duration: 1000 },
    ];

    for (const { stage, text, duration } of stages) {
      setLoadingStage(stage);
      await new Promise(resolve => setTimeout(resolve, duration));
    }
  };

  const onSubmitChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = chatInput.trim();
    if (!question) return;

    // Abort any ongoing request and clear typewriter effect
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (typewriterIntervalRef.current) {
      clearInterval(typewriterIntervalRef.current);
      typewriterIntervalRef.current = null;
    }

    // Reset states
    setIsTyping(false);
    setIsChatLoading(false);
    setLoadingStage("gathering");

    // Keep any partial assistant message that was already typed
    // Just stop the typing animation and clear the interval

    setMessages((m) => [...m, { role: "user", content: question }]);
    setChatInput("");
    setIsChatLoading(true);

    try {
      // Create new abort controller for this request
      abortControllerRef.current = new AbortController();
      
      // Simulate loading stages
      await simulateLoadingStages();
      
      const resp = await fetch("/api/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, language: selectedLanguage }),
        signal: abortControllerRef.current.signal,
      });
      
      // Check if request was aborted
      if (abortControllerRef.current.signal.aborted) {
        return;
      }
      
      const data = await resp.json();
      
      // Check if response indicates abort
      if (data.error === "Request aborted") {
        return;
      }
      
      const content: string = data?.answer || "No answer";
      
      // Add message with typewriter effect
      setMessages((m) => [...m, { role: "assistant", content: "" }]);
      setIsTyping(true);
      
      // Start typewriter effect
      const words = content.split(' ');
      let currentWordIndex = 0;
      let currentText = '';
      
      typewriterIntervalRef.current = setInterval(() => {
        // Check if request was aborted during typing
        if (abortControllerRef.current?.signal.aborted) {
          if (typewriterIntervalRef.current) {
            clearInterval(typewriterIntervalRef.current);
            typewriterIntervalRef.current = null;
          }
          // Mark the message as interrupted and keep the partial text
          setMessages((m) => {
            const newMessages = [...m];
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
          
          // Update the last message with current text
          setMessages((m) => {
            const newMessages = [...m];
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
      }, 150); // 150ms delay between words

    } catch (err: unknown) {
      // Don't show error if request was aborted
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setMessages((m) => [...m, { role: "assistant", content: `Error: ${msg}` }]);
    } finally {
      setIsChatLoading(false);
      setLoadingStage("complete");
      // Clear the abort controller reference
      abortControllerRef.current = null;
    }
  };

  const containerVariants = {
    hidden: { x: "100%", opacity: 0 },
    visible: { 
      x: 0, 
      opacity: 1,
      transition: {
        type: "spring" as const,
        damping: 30,
        stiffness: 150,
        duration: 0.8
      }
    }
  };

  const messageVariants = {
    hidden: { opacity: 0, y: 10, scale: 0.95 },
    visible: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: {
        type: "spring" as const,
        damping: 25,
        stiffness: 200,
        duration: 0.5
      }
    },
    exit: { 
      opacity: 0, 
      y: -10, 
      scale: 0.95,
      transition: { duration: 0.2 }
    }
  };

  const typingVariants = {
    hidden: { opacity: 0, scale: 0.95 },
    visible: { 
      opacity: 1, 
      scale: 1,
      transition: {
        type: "spring" as const,
        damping: 25,
        stiffness: 250
      }
    }
  };

  const inputVariants = {
    focus: { 
      scale: 1.02,
      boxShadow: "0 0 0 3px rgba(147, 51, 234, 0.1), 0 0 20px rgba(147, 51, 234, 0.2)"
    }
  };

  return (
    <motion.aside 
      className="fixed right-0 top-0 z-50000 h-full w-full glass-container"
      initial="hidden"
      animate={isVisible ? "visible" : "hidden"}
      variants={containerVariants}
    >
      <div className="relative m-auto h-[95%] mt-5 w-full max-w-md">
        <motion.div 
          className="rounded-3xl p-6 flex flex-col h-full relative overflow-hidden glass-main"
          whileHover={{ scale: 1.005, y: -2 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
        >
          {/* Animated background gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-pink-500/5 to-blue-500/10 rounded-3xl animate-gradient-shift" />
          
          {/* Enhanced floating particles effect */}
          <div className="absolute inset-0 overflow-hidden rounded-3xl">
            {[...Array(8)].map((_, i) => (
              <motion.div
                key={i}
                className={`absolute rounded-full ${
                  i % 3 === 0 ? 'w-1 h-1 bg-purple-400/40' :
                  i % 3 === 1 ? 'w-2 h-2 bg-pink-400/30' :
                  'w-1.5 h-1.5 bg-blue-400/35'
                }`}
                animate={{
                  x: [0, Math.random() * 200 - 100, 0],
                  y: [0, Math.random() * -100 - 50, 0],
                  opacity: [0, 1, 0],
                  scale: [0.5, 1, 0.5],
                }}
                transition={{
                  duration: 4 + i * 0.3,
                  repeat: Infinity,
                  delay: i * 0.8,
                  ease: "easeInOut"
                }}
                style={{
                  left: `${Math.random() * 80 + 10}%`,
                  top: `${Math.random() * 60 + 20}%`,
                }}
              />
            ))}
          </div>

          {/* Header with enhanced animations */}
          <motion.div 
            className="mb-6 flex items-center justify-between relative z-10"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            <div className="flex items-center gap-4">
              <motion.h2 
                className="text-3xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent drop-shadow-lg"
                whileHover={{ scale: 1.02 }}
                transition={{ type: "spring", damping: 25 }}
              >
                FMCG ANALYST
              </motion.h2>
              
              {/* Language Dropdown */}
              <motion.div
                className="relative"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4, duration: 0.6 }}
              >
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="appearance-none bg-white/20 backdrop-blur-sm border border-white/30 rounded-xl px-3 py-2 text-sm font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 hover:bg-white/30 pr-8"
                  disabled={isChatLoading}
                >
                  {languageOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <motion.div
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 pointer-events-none"
                  animate={{ rotate: isChatLoading ? 360 : 0 }}
                  transition={{ duration: 1, repeat: isChatLoading ? Infinity : 0 }}
                >
                  🌐
                </motion.div>
              </motion.div>
            </div>
            
            <motion.div 
              className="w-3 h-3 bg-green-400 rounded-full shadow-lg"
              animate={{ 
                scale: [1, 1.2, 1],
                opacity: [0.7, 1, 0.7]
              }}
              transition={{ 
                duration: 2, 
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />
          </motion.div>

          {/* Chat messages with unified glass design */}
          <motion.div 
            className="flex-1 overflow-y-auto rounded-2xl p-4 flex flex-col gap-4 relative z-10 custom-scrollbar glass-chat"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.6 }}
          >
            <AnimatePresence initial={false}>
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  variants={messageVariants}
                  className={`flex items-end gap-3 ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {/* Enhanced Avatar */}
                  {m.role === "assistant" && (
                    <motion.div 
                      className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center font-bold text-sm shadow-lg"
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      animate={{ 
                        boxShadow: [
                          "0 0 0 0 rgba(147, 51, 234, 0.4)",
                          "0 0 0 10px rgba(147, 51, 234, 0)",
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

                  <motion.div
                    className={`max-w-[80%] rounded-2xl px-5 py-3 text-sm leading-relaxed ${
                      m.role === "user" ? "glass-message-user" : "glass-message-ai"
                    }`}
                    whileHover={{ scale: 1.01, y: -1 }}
                    transition={{ type: "spring", damping: 25 }}
                  >
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.1 }}
                    >
                      {m.role === "assistant" && m.content && (
                        <motion.span
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.3 }}
                        >
                          {m.content}
                          {m.interrupted && (
                            <span className="text-gray-500 text-xs ml-2 italic">
                              (interrupted)
                            </span>
                          )}
                          {isTyping && i === messages.length - 1 && !m.interrupted && (
                            <motion.span
                              className="inline-block w-0.5 h-4 bg-current ml-1"
                              animate={{ opacity: [0, 1, 0] }}
                              transition={{ duration: 0.8, repeat: Infinity }}
                            />
                          )}
                        </motion.span>
                      )}
                      {m.role === "user" && m.content}
                    </motion.div>
                  </motion.div>

                  {m.role === "user" && (
                    <motion.div 
                      className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 text-white flex items-center justify-center font-bold text-sm shadow-lg"
                      whileHover={{ scale: 1.1, rotate: -5 }}
                    >
                      U
                    </motion.div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Enhanced loading animation with stages */}
            {isChatLoading && (
              <motion.div
                initial="hidden"
                animate="visible"
                variants={typingVariants}
                className="flex items-end gap-3"
              >
                <motion.div 
                  className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center font-bold text-sm shadow-lg"
                  animate={{ 
                    rotate: 360,
                    scale: [1, 1.1, 1]
                  }}
                  transition={{ 
                    rotate: { duration: 2, repeat: Infinity, ease: "linear" },
                    scale: { duration: 1, repeat: Infinity, ease: "easeInOut" }
                  }}
                >
                  AI
                </motion.div>
                <motion.div 
                  className="max-w-[80%] rounded-2xl text-gray-800 px-5 py-3 text-sm glass-loading"
                  animate={{ opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <div className="flex items-center gap-2">
                    <motion.div
                      className="flex gap-1"
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      {loadingStage === "gathering" && (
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
                          <span>Gathering stock data...</span>
                        </motion.div>
                      )}
                      {loadingStage === "analyzing" && (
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
                          <span>Analyzing inventory...</span>
                        </motion.div>
                      )}
                      {loadingStage === "preparing" && (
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
                          <span>Preparing response...</span>
                        </motion.div>
                      )}
                    </motion.div>
                  </div>
                </motion.div>
              </motion.div>
            )}

            <div ref={chatEndRef} />
          </motion.div>

          {/* Enhanced Input with animations */}
          <motion.form 
            onSubmit={onSubmitChat} 
            className="mt-4 flex gap-3 relative z-10"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
          >
            <motion.input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about FMCG data or speak your question..."
              className="flex-1 rounded-2xl px-5 py-3 text-sm text-gray-800 placeholder:text-gray-500 focus:outline-none transition-all duration-300 disabled:opacity-60 glass-input"
              disabled={isChatLoading}
              whileFocus="focus"
              variants={inputVariants}
              animate={isChatLoading ? { opacity: 0.6 } : { opacity: 1 }}
              transition={{ duration: 0.3 }}
            />
            
            {/* Voice Recording Button */}
            {isVoiceSupported ? (
              <motion.button
                type="button"
                onClick={voiceState === "listening" ? stopVoiceRecording : startVoiceRecording}
                disabled={isChatLoading || voiceState === "processing"}
                className={`rounded-2xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 relative overflow-hidden transition-all duration-300 ${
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
                <span className="relative z-10 flex items-center gap-2">
                  {voiceState === "listening" ? (
                    <>
                      <motion.div
                        className="w-2 h-2 bg-white rounded-full"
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
                className="rounded-2xl px-4 py-3 text-sm text-gray-500 bg-gray-200 flex items-center gap-2"
                title="Voice input not supported in this browser"
              >
                🎤
                <span className="text-xs">Not supported</span>
              </motion.div>
            )}
            
            <motion.button
              type="submit"
              disabled={isChatLoading}
              className="rounded-2xl px-6 py-3 text-sm font-semibold text-white disabled:opacity-60 relative overflow-hidden glass-button"
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
            >
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: ["-100%", "100%"] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              />
              <span className="relative z-10">
                {isChatLoading ? (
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
          </motion.form>
        </motion.div>
      </div>
    </motion.aside>
  );
}
