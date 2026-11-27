export const normalizeSearch = (value: string): string => {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s.'’-]+/g, '')
    .trim()
}

export const levenshteinDistance = (a: string, b: string): number => {
  const matrix = Array.from({ length: a.length + 1 }, () =>
    Array<number>(b.length + 1).fill(0),
  )

  for (let i = 0; i <= a.length; i++) {
    matrix[i][0] = i
  }

  for (let j = 0; j <= b.length; j++) {
    matrix[0][j] = j
  }

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1

      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      )
    }
  }

  return matrix[a.length][b.length]
}

export const resolveCities = (
  requestedCity: string,
  availableCities: string[],
): string[] => {
  const search = normalizeSearch(requestedCity)

  if (!search) return []

  // Correspondance exacte après normalisation
  const exactMatches = availableCities.filter(
    (city) => normalizeSearch(city) === search,
  )

  if (exactMatches.length > 0) {
    return exactMatches
  }

  // Correspondance partielle
  const partialMatches = availableCities.filter((city) =>
    normalizeSearch(city).includes(search),
  )

  if (partialMatches.length > 0) {
    return partialMatches
  }

  // Pas de recherche approximative sur les saisies trop courtes
  if (search.length < 5) return []

  // Tolérance d'une faute de frappe
  const fuzzyMatches = availableCities.filter(
    (city) => levenshteinDistance(normalizeSearch(city), search) <= 1,
  )

  // Ne pas sélectionner arbitrairement une ville ambiguë
  return fuzzyMatches.length === 1 ? fuzzyMatches : []
}
