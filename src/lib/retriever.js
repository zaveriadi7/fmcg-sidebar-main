// import { SupabaseVectorStore } from '@langchain/community/vectorstores/supabase';
// import { createClient } from '@supabase/supabase-js';
// import { OpenAIEmbeddings } from '@langchain/openai'; 

// export const embeddings = new OpenAIEmbeddings();
// const sbApiKey = process.env.SUPABASE_API_KEY;
// const sbUrl = process.env.SUPABASE_URL_LC_CHATBOT;
// const client = createClient(sbUrl, sbApiKey);
// const vectorStore = new SupabaseVectorStore(embeddings, {
//   client,
//   tableName: "camera_detections", 
//   queryName: "match_camera_detections", 
// });

// export const retriever = vectorStore.asRetriever({
//   k: 5, 
// });
