
import { preValidateMatch } from "./preValidateMatch.js";

const MPNet_MIN_SIMILARITY = 0.65;
const LEGACY_MIN_SIMILARITY = 0.90;
const HIGH_SIMILARITY = 0.90;
const VALIDATION_BUDGET_MS = 2000;

const normalizeQuestion = (question) =>
    question.trim().toLowerCase().replace(/\s+/g, " ");

export const selectVerifiedCandidate = async (
    incomingQuestion,
    candidates,
    semanticValidator = null,
    threshold = process.env.EMBEDDING_PROVIDER === "local"
        ? MPNet_MIN_SIMILARITY
        : LEGACY_MIN_SIMILARITY
) => {
    if (
        typeof incomingQuestion !== "string" ||
        !incomingQuestion.trim()
    ) {
        throw new TypeError("Incoming question must be a non-empty string");
    }

    if (!Array.isArray(candidates)) {
        throw new TypeError("Candidates must be an array");
    }

    const deadline = performance.now() + VALIDATION_BUDGET_MS;

    // First check exact normalized matches.
    // These do not require a Groq validation call.
    const exactMatch = candidates.find(
        (candidate) =>
            candidate &&
            typeof candidate.question === "string" &&
            typeof candidate.answer === "string" &&
            Number.isFinite(candidate.similarity) &&
            normalizeQuestion(candidate.question) ===
                normalizeQuestion(incomingQuestion)
    );

    if (exactMatch) {
        return {
            ...exactMatch,
            cacheHit: true,
            validationTier: "EXACT",
            validationReason: "Exact normalized question match"
        };
    }

    for (const candidate of candidates) {
        if (
            !candidate ||
            typeof candidate.question !== "string" ||
            typeof candidate.answer !== "string" ||
            !Number.isFinite(candidate.similarity) ||
            candidate.similarity < threshold
        ) {
            continue;
        }

        const isHighSimilarity =
            candidate.similarity >= HIGH_SIMILARITY;

        const validationTier = isHighSimilarity
            ? "HIGH_SIMILARITY"
            : "SEMANTIC_VALIDATION";

        // Check known technical conflicts and deterministic equivalence.
        const decision = preValidateMatch(
            candidate.question,
            incomingQuestion
        );

        if (decision.status === "REJECT") {
            continue;
        }

        // Direct hit only when local rules prove equivalence.
        // High cosine similarity alone is NOT sufficient.
        if (decision.status === "ACCEPT") {
            return {
                ...candidate,
                cacheHit: true,
                validationTier,
                validationReason: decision.reason
            };
        }

        // UNKNOWN requires answer-aware validation.
        if (typeof semanticValidator !== "function") {
            continue;
        }

        const remainingMs = deadline - performance.now();

        if (remainingMs <= 0) {
            break;
        }

        let timer;

        try {
            const validationPromise = Promise.resolve().then(() =>
                semanticValidator(
                    candidate.question,
                    incomingQuestion,
                    candidate.answer,
                    remainingMs
                )
            );

            const timeoutPromise = new Promise((_, reject) => {
                timer = setTimeout(
                    () => reject(
                        new Error("Validation deadline exceeded")
                    ),
                    remainingMs
                );
            });

            const result = await Promise.race([
                validationPromise,
                timeoutPromise
            ]);

            if (result?.valid === true) {
                return {
                    ...candidate,
                    cacheHit: true,
                    validationTier,
                    validationReason:
                        result.reason ??
                        "Answer-aware validator accepted"
                };
            }
        } catch (error) {
            // Fail closed: never reuse an unverified answer.
            console.warn(
                "Semantic validation failed:",
                error.message
            );
        } finally {
            clearTimeout(timer);
        }
    }

    return {
        cacheHit: false,
        message: "No verified cache match found"
    };
};
