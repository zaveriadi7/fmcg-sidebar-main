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

// Language code mapping for better conversion
const languageCodeMap = {
  "English": "en",
  "Hindi": "hi", 
  "Bangla": "bn",
  "Marathi": "mr"
};

// Create standalone question and convert to English if needed
async function createStandaloneQuestion(question, language, llm) {
  const languageCode = languageCodeMap[language] || "en";
  
  // If already English, just create standalone question
  if (languageCode === "en") {
    const standalonePrompt = `Given this question, create a clear, standalone question that can be understood without context. Make it specific and searchable for FMCG data:

Original question: ${question}

Standalone question:`;
    
    const response = await llm.invoke(standalonePrompt);
    return response.content.trim();
  }
  
  // For non-English questions, convert to English standalone question
  const conversionPrompt = `Convert this ${language} question to a clear, standalone English question for FMCG data retrieval. Make it specific and searchable. Use only English words in your response:

Original question (${language}): ${question}

English standalone question:`;
  
  const response = await llm.invoke(conversionPrompt);
  return response.content.trim();
}

// Expand FMCG queries with synonyms
function expandQuery(question) {
  const lowerQ = question.toLowerCase();
  const synonyms = [];

  if (lowerQ.includes("out of stock")) synonyms.push("unavailable", "sold out", "not available");
  if (lowerQ.includes("offer")) synonyms.push("promotion", "discount", "deal");
  if (lowerQ.includes("price")) synonyms.push("cost", "rate", "MRP");
  if (lowerQ.includes("inventory")) synonyms.push("stock", "availability");

  return synonyms.length ? `${question} ${synonyms.join(" ")}` : question;
}

function rerankDocuments(docs) {
  const now = Date.now();

  return docs
    .map((doc) => {
      const ts = new Date(doc.metadata?.regDate || 0).getTime();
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
    // Remove headers (# ## ###)
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bold/italic (**text** or *text*)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    // Remove links [text](url)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove code blocks (```code```)
    .replace(/```[\s\S]*?```/g, '')
    // Remove inline code (`code`)
    .replace(/`([^`]+)`/g, '$1')
    // Remove list markers (- * +)
    .replace(/^[\s]*[-*+]\s+/gm, '• ')
    // Remove numbered lists
    .replace(/^\d+\.\s+/gm, '')
    // Clean up extra whitespace
    .replace(/\n\s*\n/g, '\n\n')
    .trim();
}

// Ensure pure language response (no English words in non-English responses)
function ensurePureLanguage(text, language) {
  if (language === "English") return text;
  
  // Common English words that might slip into non-English responses
  const englishWords = [
    'stock', 'inventory', 'price', 'offer', 'discount', 'product', 'store', 'location',
    'available', 'unavailable', 'sold out', 'promotion', 'deal', 'cost', 'rate', 'MRP',
    'data', 'analysis', 'report', 'summary', 'details', 'information', 'status',
    'level', 'quantity', 'amount', 'percentage', 'increase', 'decrease', 'trend'
  ];
  
  // For now, return the text as-is since the LLM should handle this with proper prompting
  // In the future, we could add a secondary LLM call to translate any remaining English words
  return text;
}

// FMCG-specific LLM prompt
function buildPrompt(context, question, language = "English") {
  const languageInstructions = {
    "Hindi": "Respond ONLY in pure Hindi (हिन्दी) - do not mix English words. Use Hindi script (Devanagari) for all text.",
    "Bangla": "Respond ONLY in pure Bangla (বাংলা) - do not mix English words. Use Bengali script for all text.",
    "Marathi": "Respond ONLY in pure Marathi (मराठी) - do not mix English words. Use Devanagari script for all text.",
    "English": "Respond in English."
  };

  const languageInstruction = languageInstructions[language] || "Respond in English.";

  return `You are an FMCG domain expert analyzing market and product data.

CONTEXT:
${context}

INSTRUCTIONS:
1. Focus on FMCG details: product availability, stock levels, pricing, offers, and sales trends.
2. Mention location and timestamp if available.
3. If gaps exist in data, clearly say so.
4. Provide structured and specific insights.
5. For a very long answer, provide a summary if user has not asked for detailed analysis.
6. Give short concise answers.
7. ${languageInstruction}
8. Use the original user question context to provide relevant and personalized answers.
9. IMPORTANT: Do not use any English words in your response if the language is not English.

USER QUESTION: ${question}

RESPONSE:`;
}

/* ------------------- MAIN HANDLER ------------------- */
export async function POST(req) {
  try {
    const body = await req.json();
    const { question, language } = body;

    if (!question) {
      return NextResponse.json({ error: "❌ Missing question" }, { status: 400 });
    }

    if (req.signal?.aborted) {
      return NextResponse.json({ error: "⚠️ Request aborted" }, { status: 499 });
    }

    // Initialize LLM for standalone question creation
    const llm = new ChatOpenAI({
      apiKey: openAIApiKey,
      model: "gpt-4o-mini",
      temperature: 0.1, // Lower temperature for more consistent conversion
    });

    // Create standalone question and convert to English if needed
    const standaloneQuestion = await createStandaloneQuestion(question, language, llm);
    console.log(`Original question: ${question}`);
    console.log(`Standalone question: ${standaloneQuestion}`);

    const vectorStore = await SupabaseVectorStore.fromExistingIndex(
      new OpenAIEmbeddings({ apiKey: openAIApiKey }),
      {
        client,
        tableName: "general_observations",
        queryName: "match_general_observations",
      }
    );

    const expandedQ = expandQuery(standaloneQuestion);

    const retriever = vectorStore.asRetriever({ k: 5, searchType: "similarity" });
    let docs = [];
    try {
      docs = await retriever.getRelevantDocuments(expandedQ);
    } catch (err) {
      console.warn("⚠️ Retrieval failed:", err);
    }

    if (!docs.length) {
      return NextResponse.json({ answer: "No relevant FMCG data found.", context: [] });
    }

    // Rerank & build context
    const rankedDocs = rerankDocuments(docs);
    const context = rankedDocs.map((d) => d.pageContent).join("\n");

    // LLM call for final response
    const responseLLM = new ChatOpenAI({
      apiKey: openAIApiKey,
      model: "gpt-4o-mini",
      temperature: 0.3,
    });

    const response = await responseLLM.invoke(buildPrompt(context, question, language));

    // Strip markdown formatting from the response
    let cleanContent = stripMarkdown(response.content);
    
    // Post-process to ensure pure language response (no English words in non-English responses)
    if (language !== "English") {
      cleanContent = ensurePureLanguage(cleanContent, language);
    }

    return NextResponse.json({
      answer: cleanContent,
      context: rankedDocs.map((d) => ({ content: d.pageContent, metadata: d.metadata })),
    });
  } catch (err) {
    console.error("❌ Handler error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
