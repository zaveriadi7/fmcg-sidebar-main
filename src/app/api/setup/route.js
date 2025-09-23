import { createClient } from "@supabase/supabase-js";
import { SupabaseVectorStore } from "@langchain/community/vectorstores/supabase";
import { OpenAIEmbeddings } from "@langchain/openai";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { NextResponse } from "next/server";

const sbApiKey = process.env.SUPABASE_API_KEY;
const sbUrl = process.env.SUPABASE_URL_LC_CHATBOT;
const openAIApiKey = process.env.OPENAI_API_KEY;

if (!sbApiKey || !sbUrl || !openAIApiKey) {
  throw new Error("❌ Missing required environment variables!");
}

const client = createClient(sbUrl, sbApiKey);

// Process and chunk text data
async function processTextData(text) {
  // Clean and normalize the text
  const cleanedText = text
    .replace(/\r\n/g, '\n')  // Normalize line endings
    .replace(/\n{3,}/g, '\n\n')  // Remove excessive line breaks
    .trim();

  // Create text splitter with optimal settings for FMCG data
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 400,  // Smaller chunks for better retrieval
    chunkOverlap: 50,  // Overlap to maintain context
    separators: [
      "\n\n",  // Paragraph breaks
      "\n",    // Line breaks
      ". ",    // Sentence endings
      " ",     // Word boundaries
      ""       // Character level (fallback)
    ],
  });

  return await textSplitter.splitText(cleanedText);
}

// Extract metadata from general text format
function extractMetadata(text) {
  const metadata = {
    source: "user_upload",
    timestamp: new Date().toISOString(),
    type: "document"
  };

  // Try to extract dates in various formats
  const datePatterns = [
    /(\d{2}-\w{3}-\d{2,4})/g,  // 03-Aug-25
    /(\d{4}-\d{2}-\d{2})/g,    // 2025-08-03
    /(\d{1,2}\/\d{1,2}\/\d{4})/g, // 8/3/2025
    /(\w+\s+\d{1,2},?\s+\d{4})/g // August 3, 2025
  ];
  
  const dates = [];
  datePatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) dates.push(...matches);
  });
  if (dates.length > 0) metadata.dates = dates;

  // Try to extract locations (common patterns)
  const locationPatterns = [
    /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/g, // Capitalized words
    /(?:at|in|from)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/gi, // "at Location"
    /(?:location|place|area):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/gi
  ];
  
  const locations = [];
  locationPatterns.forEach(pattern => {
    const matches = text.match(pattern);
    if (matches) locations.push(...matches.map(m => m.replace(/^(?:at|in|from|location|place|area):\s*/gi, '').trim()));
  });
  if (locations.length > 0) metadata.locations = [...new Set(locations)];

  // Try to extract quoted text (often names, titles, etc.)
  const quotedMatches = text.match(/'([^']+)'/g);
  if (quotedMatches) {
    metadata.quotedText = quotedMatches.map(q => q.replace(/'/g, ''));
  }

  // Try to extract numbers (prices, quantities, etc.)
  const numberMatches = text.match(/\d+(?:\.\d+)?(?:%|\$|€|£|₹)?/g);
  if (numberMatches) {
    metadata.numbers = numberMatches;
  }

  // Try to extract email addresses
  const emailMatches = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g);
  if (emailMatches) {
    metadata.emails = emailMatches;
  }

  return metadata;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { purpose, data, dataSource, dataUrl } = body;

    if (!purpose || !data) {
      return NextResponse.json({ error: "❌ Missing required fields" }, { status: 400 });
    }

    console.log(`Setting up chatbot for: ${purpose}`);
    console.log(`Data source: ${dataSource}`);
    console.log(`Data length: ${data.length} characters`);

    // Process the text data
    const chunks = await processTextData(data);
    console.log(`Created ${chunks.length} text chunks`);

    // Initialize embeddings
    const embeddings = new OpenAIEmbeddings({ apiKey: openAIApiKey });

    // Prepare documents with metadata
    const documents = chunks.map((chunk, index) => ({
      pageContent: chunk,
      metadata: {
        ...extractMetadata(chunk),
        chunkIndex: index,
        totalChunks: chunks.length,
        purpose: purpose,
        dataSource: dataSource,
        dataUrl: dataUrl || null
      }
    }));

    // Create vector store
    const vectorStore = new SupabaseVectorStore(embeddings, {
      client,
      tableName: "general_observations",
      queryName: "match_general_observations",
    });

    // Add documents to vector store
    console.log("Uploading documents to vector database...");
    await vectorStore.addDocuments(documents);
    console.log("Documents uploaded successfully!");

    // Test the setup by doing a simple similarity search
    const testQuery = "products available";
    const testResults = await vectorStore.similaritySearch(testQuery, 3);
    console.log(`Test search returned ${testResults.length} results`);

    return NextResponse.json({
      success: true,
      message: "Chatbot setup completed successfully!",
      stats: {
        chunksCreated: chunks.length,
        documentsUploaded: documents.length,
        testSearchResults: testResults.length
      }
    });

  } catch (error) {
    console.error("❌ Setup error:", error);
    return NextResponse.json({ 
      error: "Failed to setup chatbot", 
      details: error.message 
    }, { status: 500 });
  }
}
