
import { generateLocalEmbedding } from "../src/services/localEmbeddingService.js";

// label: true means the questions should be able to reuse
// the same answer. False means they need different answers.

const testPairs = [
    // Positive pairs: semantically equivalent questions
    {
        q1: "What is dynamic programming in computer science?",
        q2: "Explain the concept of dynamic programming.",
        label: true
    },
    {
        q1: "What is a binary search tree?",
        q2: "Explain the binary search tree data structure.",
        label: true
    },
    {
        q1: "How does binary search work?",
        q2: "Explain the binary search algorithm.",
        label: true
    },
    {
        q1: "What is recursion in programming?",
        q2: "Explain recursion with an example.",
        label: true
    },
    {
        q1: "What is a hash table?",
        q2: "Explain how hash tables work.",
        label: true
    },
    {
        q1: "What is a REST API?",
        q2: "Explain the concept of REST APIs.",
        label: true
    },
    {
        q1: "What is a database index?",
        q2: "Explain database indexing.",
        label: true
    },
    {
        q1: "What is a deadlock in operating systems?",
        q2: "Explain the concept of deadlock in OS.",
        label: true
    },
    {
        q1: "What is memoization?",
        q2: "Explain the memoization technique.",
        label: true
    },
    {
        q1: "What is Redis caching?",
        q2: "Explain how caching works with Redis.",
        label: true
    },
    {
        q1: "What is breadth-first search?",
        q2: "Explain the BFS graph traversal algorithm.",
        label: true
    },
    {
        q1: "What is Docker containerization?",
        q2: "Explain containerization using Docker.",
        label: true
    },

    // Negative pairs: different answers required
    {
        q1: "What is Java?",
        q2: "What is JavaScript?",
        label: false
    },
    {
        q1: "Explain breadth-first search.",
        q2: "Explain depth-first search.",
        label: false
    },
    {
        q1: "What is a binary tree?",
        q2: "What is a binary search tree?",
        label: false
    },
    {
        q1: "What is a stack?",
        q2: "What is a queue?",
        label: false
    },
    {
        q1: "What is SQL?",
        q2: "What is NoSQL?",
        label: false
    },
    {
        q1: "Explain quicksort.",
        q2: "Explain mergesort.",
        label: false
    },
    {
        q1: "What is the time complexity of binary search?",
        q2: "What is the time complexity of linear search?",
        label: false
    },
    {
        q1: "Explain Redis.",
        q2: "Explain MongoDB.",
        label: false
    },
    {
        q1: "What is TCP?",
        q2: "What is UDP?",
        label: false
    },
    {
        q1: "What is process scheduling?",
        q2: "What is memory paging?",
        label: false
    },
    {
        q1: "What is an AVL tree?",
        q2: "What is a B-tree?",
        label: false
    },
    {
        q1: "What is authentication?",
        q2: "What is authorization?",
        label: false
    }
];

const thresholds = [0.65, 0.70, 0.75];

// Cache embeddings so the same text is processed only once.
const embeddingCache = new Map();

async function getEmbedding(question) {
    if (!embeddingCache.has(question)) {
        const embedding = await generateLocalEmbedding(question);
        embeddingCache.set(question, embedding);
    }

    return embeddingCache.get(question);
}

function cosineSimilarity(a, b) {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function runBenchmark() {
    const results = [];

    console.log("\nStarting MPNet threshold benchmark...\n");

    for (let i = 0; i < testPairs.length; i++) {
        const pair = testPairs[i];

        const embedding1 = await getEmbedding(pair.q1);
        const embedding2 = await getEmbedding(pair.q2);

        const similarity = cosineSimilarity(
            embedding1,
            embedding2
        );

        results.push({
            ...pair,
            similarity
        });

        console.log(
            `${i + 1}/${testPairs.length} | ` +
            `${pair.label ? "POSITIVE" : "NEGATIVE"} | ` +
            `Similarity: ${similarity.toFixed(4)}`
        );
    }

    console.log("\n========== THRESHOLD COMPARISON ==========\n");

    for (const threshold of thresholds) {
        let tp = 0;
        let fp = 0;
        let tn = 0;
        let fn = 0;

        for (const result of results) {
            const accepted = result.similarity >= threshold;

            if (accepted && result.label) tp++;
            else if (accepted && !result.label) fp++;
            else if (!accepted && !result.label) tn++;
            else fn++;
        }

        const precision =
            tp + fp === 0 ? 0 : tp / (tp + fp);

        const recall =
            tp + fn === 0 ? 0 : tp / (tp + fn);

        const falsePositiveRate =
            fp + tn === 0 ? 0 : fp / (fp + tn);

        const accuracy =
            (tp + tn) / results.length;

        console.log(`Threshold: ${threshold}`);
        console.log(`Correct positive candidates: ${tp}`);
        console.log(`Incorrect positive candidates: ${fp}`);
        console.log(`Correctly rejected negatives: ${tn}`);
        console.log(`Missed positive candidates: ${fn}`);
        console.log(`Precision: ${(precision * 100).toFixed(2)}%`);
        console.log(`Recall: ${(recall * 100).toFixed(2)}%`);
        console.log(
            `False-positive rate: ${(falsePositiveRate * 100).toFixed(2)}%`
        );
        console.log(`Accuracy: ${(accuracy * 100).toFixed(2)}%`);
        console.log("----------------------------------------");
    }

    console.log("\n========== DETAILED RESULTS ==========\n");

    console.table(
        results.map((r) => ({
            question1: r.q1,
            question2: r.q2,
            expected: r.label ? "Equivalent" : "Different",
            similarity: Number(r.similarity.toFixed(4)),
            at65: r.similarity >= 0.65 ? "Candidate" : "Reject",
            at70: r.similarity >= 0.70 ? "Candidate" : "Reject",
            at75: r.similarity >= 0.75 ? "Candidate" : "Reject"
        }))
    );

    console.log("\nBenchmark completed.");
    console.log(
        "Note: These scores evaluate vector candidate selection only."
    );
    console.log(
        "Redis retrieval and answer-aware validation are not included."
    );
}

runBenchmark().catch((error) => {
    console.error("Benchmark failed:", error);
    process.exitCode = 1;
});
