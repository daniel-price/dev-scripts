async function formatSource(fileName: string, input: string): Promise<string> {
  try {
    const { format } = await import("oxfmt");
    const { code, errors } = await format(fileName, input, { printWidth: 80 });
    return errors.length === 0 ? code : input;
  } catch {
    return input;
  }
}

/** Formats GraphQL, returning the original input if it cannot be formatted. */
export function graphql(input: string): Promise<string> {
  return formatSource("input.graphql", input);
}
