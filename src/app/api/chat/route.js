import { createClient } from "@supabase/supabase-js";
import { SupabaseVectorStore } from "@langchain/community/vectorstores/supabase";
import { OpenAIEmbeddings, ChatOpenAI } from "@langchain/openai";
import { NextResponse } from "next/server";

const sbApiKey = process.env.SUPABASE_API_KEY;
const sbUrl = process.env.SUPABASE_URL_LC_CHATBOT;
const openAIApiKey = process.env.OPENAI_API_KEY;

if (!sbApiKey || !sbUrl || !openAIApiKey) {
  throw new Error("❌ Missing required environment variables!");
}

const client = createClient(sbUrl, sbApiKey);

// Create context-aware question for better retrieval
async function createContextAwareQuestion(question, purpose, llm) {
  const contextPrompt = `Given the chatbot's purpose and the user's question, create a focused question that incorporates the chatbot's domain knowledge.

Chatbot Purpose: ${purpose} Analyst
User Question: ${question}

Create a question that:
1. Incorporates the chatbot's purpose/domain
2. Is specific and actionable
3. Can be answered with relevant data
4. Maintains the user's intent

Context-aware question:`;
  
  const response = await llm.invoke(contextPrompt);
  return response.content.trim();
}

// Expand queries with synonyms for better retrieval
function expandQuery(question) {
  const lowerQ = question.toLowerCase();
  const synonyms = [];

  // General synonyms for better search
  if (lowerQ.includes("out of stock")) synonyms.push("unavailable", "sold out", "not available");
  if (lowerQ.includes("offer")) synonyms.push("promotion", "discount", "deal");
  if (lowerQ.includes("price")) synonyms.push("cost", "rate", "amount");
  if (lowerQ.includes("inventory")) synonyms.push("stock", "availability");
  if (lowerQ.includes("product")) synonyms.push("item", "goods", "merchandise");
  if (lowerQ.includes("store")) synonyms.push("shop", "outlet", "retailer");
  if (lowerQ.includes("location")) synonyms.push("place", "area", "site");
  if (lowerQ.includes("date")) synonyms.push("time", "when", "timestamp");
  if (lowerQ.includes("status")) synonyms.push("state", "condition", "situation");
  if (lowerQ.includes("analysis")) synonyms.push("review", "evaluation", "assessment");

  return synonyms.length ? `${question} ${synonyms.join(" ")}` : question;
}

// Rerank documents based on relevance and recency
function rerankDocuments(docs) {
  const now = Date.now();

  return docs
    .map((doc) => {
      const ts = new Date(doc.metadata?.timestamp || 0).getTime();
      const ageHours = (now - ts) / (1000 * 60 * 60);

      const relevance = doc.metadata?.score || 0.5;
      const recency = Math.max(0, 1 - ageHours / (24 * 7)); // 7 days half-life
      const weight = (relevance * 0.6) + (recency * 0.4);

      return { ...doc, compositeScore: weight };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore)
    .slice(0, 8);
}

// Strip markdown formatting from text
function stripMarkdown(text) {
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^[\s]*[-*+]\s+/gm, '• ')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();
}

// Build context-aware prompt for general data with language support
function buildPrompt(context, question, language = "English") {
  const languageInstructions = {
    "Hindi": "Respond ONLY in pure Hindi (हिन्दी) - do not mix English words. Use Hindi script (Devanagari) for all text.",
    "Bangla": "Respond ONLY in pure Bangla (বাংলা) - do not mix English words. Use Bengali script for all text.",
    "Marathi": "Respond ONLY in pure Marathi (मराठी) - do not mix English words. Use Devanagari script for all text.",
    "English": "Respond in English."
  };

  const languageInstruction = languageInstructions[language] || "Respond in English.";

  return `You are an expert AI assistant with access to detailed data and information.

CONTEXT DATA:
${context}

INSTRUCTIONS:
1. Analyze the provided data to answer the user's question
2. Focus on specific details, patterns, and insights from the data
3. If the data contains multiple entries, provide a comprehensive analysis
4. Mention specific names, locations, and dates when available
5. If gaps exist in the data, clearly state what information is missing
6. Provide actionable insights based on the data
7. Keep responses concise but informative
8. Use the exact data provided - do not make assumptions beyond what's stated
9. ${languageInstruction}
10. IMPORTANT: Do not use any English words in your response if the language is not English.

USER QUESTION: ${question}

RESPONSE:`;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { question, language = "English", purpose = "General Assistant" } = body;

    if (!question) {
      return NextResponse.json({ error: "❌ Missing question" }, { status: 400 });
    }

    if (req.signal?.aborted) {
      return NextResponse.json({ error: "⚠️ Request aborted" }, { status: 499 });
    }

    console.log(`Processing question: ${question}`);

    // Initialize LLM for standalone question creation
    const llm = new ChatOpenAI({
      apiKey: openAIApiKey,
      model: "gpt-4o-mini",
      temperature: 0.1,
    });

    // Create context-aware question
    const contextAwareQuestion = await createContextAwareQuestion(question, purpose, llm);
    console.log(`Context-aware question: ${contextAwareQuestion}`);

    // Initialize vector store
    const vectorStore = await SupabaseVectorStore.fromExistingIndex(
      new OpenAIEmbeddings({ apiKey: openAIApiKey }),
      {
        client,
        tableName: "general_observations",
        queryName: "match_general_observations",
      }
    );

    // Expand query for better retrieval
    const expandedQuery = expandQuery(contextAwareQuestion);
    console.log(`Expanded query: ${expandedQuery}`);

    // Retrieve relevant documents
    const retriever = vectorStore.asRetriever({ k: 10, searchType: "similarity" });
    let docs = [];
    
    try {
      docs = await retriever.getRelevantDocuments(expandedQuery);
      console.log(`Retrieved ${docs.length} documents`);
    } catch (err) {
      console.warn("⚠️ Retrieval failed:", err);
    }

    if (!docs.length) {
      return NextResponse.json({ 
        answer: "I couldn't find any relevant data to answer your question. Please make sure your data has been properly uploaded and try rephrasing your question.", 
        context: [] 
      });
    }

    // Rerank documents
    const rankedDocs = rerankDocuments(docs);
    const context = rankedDocs.map((d) => d.pageContent).join("\n\n");

    // Generate response using LLM
    const responseLLM = new ChatOpenAI({
      apiKey: openAIApiKey,
      model: "gpt-4o-mini",
      temperature: 0.3,
    });

    const response = await responseLLM.invoke(buildPrompt(context, question, language));
    const cleanContent = stripMarkdown(response.content);

    console.log("Response generated successfully");

    return NextResponse.json({
      answer: cleanContent,
      context: rankedDocs.map((d) => ({ 
        content: d.pageContent, 
        metadata: d.metadata 
      })),
    });

  } catch (error) {
    console.error("❌ Chat error:", error);
    return NextResponse.json({ 
      error: "Failed to process your question", 
      details: error.message 
    }, { status: 500 });
  }
}
