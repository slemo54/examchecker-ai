import { supabase } from './supabase';

const bucketName = process.env.SUPABASE_BUCKET_NAME || 'exam-checker';

export async function generatePresignedUploadUrl(fileName: string, contentType: string, isPublic = false) {
  const prefix = isPublic ? 'public/uploads' : 'uploads';
  const cloud_storage_path = `${prefix}/${Date.now()}-${fileName}`;
  
  // Supabase storage signed upload URL
  const { data, error } = await supabase.storage
    .from(bucketName)
    .createSignedUploadUrl(cloud_storage_path);

  if (error) {
    throw new Error(`Supabase upload error: ${error.message}`);
  }

  return { uploadUrl: data.signedUrl, cloud_storage_path };
}

export async function getFileUrl(cloud_storage_path: string, isPublic = false) {
  if (isPublic) {
    const { data } = supabase.storage
      .from(bucketName)
      .getPublicUrl(cloud_storage_path);
    return data.publicUrl;
  }

  // For private files, generate a signed URL (valid for 1 hour)
  const { data, error } = await supabase.storage
    .from(bucketName)
    .createSignedUrl(cloud_storage_path, 3600);

  if (error) {
    throw new Error(`Supabase signed URL error: ${error.message}`);
  }

  return data.signedUrl;
}

export async function getFileBuffer(cloud_storage_path: string): Promise<Buffer> {
  const { data, error } = await supabase.storage
    .from(bucketName)
    .download(cloud_storage_path);

  if (error) {
    throw new Error(`Supabase download error: ${error.message}`);
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteFile(cloud_storage_path: string) {
  const { error } = await supabase.storage
    .from(bucketName)
    .remove([cloud_storage_path]);

  if (error) {
    throw new Error(`Supabase delete error: ${error.message}`);
  }
}
