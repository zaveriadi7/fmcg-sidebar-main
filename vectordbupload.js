import "dotenv/config";
import { readFile } from "fs/promises";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { createClient } from "@supabase/supabase-js";
import { SupabaseVectorStore } from "@langchain/community/vectorstores/supabase";
import { OpenAIEmbeddings } from "@langchain/openai";
import { Document } from "@langchain/core/documents";

/* ------------------- ENV SETUP ------------------- */
const sbApiKey = process.env.SUPABASE_API_KEY;
const sbUrl = process.env.SUPABASE_URL_LC_CHATBOT;
const openAIApiKey = process.env.OPENAI_API_KEY;

if (!sbApiKey) {
  throw new Error("Missing SUPABASE_API_KEY in environment variables");
}
if (!sbUrl) {
  throw new Error("Missing SUPABASE_URL_LC_CHATBOT in environment variables");
}
if (!openAIApiKey) {
  throw new Error("Missing OPENAI_API_KEY in environment variables");
}

const client = createClient(sbUrl, sbApiKey);

/* ------------------- HELPERS ------------------- */
function extractMetadata(observation) {
  // ⚡ Simple regex-based metadata extraction
  const dateMatch = observation.match(/\((\d{2}-[A-Za-z]{3}-\d{2}),/);
  const locMatch = observation.match(/, ([A-Za-z ]+)\):/);
  const storeMatch = observation.match(/'(.*?)'/);

  return {
    date: dateMatch ? dateMatch[1] : null,
    location: locMatch ? locMatch[1] : null,
    store: storeMatch ? storeMatch[1] : null,
  };
}

/* ------------------- CORE UPLOADER ------------------- */
export async function uploadFmcgObservations(filePath = "fmcg.txt") {
  try {
    const raw = await readFile(filePath, "utf8");

    // Split by newlines if file contains multiple observations
    const lines = raw
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    const docs = lines.map(
      (obs) =>
        new Document({
          pageContent: obs,
          metadata: extractMetadata(obs),
        })
    );

    console.log(`📄 Loaded ${docs.length} FMCG observations`);

    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 400, // longer chunks since FMCG text is descriptive
      chunkOverlap: 50,
      separators: ["\n\n", "\n", ". ", " ", ""],
    });

    const chunks = await splitter.splitDocuments(docs);
    console.log(`✂️ Split into ${chunks.length} chunks`);

    await SupabaseVectorStore.fromDocuments(
      chunks,
      new OpenAIEmbeddings({ apiKey: openAIApiKey }),
      {
        client,
        tableName: "general_observations",
        queryName: "match_general_observations",
      }
    );

    console.log("✅ FMCG observations stored in Supabase vector store.");
  } catch (err) {
    console.error("❌ Error uploading FMCG observations:", err);
  }
}

/* ------------------- RUN ------------------- */
if (import.meta.url === `file://${process.argv[1]}`) {
  uploadFmcgObservations();
}
