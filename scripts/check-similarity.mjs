
import { generateLocalEmbedding } from "../src/services/localEmbeddingService.js";

const question1 = "What is dynamic programming in computer science?";
const question2 = "Explain the concept of dynamic programming.";

const embedding1 = await generateLocalEmbedding(question1);
const embedding2 = await generateLocalEmbedding(question2);

// Both embeddings are already normalized.
const similarity = embedding1.reduce(
    (sum, value, index) => sum + value * embedding2[index],
    0
);

console.log("Question 1:", question1);
console.log("Question 2:", question2);
console.log("Cosine similarity:", similarity.toFixed(6));
console.log("Current threshold:", 0.75);
console.log("Passes threshold:", similarity >= 0.75);
