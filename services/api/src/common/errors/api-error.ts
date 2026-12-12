// Every error the API sends is `{ code }` (plus `question` on the per-question ones): the web translates it.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly question?: number,
  ) {
    super(code)
  }

  body(): { code: string; question?: number } {
    return this.question === undefined ? { code: this.code } : { code: this.code, question: this.question }
  }
}

export function fail(status: number, code: string, question?: number): never {
  throw new ApiError(status, code, question)
}
