const CACHE_KEY = "semantic-cache-metrics";

export const getCachedAnalytics = () => {
  try {
    const saved = localStorage.getItem(CACHE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

export const fetchAnalytics = async (signal) => {
  const response = await fetch("/api/analytics", { signal });

  if (!response.ok) {
    throw new Error(`Analytics API error: ${response.status}`);
  }

  const data = await response.json();

  if (!data.success || !data.metrics) {
    throw new Error("Invalid analytics response");
  }

  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify(data.metrics)
  );

  return data.metrics;
};