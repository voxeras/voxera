/**
 * A chainable stand-in for a Mongoose query: any of `.select() .sort() .limit()
 * .skip() .lean() .populate() .exec()` returns the same object, and awaiting it
 * resolves to `rows`. Lets tests stub `Model.find()` without mirroring the exact chain.
 */
export function mockQuery<T>(rows: T) {
  const query: Record<string, unknown> = {};
  for (const method of ['select', 'sort', 'limit', 'skip', 'lean', 'populate', 'where', 'session']) {
    query[method] = () => query;
  }
  query.exec = () => Promise.resolve(rows);
  query.then = (resolve: (value: T) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(rows).then(resolve, reject);
  return query as any;
}
