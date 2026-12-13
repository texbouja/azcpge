/** jsdom, réduit à ce dont la construction se sert : le projet n'en a pas les types. */
declare module 'jsdom' {
  export class JSDOM {
    constructor(html?: string);
    readonly window: Window & typeof globalThis;
  }
}
