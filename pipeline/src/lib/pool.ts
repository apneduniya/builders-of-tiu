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

/** Lets `n` run at a time, whoever asks; the rest wait their turn. */
export function gate(n: number) {
  let free = n;
  const queue: (() => void)[] = [];
  return async <T>(f: () => Promise<T>): Promise<T> => {
    if (free > 0) free--;
    else await new Promise<void>((go) => queue.push(go));
    try {
      return await f();
    } finally {
      const next = queue.shift();
      if (next) next(); // takes this place
      else free++;
    }
  };
}
