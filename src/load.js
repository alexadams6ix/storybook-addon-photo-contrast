/** Any file as a data: address. A drawing is closed to the network, so everything has to be inside it. */
export async function load(address, options) {
  const answer = await fetch(address, { signal: AbortSignal.timeout(10_000), ...options });
  if (!answer.ok) throw new Error(answer.statusText);
  const blob = await answer.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
