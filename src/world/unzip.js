/** Loads a gzip file of ours. They are packed by hand, because servers do not compress unknown types. */
export async function unzip(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
