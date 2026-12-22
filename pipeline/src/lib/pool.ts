/** Runs `f` over `items`, at most `n` at a time, starting them in order. The first error stops the run. */
export async function pool<T>(items: Iterable<T>, n: number, f: (item: T, i: number) => Promise<void>): Promise<void> {
  let i = 0;
  const it = items[Symbol.iterator]();
  let failed = false;
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let x = it.next(); !x.done && !failed; x = it.next())
        await f(x.value, i++).catch((e) => {
          failed = true;
          throw e;
        });
    }),
  );
}
