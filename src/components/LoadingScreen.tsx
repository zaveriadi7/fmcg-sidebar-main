"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface LoadingScreenProps {
  purpose: string;
  data: string;
  dataSource: 'google-docs' | 'text-input' | 'file-upload';
  dataUrl?: string;
  onComplete: () => void;
}

type LoadingStage = "chunking" | "embedding" | "uploading" | "indexing" | "complete";

export default function LoadingScreen({ purpose, data, dataSource, dataUrl, onComplete }: LoadingScreenProps) {
  const [currentStage, setCurrentStage] = useState<LoadingStage>("chunking");
  const [progress, setProgress] = useState(0);
  const [stageProgress, setStageProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stages = [
    { 
      key: "chunking" as LoadingStage, 
      title: "Processing Content", 
      description: "Analyzing and parsing your uploaded data",
      duration: 2000,
      icon: "📄",
      color: "from-blue-500 to-purple-500"
    },
    { 
      key: "embedding" as LoadingStage, 
      title: "Creating Embeddings", 
      description: "Converting text into semantic vector representations",
      duration: 3000,
      icon: "🧠",
      color: "from-purple-500 to-pink-500"
    },
    { 
      key: "uploading" as LoadingStage, 
      title: "Storing Knowledge", 
      description: "Saving embeddings to vector database for retrieval",
      duration: 2500,
      icon: "💾",
      color: "from-pink-500 to-purple-500"
    },
    { 
      key: "indexing" as LoadingStage, 
      title: "Building Index", 
      description: "Optimizing search capabilities for fast retrieval",
      duration: 2000,
      icon: "🔍",
      color: "from-purple-500 to-indigo-500"
    }
  ];

  useEffect(() => {
    const setupChatbot = async () => {
      try {
        // Simulate the loading stages while actually processing
        let stageIndex = 0;
        
        const runStage = async () => {
          if (stageIndex >= stages.length) {
            setCurrentStage("complete");
            setProgress(100);
            setTimeout(onComplete, 1000);
            return;
          }

          const stage = stages[stageIndex];
          setCurrentStage(stage.key);
          setStageProgress(0);

          // Animate stage progress
          const progressInterval = 50;
          const progressIncrement = 100 / (stage.duration / progressInterval);
          
          const progressTimer = setInterval(() => {
            setStageProgress(prev => {
              const newProgress = prev + progressIncrement;
              if (newProgress >= 100) {
                clearInterval(progressTimer);
                return 100;
              }
              return newProgress;
            });
          }, progressInterval);

          // Move to next stage
          setTimeout(() => {
            clearInterval(progressTimer);
            setProgress((stageIndex + 1) * 25);
            stageIndex++;
            runStage();
          }, stage.duration);
        };

        // Start the visual stages
        runStage();

        // Actually call the setup API
        const response = await fetch("/api/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            purpose,
            data,
            dataSource,
            dataUrl
          }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Setup failed");
        }

        const result = await response.json();
        console.log("Setup completed:", result);

      } catch (err) {
        console.error("Setup error:", err);
        setError(err instanceof Error ? err.message : "Setup failed");
      }
    };

    setupChatbot();
  }, []);

  const currentStageData = stages.find(s => s.key === currentStage);

  return (
    <motion.div 
      className="h-full bg-gradient-to-br from-purple-50 via-white to-purple-100 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      <motion.div 
        className="w-full max-w-md bg-white/90 backdrop-blur-lg rounded-3xl shadow-2xl p-6 border border-purple-200/50 relative overflow-hidden"
        initial={{ y: 50, opacity: 0, scale: 0.9 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ 
          duration: 0.8, 
          delay: 0.2,
          type: "spring",
          damping: 20,
          stiffness: 100
        }}
      >
        {/* Animated background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-pink-500/5 to-indigo-500/10 rounded-3xl animate-pulse" />
        
        {/* Floating particles */}
        <div className="absolute inset-0 overflow-hidden rounded-3xl">
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              className={`absolute rounded-full ${
                i % 3 === 0 ? 'w-2 h-2 bg-purple-400/60' :
                i % 3 === 1 ? 'w-3 h-3 bg-pink-400/40' :
                'w-1.5 h-1.5 bg-indigo-400/50'
              }`}
              animate={{
                x: [0, Math.random() * 100 - 50, 0],
                y: [0, Math.random() * -80 - 40, 0],
                opacity: [0, 1, 0],
                scale: [0.5, 1.2, 0.5],
              }}
              transition={{
                duration: 3 + i * 0.5,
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
        <div className="text-center mb-6 relative z-10">
          <motion.div
            className="text-5xl mb-4"
            animate={{ 
              rotate: [0, 360],
              scale: [1, 1.2, 1],
              y: [0, -5, 0]
            }}
            transition={{ 
              rotate: { duration: 3, repeat: Infinity, ease: "linear" },
              scale: { duration: 2, repeat: Infinity, ease: "easeInOut" },
              y: { duration: 2, repeat: Infinity, ease: "easeInOut" }
            }}
          >
            🤖
          </motion.div>
          <motion.h1 
            className="text-2xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-indigo-600 bg-clip-text text-transparent mb-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            Setting Up Your Chatbot
          </motion.h1>
          <motion.p 
            className="text-gray-600 text-sm"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
          >
            Preparing your <span className="font-semibold text-purple-600">{purpose}</span> assistant
          </motion.p>
        </div>

        {/* Overall Progress */}
        <div className="mb-6 relative z-10">
          <div className="flex justify-between items-center mb-3">
            <motion.span 
              className="text-sm font-semibold text-gray-700"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.8 }}
            >
              Overall Progress
            </motion.span>
            <motion.span 
              className="text-sm font-bold text-purple-600"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.8 }}
            >
              {Math.round(progress)}%
            </motion.span>
          </div>
          <div className="w-full bg-gray-200/50 rounded-full h-3 overflow-hidden shadow-inner">
            <motion.div
              className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 rounded-full relative"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            >
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: ["-100%", "100%"] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              />
            </motion.div>
          </div>
        </div>

        {/* Current Stage */}
        <AnimatePresence mode="wait">
          {currentStageData && (
            <motion.div
              key={currentStage}
              initial={{ opacity: 0, y: 30, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -30, scale: 0.8 }}
              transition={{ 
                duration: 0.6,
                type: "spring",
                damping: 15,
                stiffness: 200
              }}
              className="text-center relative z-10"
            >
              <motion.div
                className={`text-4xl mb-4 p-4 rounded-full bg-gradient-to-r ${currentStageData.color} bg-opacity-20 inline-block`}
                animate={{ 
                  scale: [1, 1.3, 1],
                  rotate: [0, 10, -10, 0],
                  opacity: [0.8, 1, 0.8]
                }}
                transition={{ 
                  duration: 2, 
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              >
                {currentStageData.icon}
              </motion.div>
              
              <motion.h3 
                className="text-lg font-bold text-gray-800 mb-2"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                {currentStageData.title}
              </motion.h3>
              
              <motion.p 
                className="text-gray-600 mb-4 text-sm"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
              >
                {currentStageData.description}
              </motion.p>

              {/* Stage Progress */}
              <div className="w-full bg-gray-200/50 rounded-full h-2 overflow-hidden shadow-inner">
                <motion.div
                  className={`h-full bg-gradient-to-r ${currentStageData.color} rounded-full relative`}
                  initial={{ width: 0 }}
                  animate={{ width: `${stageProgress}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                >
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                    animate={{ x: ["-100%", "100%"] }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading Animation */}
        <div className="flex justify-center mt-8">
          <motion.div
            className="flex space-x-2"
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={i}
                className="w-3 h-3 bg-purple-500 rounded-full"
                animate={{
                  scale: [1, 1.5, 1],
                  opacity: [0.5, 1, 0.5]
                }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  delay: i * 0.2
                }}
              />
            ))}
          </motion.div>
        </div>

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-center mt-6"
          >
            <div className="text-4xl mb-2">❌</div>
            <h3 className="text-xl font-semibold text-red-600 mb-2">
              Setup Failed
            </h3>
            <p className="text-gray-600 mb-4">
              {error}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
            >
              Try Again
            </button>
          </motion.div>
        )}

        {/* Completion Message */}
        {currentStage === "complete" && !error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-center mt-6"
          >
            <div className="text-4xl mb-2">✅</div>
            <h3 className="text-xl font-semibold text-green-600 mb-2">
              Setup Complete!
            </h3>
            <p className="text-gray-600">
              Your chatbot is ready to answer questions about your data
            </p>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}
