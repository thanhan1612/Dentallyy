/**
 * List payload for paginated Appwrite queries.
 * `total` is the matching document count (Appwrite `response.total`).
 * `highestCode` is a separate sequence number used when minting the next
 * patient / treatment / invoice code. Those two values are not interchangeable.
 */
export interface CountedDocuments<T> {
  data: T[];
  total: number;
  highestCode: number;
}

export function countedDocuments<T>(
  documents: T[],
  total: number,
  highestCode = 0
): CountedDocuments<T> {
  return {
    data: documents,
    total,
    highestCode: Number.isFinite(highestCode) ? highestCode : 0,
  };
}
