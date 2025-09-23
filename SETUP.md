# AI Chatbot Setup Guide

This application creates a customizable AI chatbot that can process and analyze your data using RAG (Retrieval-Augmented Generation).

## Features

- **Multi-source data input**: Google Docs links, direct text input, or file uploads
- **Intelligent text processing**: LangChain-powered text chunking and embedding
- **Vector database storage**: Supabase integration for fast retrieval
- **Real-time chat interface**: Beautiful, responsive chat UI with typewriter effects
- **RAG-powered responses**: Context-aware answers based on your data

## Setup Instructions

### 1. Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```bash
# OpenAI API Key for embeddings and chat
OPENAI_API_KEY=your_openai_api_key_here

# Supabase Configuration
SUPABASE_URL_LC_CHATBOT=your_supabase_url_here
SUPABASE_API_KEY=your_supabase_anon_key_here
```

### 2. Supabase Database Setup

1. Create a new Supabase project
2. Run the following SQL to create the required table:

```sql
-- Create the vector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create the table for storing embeddings
CREATE TABLE general_observations (
  id BIGSERIAL PRIMARY KEY,
  content TEXT NOT NULL,
  metadata JSONB,
  embedding VECTOR(1536)
);

-- Create the function for similarity search
CREATE OR REPLACE FUNCTION match_general_observations (
  query_embedding VECTOR(1536),
  match_threshold FLOAT DEFAULT 0.5,
  match_count INT DEFAULT 10
)
RETURNS TABLE (
  id BIGINT,
  content TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE SQL STABLE
AS $$
  SELECT
    general_observations.id,
    general_observations.content,
    general_observations.metadata,
    1 - (general_observations.embedding <=> query_embedding) AS similarity
  FROM general_observations
  WHERE 1 - (general_observations.embedding <=> query_embedding) > match_threshold
  ORDER BY general_observations.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- Create an index for better performance
CREATE INDEX ON general_observations USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Run the Application

```bash
npm run dev
```

## Usage

1. **Setup Screen**: Enter your chatbot's purpose (e.g., "Customer Support", "Document Analysis", "Research Assistant")
2. **Data Input**: Choose from:
   - Google Docs URL
   - Direct text input
   - File upload (.txt, .md, .csv)
3. **Processing**: The app will chunk your text, create embeddings, and upload to Supabase
4. **Chat**: Start asking questions about your data!

## Data Format

The application works with any text data, including:

- **Structured observations**: 
```
Observation 6 (03-Aug-25, Mayur Vihar): At 'Priya General Store,' the new Haldiram's Namkeen packets are arranged in a large, colorful pyramid display near the checkout counter.
```

- **Documents and reports**: Any text content from documents, reports, notes, etc.
- **Conversations**: Chat logs, meeting transcripts, customer interactions
- **Technical content**: Code documentation, API specs, technical manuals
- **Research data**: Articles, papers, research notes, analysis reports

## API Endpoints

- `POST /api/setup` - Process and upload data to vector database
- `POST /api/chat` - Handle chat queries with RAG
- `DELETE /api/clear-db` - Clear all data from vector database
- `POST /api/fetch-google-docs` - Fetch content from Google Docs URLs

## Technologies Used

- **Next.js 15** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Framer Motion** - Animations
- **LangChain** - Text processing and embeddings
- **Supabase** - Vector database
- **OpenAI** - LLM and embeddings

## Troubleshooting

1. **Vector database errors**: Ensure Supabase is properly configured and the table exists
2. **OpenAI API errors**: Check your API key and quota
3. **File upload issues**: Ensure files are in supported formats (.txt, .md, .csv)

## Customization

- Modify chunk sizes in `/src/app/api/setup/route.js`
- Adjust retrieval parameters in `/src/app/api/chat/route.js`
- Customize UI components in `/src/components/`
