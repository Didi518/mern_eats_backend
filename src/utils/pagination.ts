export const getPagination = (
  pageQuery: unknown,
  totalItems: number,
  limit = 9,
) => {
  const requestedPage =
    typeof pageQuery === 'string' && /^\d+$/.test(pageQuery)
      ? Number(pageQuery)
      : 1

  const totalPages = Math.ceil(totalItems / limit)

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, Math.max(1, totalPages))
      : 1

  const offset = (page - 1) * limit

  return {
    page,
    limit,
    offset,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  }
}
