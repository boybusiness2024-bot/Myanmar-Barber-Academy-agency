interface Env {
  MBA_BUCKET: R2Bucket;
  R2_PUBLIC_URL: string;
}

const ALLOWED_FOLDERS = new Set(['logos', 'profiles', 'attachments']);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const formData = await context.request.formData();
    const file = formData.get('file');
    const folderRaw = String(formData.get('folder') || 'attachments');
    const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : 'attachments';

    if (!(file instanceof File)) {
      return Response.json(
        { error: 'No file provided in form data.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return Response.json(
        { error: 'File exceeds maximum allowed size of 10MB.' },
        { status: 413 }
      );
    }

    if (!context.env.MBA_BUCKET) {
      return Response.json(
        { error: 'Cloudflare R2 bucket binding (MBA_BUCKET) is not configured.' },
        { status: 500 }
      );
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;

    await context.env.MBA_BUCKET.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type || 'application/octet-stream',
      },
    });

    const baseUrl = (context.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
    const publicUrl = baseUrl ? `${baseUrl}/${key}` : `/api/file?key=${encodeURIComponent(key)}`;

    return Response.json({
      url: publicUrl,
      key,
    });
  } catch (err) {
    return Response.json(
      {
        error: err instanceof Error ? err.message : 'Failed to upload file to R2',
      },
      { status: 500 }
    );
  }
};
