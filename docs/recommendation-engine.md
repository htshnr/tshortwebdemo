# Trueshort Recommendation Engine

Trueshort uses deterministic JavaScript recommendations in
`lib/recommendations.js`.

There are two recommendation surfaces:

- Watch page "More like this": pure content similarity against the current show.
- Homepage "For you": content similarity plus explicit post-watch ratings.

## Inputs

- CMS catalog content used for TF-IDF: `title`, `description`, and `genres`.
- CMS catalog quality fields used for cold-start ranking: `rating`,
  `readinessScore`, and `distributionStatus`.
- Feedback state: the latest post-watch `opinion`, optional text, and timestamp
  from local storage and the signed viewer's persisted DynamoDB history.

Release metadata such as `releaseWindow` may appear in CMS views, but it does
not affect recommendation ranking.

## Content Similarity

`lib/recommendations.js` builds an item-to-item similarity index:

1. Tokenize each show by lowercasing, removing punctuation, splitting on spaces
   and hyphens, dropping short tokens, and removing stop words.
2. Build a TF-IDF vector for every show:
   `tf = token count / total show tokens`
   `idf = log((show count + 1) / (document frequency + 1)) + 1`
   `weight = tf * idf`
3. Compare every show pair with cosine similarity.

The similarity index itself is pure cosine over TF-IDF vectors. Genres influence
similarity because they are included twice in the token stream. Direct genre
affinity is applied separately for personalized ranking.

## Watch Page

`getSemanticallySimilarShows(shows, slug, options)` powers the watch page rail.
It filters to live shows, excludes the current show, sorts by cosine similarity,
and explains every item as `Closest to <current show title>`.

## Homepage Ranking

`getPersonalizedRecommendations(shows, context, options)` powers the homepage
"For you" rail. The homepage asks for three recommendations so the rail stays to
one row on desktop. It ranks live shows with:

- cold-start catalog score: `rating * 0.72 + readinessScore / 120`
- item-kNN score from shows the viewer explicitly rated
- genre affinity from rated shows
- diversification so one genre cluster does not crowd out the rail

Feedback weights:

```txt
loved -> +2.4
meh -> -0.55
negative -> -1.35
```

Feedback genre affinity receives `amount * 0.5`.

For each live candidate show:

```txt
candidateScore =
  coldStartScore(show)
  + sum(seedCandidateSimilarity * seedWeight * 3.2)
  + genreScore * 0.62
```

## Explanations

Personalized recommendation copy is selected in this order:

1. `Because you liked <title>` when the strongest similar seed came from a
   `loved` rating, has similarity above `0.08`, and was rated within the last
   72 hours.
2. `Based on your activity` for every other personalized recommendation,
   including candidates shaped by negative or meh feedback.

When there are no personal ratings, all explanations are overridden with
`Popular with Trueshort viewers`.

## Client Flow

- `lib/feedback/client.js` stores the latest post-watch rating per show in
  localStorage.
- `components/trueshort/home-shell.jsx` listens for
  `trueshort:feedback-changed`, hydrates persisted feedback on load/focus, and
  recomputes the homepage "For you" rail.
- `app/api/feedback/route.js` stores submitted ratings and returns the signed
  viewer's latest rating per show from DynamoDB.
