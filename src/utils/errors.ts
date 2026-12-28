export class OpenBankError extends Error {
  readonly code: string;
  readonly suggestion: string;

  constructor(message: string, code = "OPENBANK_ERROR", suggestion = "Check the tool inputs and provider configuration.") {
    super(message);
    this.name = "OpenBankError";
    this.code = code;
    this.suggestion = suggestion;
  }
}

export function toActionableMessage(error: unknown): string {
  if (error instanceof OpenBankError) {
    return `${error.message} ${error.suggestion}`.trim();
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Unexpected error while processing the request.";
}
