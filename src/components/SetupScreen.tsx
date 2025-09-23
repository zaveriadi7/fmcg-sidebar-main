"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface SetupScreenProps {
  onStartChat: (config: {
    purpose: string;
    dataSource: 'google-docs' | 'text-input' | 'file-upload';
    data: string;
    dataUrl?: string;
  }) => void;
}

export default function SetupScreen({ onStartChat }: SetupScreenProps) {
  const [purpose, setPurpose] = useState("");
  const [dataSource, setDataSource] = useState<'google-docs' | 'text-input' | 'file-upload'>('text-input');
  const [data, setData] = useState("");
  const [dataUrl, setDataUrl] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      // Read file content
      const reader = new FileReader();
      reader.onload = (e) => {
        setData(e.target?.result as string);
      };
      reader.readAsText(file);
    }
  };

  const handleGoogleDocsUrl = async () => {
    if (!dataUrl) return;
    setIsLoading(true);
    try {
      // Extract document ID from Google Docs URL
      const docId = dataUrl.match(/\/d\/([a-zA-Z0-9-_]+)/)?.[1];
      if (!docId) {
        alert("Invalid Google Docs URL");
        return;
      }
      
      // Call API to fetch Google Docs content
      const response = await fetch("/api/fetch-google-docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docId, url: dataUrl }),
      });
      
      if (!response.ok) {
        throw new Error("Failed to fetch document");
      }
      
      const result = await response.json();
      
      if (result.error) {
        if (result.instructions) {
          alert(`Error: ${result.error}\n\nInstructions:\n${result.instructions.join('\n')}`);
        } else {
          alert(`Error: ${result.error}\n\nSuggestion: ${result.suggestion || 'Please try using text input instead.'}`);
        }
        return;
      }
      
      setData(result.content);
      alert(`✅ Successfully loaded ${result.length} characters from Google Docs!`);
    } catch (error) {
      console.error("Error loading Google Docs:", error);
      alert("Error loading document. Please try again or use text input instead.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartChat = () => {
    if (!purpose.trim()) {
      alert("Please enter the chatbot purpose");
      return;
    }

    if (dataSource === 'google-docs' && !dataUrl.trim()) {
      alert("Please enter a Google Docs URL");
      return;
    }

    if ((dataSource === 'text-input' || dataSource === 'file-upload') && !data.trim()) {
      alert("Please provide data content");
      return;
    }

    onStartChat({
      purpose,
      dataSource,
      data,
      dataUrl: dataSource === 'google-docs' ? dataUrl : undefined
    });
  };

  return (
    <motion.div 
      className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-purple-50 flex items-center justify-center p-4 overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      <motion.div 
        className="w-full max-w-2xl bg-white/80 backdrop-blur-sm rounded-3xl shadow-2xl p-6 border border-white/20 max-h-[90vh] overflow-y-auto"
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.2 }}
      >
        <div className="text-center mb-8">
          <motion.h1 
            className="text-4xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent mb-4"
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            Create Your AI Chatbot
          </motion.h1>
          <p className="text-gray-600 text-lg">
            Set up your intelligent assistant in just a few steps
          </p>
        </div>

        <div className="space-y-6">
          {/* Purpose Input */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              What is this chatbot for?
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g., VMS (Vendor Management System), Customer Support, Product Information..."
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300"
            />
          </motion.div>

          {/* Data Source Selection */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
          >
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Choose your data source:
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { value: 'google-docs', label: 'Google Docs', icon: '📄', desc: 'Link to Google Docs' },
                { value: 'text-input', label: 'Text Input', icon: '✍️', desc: 'Paste text directly' },
                { value: 'file-upload', label: 'File Upload', icon: '📁', desc: 'Upload text file' }
              ].map((option) => (
                <motion.button
                  key={option.value}
                  onClick={() => setDataSource(option.value as any)}
                  className={`p-4 rounded-xl border-2 transition-all duration-300 ${
                    dataSource === option.value
                      ? 'border-purple-500 bg-purple-50'
                      : 'border-gray-200 hover:border-purple-300'
                  }`}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="text-2xl mb-2">{option.icon}</div>
                  <div className="font-semibold text-gray-800">{option.label}</div>
                  <div className="text-sm text-gray-600">{option.desc}</div>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Data Input Based on Selection */}
          <AnimatePresence mode="wait">
            {dataSource === 'google-docs' && (
              <motion.div
                key="google-docs"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.4 }}
              >
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Google Docs URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={dataUrl}
                    onChange={(e) => setDataUrl(e.target.value)}
                    placeholder="https://docs.google.com/document/d/..."
                    className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300"
                  />
                  <button
                    onClick={handleGoogleDocsUrl}
                    disabled={isLoading}
                    className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 transition-all duration-300"
                  >
                    {isLoading ? 'Fetching document...' : 'Load'}
                  </button>
                </div>
              </motion.div>
            )}

            {dataSource === 'text-input' && (
              <motion.div
                key="text-input"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.4 }}
              >
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Paste your data here
                </label>
                <textarea
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  placeholder="Observation 6 (03-Aug-25, Mayur Vihar): At 'Priya General Store,' the new Haldiram's Namkeen packets are arranged in a large, colorful pyramid display near the checkout counter..."
                  rows={6}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 resize-none"
                />
              </motion.div>
            )}

            {dataSource === 'file-upload' && (
              <motion.div
                key="file-upload"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.4 }}
              >
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Upload text file
                </label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center hover:border-purple-400 transition-colors duration-300">
                  <input
                    type="file"
                    accept=".txt,.md,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <div className="text-3xl mb-2">📁</div>
                    <div className="text-gray-600">
                      {uploadedFile ? uploadedFile.name : 'Click to upload or drag and drop'}
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      Supports .txt, .md, .csv files
                    </div>
                  </label>
                </div>
                {data && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-semibold text-gray-700">
                        Preview (first 200 characters):
                      </label>
                      <span className="text-xs text-gray-500">
                        {data.length} characters total
                      </span>
                    </div>
                    <div className="p-2 bg-gray-50 rounded-lg text-xs text-gray-700 max-h-20 overflow-y-auto border">
                      {data.substring(0, 200)}...
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Start Chat Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.0 }}
            className="text-center"
          >
            <button
              onClick={handleStartChat}
              className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
            >
              Start Chat
            </button>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
