async function formatSource(fileName: string, input: string): Promise<string> {
  const { format } = await import("oxfmt");
  const { code, errors } = await format(fileName, input, { printWidth: 80 });
  // Syntax diagnostics are expected when trying to format arbitrary text.
  return errors.length === 0 ? code : input;
}

/** Formats GraphQL, returning the original input on syntax diagnostics. */
export function graphql(input: string): Promise<string> {
  return formatSource("input.graphql", input);
}
