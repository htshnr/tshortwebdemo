const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "built",
  "by",
  "for",
  "from",
  "her",
  "his",
  "in",
  "into",
  "is",
  "it",
  "its",
  "of",
  "on",
  "one",
  "or",
  "own",
  "that",
  "the",
  "their",
  "through",
  "to",
  "with",
]);

// This module is the whole active recommender: deterministic TF-IDF similarity
// plus explicit post-watch rating scoring. There are no embeddings, passive
// watch-time signals, or remote ML calls in the current ranking path.

function tokenize(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function showTokens(show) {
  // The TF-IDF text intentionally stays limited to user-facing content fields.
  // Genres are duplicated so editorial tags still matter when descriptions are short.
  return tokenize(
    [
      show.title,
      show.description,
      ...(show.genres ?? []),
      ...(show.genres ?? []),
    ].join(" ")
  );
}

function vectorizeShows(shows) {
  const tokenLists = shows.map(showTokens);
  const documentFrequency = new Map();

  // Document frequency powers IDF: tokens that appear in many shows become less
  // distinctive than tokens unique to a small cluster.
  for (const tokens of tokenLists) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }

  return tokenLists.map((tokens) => {
    const vector = new Map();
    const counts = new Map();

    for (const token of tokens) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }

    for (const [token, count] of counts) {
      const tf = count / tokens.length;
      const idf = Math.log((shows.length + 1) / ((documentFrequency.get(token) ?? 0) + 1)) + 1;
      vector.set(token, tf * idf);
    }

    return vector;
  });
}

