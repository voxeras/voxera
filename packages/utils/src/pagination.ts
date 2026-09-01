export function encodeCursor(data: Record<string, unknown>): string {
  const json = JSON.stringify(data);
  return Buffer.from(json).toString('base64');
}

export function decodeCursor(cursor: string): Record<string, unknown> {
  const json = Buffer.from(cursor, 'base64').toString('utf8');
  try {
    return JSON.parse(json);
  } catch (error) {
    throw new Error('Invalid cursor format');
  }
}

export function buildCursorQuery(cursor: string | undefined, sortField: string = 'createdAt', order: 'asc' | 'desc' = 'desc'): Record<string, unknown> {
  if (!cursor) {
    return {};
  }
  
  const decoded = decodeCursor(cursor);
  const cursorValue = decoded[sortField];
  const cursorId = decoded._id;
  
  if (cursorValue === undefined || cursorId === undefined) {
    return {};
  }
  
  const operator = order === 'asc' ? '$gt' : '$lt';
  
  return {
    $or: [
      { [sortField]: { [operator]: cursorValue } },
      {
        [sortField]: cursorValue,
        _id: { $gt: cursorId }
      }
    ]
  };
}
