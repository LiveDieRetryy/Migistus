export async function parseApiResponse(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      response.ok
        ? 'Unexpected response from server'
        : text.replace(/<[^>]*>/g, '').slice(0, 200) || 'Request failed'
    );
  }
}