function cosine(left, right) {
  // Cosine compares vector direction rather than raw text length, so a short
  // synopsis can still match a longer one when their important tokens overlap.
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (const value of left.values()) {
    leftMagnitude += value * value;
  }

  for (const value of right.values()) {
    rightMagnitude += value * value;
  }

  for (const [token, value] of left) {
    dot += value * (right.get(token) ?? 0);
  }

  if (!leftMagnitude || !rightMagnitude) {
    return 0;
  }

  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

function createSimilarityIndex(shows) {
  const vectors = vectorizeShows(shows);
  const similarities = new Map();

  // Pure item-to-item cosine index. Direct genre affinity is applied later in
  // personalized scoring, not mixed into this similarity map.
  shows.forEach((show, leftIndex) => {
    const itemScores = new Map();

    shows.forEach((other, rightIndex) => {
      if (show.slug === other.slug) {
        return;
      }

      itemScores.set(other.slug, cosine(vectors[leftIndex], vectors[rightIndex]));
    });

    similarities.set(show.slug, itemScores);
  });

  return similarities;
}

export function getSemanticallySimilarShows(shows, slug, options = {}) {
  // Watch-page "More like this": rank live catalog items by content similarity
  // to the current show and explain them with the source title.
  const limit = options.limit ?? 6;
  const currentShow = shows.find((show) => show.slug === slug);

  if (!currentShow) {
    return [];
  }

  const similarities = createSimilarityIndex(shows);

  return shows
    .filter((show) => show.slug !== slug && show.distributionStatus === "Live")
    .map((show) => ({
      ...show,
      recommendationReason: `Closest to ${currentShow.title}`,
      recommendationScore: Number((similarities.get(slug)?.get(show.slug) ?? 0).toFixed(3)),
    }))
    .toSorted((left, right) => right.recommendationScore - left.recommendationScore)
    .slice(0, limit)
    .map((show, index) => ({
      ...show,
      recommendationRank: index + 1,
    }));
}

function coldStartScore(show) {
  // Fallback quality score when a user has no explicit rating profile yet.
  return show.rating * 0.72 + show.readinessScore / 120;
}

function addGenreWeight(weights, genres, amount) {
  for (const genre of genres) {
    weights.set(genre, (weights.get(genre) ?? 0) + amount);
  }
}

function timeValue(value) {
  const parsed = new Date(value ?? 0).getTime();

  return Number.isFinite(parsed) ? parsed : 0;
}

function createProfile(shows, context) {
  // Convert explicit ratings into two recommender profiles:
  // itemWeights drive item-kNN similarity, genreWeights drive direct affinity.
  const bySlug = new Map(shows.map((show) => [show.slug, show]));
  const itemWeights = new Map();
  const genreWeights = new Map();
  const seedMeta = new Map();

  function markSeed(slug, at) {
    const nextSeenAt = timeValue(at);
    const current = seedMeta.get(slug);

    if (!current || nextSeenAt > current.lastSeenAt) {
      seedMeta.set(slug, {
        lastSeenAt: nextSeenAt,
        opinion: context.feedback?.[slug]?.opinion,
      });
    }
  }

  for (const [slug, preference] of Object.entries(context.feedback ?? {})) {
    const show = bySlug.get(slug);

    if (!show) {
      continue;
    }

    const amount =
      preference.opinion === "loved" ? 2.4 : preference.opinion === "meh" ? -0.55 : -1.35;

    // Explicit feedback is the strongest taste signal. Negative feedback can
    // pull down both the item seed and its genres.
    markSeed(slug, preference.at);
    itemWeights.set(slug, (itemWeights.get(slug) ?? 0) + amount);
    addGenreWeight(genreWeights, show.genres, amount * 0.5);
  }

  return {
    genreWeights,
    itemWeights,
    seedMeta,
  };
}

function explain(strongestSeed) {
  // Explanation copy is deliberately freshness-biased: stale seeds may still
  // affect ranking, but they should not create misleading "Because you liked"
  // labels days later.
  if (
    strongestSeed?.opinion === "loved" &&
    strongestSeed.title &&
    strongestSeed.similarity > 0.08 &&
    strongestSeed.ageHours <= 72
  ) {
    return `Because you liked ${strongestSeed.title}`;
  }

  return "Based on your activity";
}

function diversify(rankedShows, limit) {
  const selected = [];
  const genreCounts = new Map();

  for (const item of rankedShows) {
    const repeatedGenres = item.show.genres.filter((genre) => (genreCounts.get(genre) ?? 0) >= 2);

    // After a few picks, avoid letting one genre crowd out the entire rail.
    if (selected.length >= 3 && repeatedGenres.length >= 2) {
      continue;
    }

    selected.push(item);

    for (const genre of item.show.genres) {
      genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
    }

    if (selected.length === limit) {
      return selected;
    }
  }

  return selected;
}

export function getPersonalizedRecommendations(shows, context = {}, options = {}) {
  // Homepage "For you": quality baseline + item-kNN content similarity + direct
  // genre affinity from explicit ratings, then final diversification.
  const limit = options.limit ?? 3;
  const similarities = createSimilarityIndex(shows);
  const profile = createProfile(shows, context);
  const hasPersonalSignals =
    profile.itemWeights.size > 0 ||
    [...profile.genreWeights.values()].some((weight) => Math.abs(weight) > 0);

  const ranked = shows
    .filter((show) => show.distributionStatus === "Live")
    .map((show) => {
      let collaborativeScore = 0;
      let strongestSeed = null;

      for (const [seedSlug, weight] of profile.itemWeights) {
        if (seedSlug === show.slug) {
          continue;
        }

        const similarity = similarities.get(seedSlug)?.get(show.slug) ?? 0;
        // Item-kNN-style boost: candidates close to positively weighted seeds
        // rise, while candidates close to negative feedback seeds fall.
        collaborativeScore += similarity * weight * 3.2;

        const seedAgeHours =
          profile.seedMeta.get(seedSlug)?.lastSeenAt
            ? (Date.now() - profile.seedMeta.get(seedSlug).lastSeenAt) / 36e5
            : 999;
        const recencyBoost =
          seedAgeHours <= 2 ? 1.9 : seedAgeHours <= 12 ? 1.45 : seedAgeHours <= 48 ? 1.1 : 0.78;
        const explanationStrength = similarity * Math.abs(weight) * recencyBoost;

        if (!strongestSeed || explanationStrength > strongestSeed.strength) {
          const seedShow = shows.find((candidate) => candidate.slug === seedSlug);

          strongestSeed = {
            ageHours: seedAgeHours,
            opinion: profile.seedMeta.get(seedSlug)?.opinion,
            title: seedShow?.title,
            similarity,
            strength: explanationStrength,
          };
        }
      }

      const genreScore = show.genres.reduce(
        (total, genre) => total + (profile.genreWeights.get(genre) ?? 0),
        0
      );
      // Final score keeps catalog quality in play even for new users, then
      // layers in personal item and genre signals.
      const candidateScore =
        coldStartScore(show) + collaborativeScore + genreScore * 0.62;

      return {
        show,
        score: candidateScore,
        reason: explain(strongestSeed),
      };
    })
    .toSorted((left, right) => right.score - left.score);

  return diversify(ranked, limit).map((item, index) => ({
    ...item.show,
    recommendationReason: hasPersonalSignals ? item.reason : "Popular with Trueshort viewers",
    recommendationScore: Number(item.score.toFixed(3)),
    recommendationRank: index + 1,
  }));
}
