// import { ChatOpenAI } from "@langchain/openai";
// import { PromptTemplate } from "@langchain/core/prompts";
// import { StringOutputParser } from "@langchain/core/output_parsers";
// import { retriever } from "./retriever.js";

// const openAIApiKey = process.env.OPENAI_API_KEY;
// const llm = new ChatOpenAI({ openAIApiKey });

// const standaloneQuestionPrompt = PromptTemplate.fromTemplate(
//   "Given a question create a standalone question : {question} standalone question: "
// );

// const questionChain = standaloneQuestionPrompt
//   .pipe(llm)
//   .pipe(new StringOutputParser())
//   .pipe(retriever);
// console.log(questionChain)
// const answerPrompt = PromptTemplate.fromTemplate(`
// You are a helpful AI assistant that answers questions about camera detections and analysis. 
// Guidelines:
// 1. Consider the user's original question: {question}.
// 2. Use only the provided detection data: {response}.
// 3. Report only the exact objects detected — do not infer or assume objects indirectly.
// 4. If the requested object is not present, clearly state that no such detections were found.
// 5. Provide a clear, concise, point-wise explanation.
// 6. Do not mention vector search or database in the answer.
// 7. Keep tone professional and concise.
// `);

// const answerChain = answerPrompt.pipe(llm);

// export async function answerQuestion(question) {
//   const response = await questionChain.invoke({ question });
//   const answer = await answerChain.invoke({ question, response });
//   return answer.content;
// }
