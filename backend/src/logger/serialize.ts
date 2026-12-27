export function serialize(
  value: unknown,
  fallback = '"[Unserializable]"',
): string {
  try {
    return (
      JSON.stringify(value, (_, item: unknown) => {
        if (item instanceof Error) {
          return { name: item.name, message: item.message, stack: item.stack };
        }
        return typeof item === 'bigint' ? String(item) : item;
      }) ?? String(value)
    );
  } catch {
    return fallback;
  }
}
