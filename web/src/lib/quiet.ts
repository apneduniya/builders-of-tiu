// Waiting for a good moment: work that would freeze the page goes where nobody is touching it.

/** The browser has nothing to do. Safari has no requestIdleCallback: the next task will do. */
export const idle = (timeout = 2000) =>
  new Promise<void>((done) => {
    if (typeof requestIdleCallback === "function")
      requestIdleCallback(() => done(), { timeout });
    else setTimeout(done, 1);
  });

const INPUT = ["pointerdown", "pointermove", "keydown", "wheel", "scroll"];

/** Someone touched, scrolled, typed or moved the mouse. */
export const touched = () =>
  new Promise<void>((done) => {
    const o = { capture: true, passive: true } as const;
    const once = () => {
      for (const e of INPUT) window.removeEventListener(e, once, o);
      done();
    };
    for (const e of INPUT) window.addEventListener(e, once, o);
  });

/** Nobody has touched, scrolled or typed for `still` ms; after `most` ms it stops waiting for that. */
export function untouched(still: number, most: number): Promise<void> {
  return new Promise((done) => {
    const o = { capture: true, passive: true } as const;
    let t = 0;
    const finish = () => {
      clearTimeout(t);
      clearTimeout(last);
      for (const e of INPUT) window.removeEventListener(e, again, o);
      done();
    };
    const again = () => {
      clearTimeout(t);
      t = window.setTimeout(finish, still);
    };
    const last = window.setTimeout(finish, most);
    for (const e of INPUT) window.addEventListener(e, again, o);
    again();
  });
}
