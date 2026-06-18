const WORD_START_PATTERN = /(^|[^\p{L}\p{N}'’])(\p{L})/gu;

function titleCaseWords(value) {
  return value.replace(WORD_START_PATTERN, (_, boundary, character) => {
    return `${boundary}${character.toLocaleUpperCase("en-US")}`;
  });
}

export function normalizeGenre(value) {
  const genre = String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/\p{Dash_Punctuation}/gu, "-")
    .replace(/[‘’]/gu, "'");

  if (!genre) {
    return "";
  }

  const titleCased = titleCaseWords(genre.toLocaleLowerCase("en-US"));

  // A second pass makes expanding Unicode uppercase mappings (such as ß -> SS)
  // converge to the same result when normalization is applied repeatedly.
  return titleCaseWords(titleCased.toLocaleLowerCase("en-US"));
}

export function genreIdentity(value) {
  return normalizeGenre(value).toLocaleLowerCase("en-US");
}

export function normalizeGenres(values) {
  const genres = [];
  const seen = new Set();

  for (const value of values ?? []) {
    const genre = normalizeGenre(value);
    const key = genre.toLocaleLowerCase("en-US");

    if (!genre || seen.has(key)) {
      continue;
    }

    seen.add(key);
    genres.push(genre);
  }

  return genres;
}

export function normalizeNewGenres(values, existingGenres = []) {
  const existing = new Set(
    normalizeGenres(existingGenres).map((genre) => {
      return genre.toLocaleLowerCase("en-US");
    }),
  );

  return normalizeGenres(values).filter((genre) => {
    return !existing.has(genre.toLocaleLowerCase("en-US"));
  });
}
