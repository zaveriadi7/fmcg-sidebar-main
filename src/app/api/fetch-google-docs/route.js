import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const { docId, url } = body;

    if (!docId) {
      return NextResponse.json({ error: "❌ Missing document ID" }, { status: 400 });
    }

    console.log(`📄 Fetching Google Docs content for ID: ${docId}`);

    // Convert Google Docs URL to export format
    const exportUrl = `https://docs.google.com/document/d/${docId}/export?format=txt`;
    
    try {
      // Fetch the document content
      const response = await fetch(exportUrl);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const content = await response.text();
      
      if (!content || content.trim().length === 0) {
        throw new Error("Document appears to be empty or inaccessible");
      }
      
      console.log(`✅ Successfully fetched ${content.length} characters from Google Docs`);
      
      return NextResponse.json({
        success: true,
        content: content,
        length: content.length,
        docId: docId
      });
      
    } catch (fetchError) {
      console.error("❌ Error fetching Google Docs:", fetchError);
      
      // If the document is not publicly accessible, provide instructions
      if (fetchError.message.includes('403') || fetchError.message.includes('404')) {
        return NextResponse.json({
          error: "Document is not publicly accessible. Please make sure the Google Docs document is set to 'Anyone with the link can view' or 'Public on the web'.",
          instructions: [
            "1. Open your Google Docs document",
            "2. Click 'Share' in the top right",
            "3. Change permissions to 'Anyone with the link can view'",
            "4. Copy the link and try again"
          ]
        }, { status: 403 });
      }
      
      return NextResponse.json({
        error: "Failed to fetch document content",
        details: fetchError.message,
        suggestion: "Please try copying the text directly and using the 'Text Input' option instead."
      }, { status: 500 });
    }

  } catch (error) {
    console.error("❌ Google Docs fetch error:", error);
    return NextResponse.json({ 
      error: "Failed to process Google Docs request", 
      details: error.message 
    }, { status: 500 });
  }
}
