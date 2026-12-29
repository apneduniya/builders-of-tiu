/** One person from the list; null when it has nobody by that id. */
export const personOf = <P>(
  index: { people: Record<string, P> },
  id: string | null,
): P | null =>
  id && Object.hasOwn(index.people, id) ? index.people[id]! : null;
