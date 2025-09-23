import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const sbApiKey = process.env.SUPABASE_API_KEY;
const sbUrl = process.env.SUPABASE_URL_LC_CHATBOT;

if (!sbApiKey || !sbUrl) {
  throw new Error("❌ Missing required environment variables!");
}

const client = createClient(sbUrl, sbApiKey);

export async function DELETE() {
  try {
    console.log("🗑️ Clearing vector database...");
    
    // Delete all records from the general_observations table
    const { error } = await client
      .from('general_observations')
      .delete()
      .neq('id', 0); // This deletes all records (since id is never 0)
    
    if (error) {
      console.error("❌ Error clearing database:", error);
      return NextResponse.json({ 
        error: "Failed to clear database", 
        details: error.message 
      }, { status: 500 });
    }

    console.log("✅ Database cleared successfully");
    
    return NextResponse.json({
      success: true,
      message: "Database cleared successfully",
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error("❌ Clear database error:", error);
    return NextResponse.json({ 
      error: "Failed to clear database", 
      details: error.message 
    }, { status: 500 });
  }
}

// Also support GET for manual clearing
export async function GET() {
  return DELETE();
}
