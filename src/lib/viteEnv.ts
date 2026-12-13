/** The build's VITE_ variables, each a string or missing (vite/client types every one of them as any). */
export const viteEnv = (): Record<string, string | undefined> => import.meta.env;
