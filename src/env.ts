import { createEnv } from '@t3-oss/env-core'
import * as v from 'valibot'

// Exact origin: no path, query, fragment or credentials. `URL.origin` drops all of them.
function isOrigin(value: string) {
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value
  } catch {
    return false
  }
}

export const env = createEnv({
  // Default handler logs raw input, which can hold credentials. Report name and message only.
  onValidationError: (issues) => {
    const lines = issues.map((issue) => {
      const last = issue.path?.at(-1)
      const name = typeof last === 'object' ? last.key : last
      return `${String(name ?? 'unknown')}: ${issue.message}`
    })
    throw new Error(`Invalid environment variables\n${lines.join('\n')}`)
  },
  server: {
    SERVER_URL: v.pipe(v.string(), v.check(isOrigin, 'must be an http(s) origin without path')),
  },

  /**
   * The prefix that client-side variables must have. This is enforced both at
   * a type-level and at runtime.
   */
  clientPrefix: 'VITE_',

  client: {
    VITE_APP_TITLE: v.optional(v.pipe(v.string(), v.minLength(1))),
  },

  /**
   * What object holds the environment variables at runtime. This is usually
   * `process.env` or `import.meta.env`.
   */
  runtimeEnv: {
    ...import.meta.env,
    // import.meta.env hides non-VITE_ names. `process` does not exist in a browser.
    SERVER_URL: typeof process === 'undefined' ? undefined : process.env.SERVER_URL,
  },

  /**
   * By default, this library will feed the environment variables directly to
   * the Valibot validator.
   *
   * This means that if you have an empty string for a value that is supposed
   * to be a number (e.g. `PORT=` in a ".env" file), Valibot will incorrectly flag
   * it as a type mismatch violation. Additionally, if you have an empty string
   * for a value that is supposed to be a string with a default value (e.g.
   * `DOMAIN=` in an ".env" file), the default value will never be applied.
   *
   * In order to solve these issues, we recommend that all new projects
   * explicitly specify this option as true.
   */
  emptyStringAsUndefined: true,
})
