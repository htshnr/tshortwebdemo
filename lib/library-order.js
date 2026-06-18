function normalizedLibraryRank(show) {
  if (show?.libraryRank === undefined || show?.libraryRank === null) {
    return null;
  }

  const rank = Number(show.libraryRank);
  return Number.isFinite(rank) ? rank : null;
}

export function orderLibraryShows(shows) {
  return shows.toSorted((left, right) => {
    const leftRank = normalizedLibraryRank(left);
    const rightRank = normalizedLibraryRank(right);

    if (leftRank === null && rightRank === null) {
      return 0;
    }

    if (leftRank === null) {
      return 1;
    }

    if (rightRank === null) {
      return -1;
    }

    return leftRank - rightRank;
  });
}
