import { supabase } from '@/lib/supabase'

export interface AttachmentFile {
  id: string
  file: File
  preview?: string
  uploading?: boolean
  uploaded?: boolean
  url?: string
  error?: string
}

export interface UploadOptions {
  projectId: string
  taskId: string
  commentId: string
}

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_FILES = 3
const BUCKET_NAME = 'attachments'

/**
 * Generate a unique 4-character hash for the filename
 */
function generateFileHash(): string {
  return Math.random().toString(36).substring(2, 6)
}

/**
 * Validate file before upload
 */
export function validateFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds 5MB limit (${(file.size / 1024 / 1024).toFixed(2)}MB)`
    }
  }
  return { valid: true }
}

/**
 * Validate array of files
 */
export function validateFiles(files: File[]): { valid: boolean; error?: string } {
  if (files.length > MAX_FILES) {
    return {
      valid: false,
      error: `Maximum ${MAX_FILES} files allowed`
    }
  }

  for (const file of files) {
    const validation = validateFile(file)
    if (!validation.valid) {
      return validation
    }
  }

  return { valid: true }
}

/**
 * Create preview URL for image files
 */
export function createPreview(file: File): string | undefined {
  if (file.type.startsWith('image/')) {
    return URL.createObjectURL(file)
  }
  return undefined
}

/**
 * Get file extension from filename
 */
function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.')
  return lastDot !== -1 ? filename.substring(lastDot) : ''
}

/**
 * Build the storage path for a file
 * Format: projectId/taskId/commentId/filename-hash.ext
 */
export function buildFilePath(options: UploadOptions, filename: string): string {
  const hash = generateFileHash()
  const extension = getFileExtension(filename)
  const nameWithoutExt = filename.substring(0, filename.lastIndexOf('.')) || filename
  const hashedFilename = `${nameWithoutExt}-${hash}${extension}`
  
  return `${options.projectId}/${options.taskId}/${options.commentId}/${hashedFilename}`
}

/**
 * Upload a single file to Supabase storage
 */
export async function uploadFile(
  file: File,
  options: UploadOptions,
  onProgress?: (progress: number) => void
): Promise<{ success: boolean; url?: string; error?: string; path?: string }> {
  try {
    const validation = validateFile(file)
    if (!validation.valid) {
      return { success: false, error: validation.error }
    }

    const filePath = buildFilePath(options, file.name)

    // Simulate progress if callback provided
    if (onProgress) {
      onProgress(0)
      setTimeout(() => onProgress(50), 100)
    }

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      })

    if (error) {
      console.error('Upload error:', error)
      return { success: false, error: error.message }
    }

    if (onProgress) {
      onProgress(100)
    }

    // Get public URL
    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath)

    return {
      success: true,
      url: publicUrlData.publicUrl,
      path: filePath
    }
  } catch (error) {
    console.error('Upload exception:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }
  }
}

/**
 * Upload multiple files to Supabase storage
 */
export async function uploadFiles(
  files: File[],
  options: UploadOptions,
  onProgress?: (fileIndex: number, progress: number) => void
): Promise<{
  success: boolean
  results: Array<{ file: File; url?: string; path?: string; error?: string }>
  errors: string[]
}> {
  const validation = validateFiles(files)
  if (!validation.valid) {
    return {
      success: false,
      results: [],
      errors: [validation.error!]
    }
  }

  const results = []
  const errors = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const result = await uploadFile(file, options, (progress) => {
      onProgress?.(i, progress)
    })

    if (result.success) {
      results.push({
        file,
        url: result.url,
        path: result.path
      })
    } else {
      results.push({
        file,
        error: result.error
      })
      errors.push(`${file.name}: ${result.error}`)
    }
  }

  return {
    success: errors.length === 0,
    results,
    errors
  }
}

/**
 * Delete a file from Supabase storage
 */
export async function deleteFile(filePath: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.storage.from(BUCKET_NAME).remove([filePath])

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }
  }
}

/**
 * Delete multiple files from Supabase storage
 */
export async function deleteFiles(filePaths: string[]): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.storage.from(BUCKET_NAME).remove(filePaths)

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }
  }
}
