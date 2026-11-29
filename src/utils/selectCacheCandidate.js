
export const selectCacheCandidate = async (
    incomingQuestion,
    candidates,
    validateMatch,
    threshold = process.env.EMBEDDING_PROVIDER === "local" ? 0.65 : 0.90
) => {
    if (!Array.isArray(candidates)) {
        throw new Error("Candidates must be an array");
    }

    const normalize = (value) =>
        value.trim().toLowerCase().replace(/\s+/g, " ");

    // First check for an exact normalized match.
    const exactMatch = candidates.find(
        (candidate) =>
            candidate &&
            typeof candidate.question === "string" &&
            normalize(candidate.question) === normalize(incomingQuestion)
    );

    if (exactMatch) {
        return {
            ...exactMatch,
            cacheHit: true,
            validationReason: "Exact normalized question match"
        };
    }

    // Check candidates that pass the similarity threshold.
    for (const candidate of candidates) {
        if (
            !candidate ||
            typeof candidate.question !== "string" ||
            !Number.isFinite(candidate.similarity) ||
            candidate.similarity < threshold
        ) {
            continue;
        }

        if (typeof validateMatch !== "function") {
            continue;
        }

        const result = await validateMatch(
            candidate.question,
            incomingQuestion
        );

        if (result?.valid === true) {
            return {
                ...candidate,
                cacheHit: true,
                validationReason: result.reason
            };
        }
    }

    return {
        cacheHit: false,
        message: "No verified cache match found"
    };
};
