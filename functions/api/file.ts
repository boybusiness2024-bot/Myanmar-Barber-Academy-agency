interface Env {
  MBA_BUCKET: R2Bucket;
}

/**
 * Fallback file proxy for Cloudflare R2 objects if a custom R2 public domain
 * (R2_PUBLIC_URL) is not configured yet.
 */
export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const key = url.searchParams.get('key');

  if (!key) {
    return new Response('Missing key', { status: 400 });
  }

  if (!context.env.MBA_BUCKET) {
    return new Response('R2 bucket not configured', { status: 500 });
  }

  const object = await context.env.MBA_BUCKET.get(key);
  if (!object) {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'public, max-age=31536000, immutable');

  return new Response(object.body, { headers });
};
