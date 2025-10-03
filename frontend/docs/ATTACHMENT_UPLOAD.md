# Attachment Upload Feature - Setup Guide

## Overview

This feature allows users to upload files (up to 3 files, 5MB each) to Supabase Storage within comments. The component includes image thumbnail previews, progress tracking, and error handling.

## Architecture

### Files Created

1. **`src/components/AttachmentUpload.tsx`** - Original upload component (standalone)
2. **`src/components/CommentBox.tsx`** - Integrated comment input with attachments
3. **`src/components/CommentDisplay.tsx`** - Display comments with attachments
4. **`src/utils/attachmentUpload.ts`** - Utility functions for file operations
5. **`src/pages/CommentsAttachmentDemo.tsx`** - Full demo page with comment workflow
6. **Shadcn Components Added**:
   - `progress` - Upload progress bar
   - `alert` / `alert-dialog` - Error/success messages and confirmations
   - `badge` - Status indicators

### Storage Structure

Files are stored in Supabase Storage with the following path structure:

```
attachments/
  └── {projectId}/        (e.g., PRJ-000001)
      └── {taskId}/       (e.g., TSK-000001)
          └── {commentId}/ (e.g., CMT-123456)
              └── {filename}-{hash}.{ext}
```

**Example:** `PRJ-000001/TSK-000001/CMT-123456/screenshot-a3f2.png`

**Note:** The hash is a random 4-character string appended to the original filename.

## Supabase Setup

### 1. Create Storage Bucket

In your Supabase dashboard:

1. Go to **Storage** section
2. Click **Create Bucket**
3. Name: `attachments`
4. Public bucket: **Yes** ✓
5. Click **Create**

### 2. Set Bucket Policies (Already Public)

Since you've set the bucket to allow any file type and made it public, the default policies should work. But if you need to set them manually:

```sql
-- Allow public read access
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'attachments' );

-- Allow authenticated users to upload
CREATE POLICY "Authenticated users can upload"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'attachments' 
  AND auth.role() = 'authenticated'
);

-- Allow users to delete their own files
CREATE POLICY "Users can delete own files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'attachments' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);
```

### 3. Verify Environment Variables

Ensure these are set in your `.env` file:

```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Features

### Component Features

- ✅ **Paperclip icon trigger** - Opens file selection dialog
- ✅ **File validation** - Max 3 files, 5MB each
- ✅ **Image thumbnails** - Preview images before upload
- ✅ **File icons** - Show appropriate icons for non-images
- ✅ **Remove before upload** - Delete files before uploading
- ✅ **Progress tracking** - Visual upload progress
- ✅ **Error handling** - Clear error messages
- ✅ **Upload confirmation** - Separate select and upload steps

### File Type Support

- **Images**: Shows thumbnail preview (jpg, jpeg, png, gif, webp, svg)
- **Documents**: Shows file icon (pdf, doc, txt, etc.)
- **All types**: Any file type is allowed

## Usage

### Testing the Feature

1. Start your development server:

   ```bash
   cd frontend
   bun run dev
   ```

2. Navigate to: `http://localhost:5173/comments-attachment`

3. Test scenarios:
   - ✅ Upload 1-3 files
   - ✅ Try uploading > 3 files (should show error)
   - ✅ Try uploading file > 5MB (should show error)
   - ✅ Upload images (should see thumbnails)
   - ✅ Upload PDFs/docs (should see file icons)
   - ✅ Remove files before upload
   - ✅ View uploaded file URLs
   - ✅ Check files in Supabase Storage dashboard

### Integrating into Comments

When you're ready to integrate this into your actual comments feature:

```tsx
import { AttachmentUpload, AttachmentFile } from '@/components/AttachmentUpload'
import { uploadFiles } from '@/utils/attachmentUpload'

function CommentForm() {
  const [attachments, setAttachments] = useState<AttachmentFile[]>([])

  const handleSubmitComment = async () => {
    // Upload files first
    if (attachments.length > 0) {
      const uploadOptions = {
        userId: currentUser.id,
        projectId: currentProject.id,
        commentId: newCommentId // Generate or get from your backend
      }

      const results = await uploadFiles(
        attachments.map(a => a.file),
        uploadOptions
      )

      if (!results.success) {
        // Handle upload errors
        console.error(results.errors)
        return
      }

      // Get URLs of uploaded files
      const fileUrls = results.results
        .filter(r => r.url)
        .map(r => r.url)

      // Save comment with file URLs to your database
      await saveComment({
        text: commentText,
        attachments: fileUrls
      })
    }
  }

  return (
    <div>
      <textarea value={commentText} onChange={...} />
      <AttachmentUpload 
        onFilesChange={setAttachments}
        maxFiles={3}
      />
      <button onClick={handleSubmitComment}>Post Comment</button>
    </div>
  )
}
```

## API Reference

### `AttachmentUpload` Component Props

```typescript
interface AttachmentUploadProps {
  onFilesChange?: (files: AttachmentFile[]) => void
  maxFiles?: number // Default: 3
  disabled?: boolean // Default: false
}
```

### Utility Functions

#### `uploadFile(file, options, onProgress?)`

Uploads a single file to Supabase Storage.

```typescript
const result = await uploadFile(file, {
  userId: 'user-123',
  projectId: 'project-456',
  commentId: 'comment-789'
}, (progress) => {
  console.log(`Progress: ${progress}%`)
})
```

#### `uploadFiles(files, options, onProgress?)`

Uploads multiple files to Supabase Storage.

```typescript
const results = await uploadFiles(files, options, (fileIndex, progress) => {
  console.log(`File ${fileIndex}: ${progress}%`)
})
```

#### `deleteFile(filePath)`

Deletes a single file from Supabase Storage.

```typescript
const result = await deleteFile('user-123/project-456/comment-789/hash-file.png')
```

## Error Handling

The component handles the following error cases:

- ❌ File size exceeds 5MB
- ❌ More than 3 files selected
- ❌ Upload fails (network error, permissions, etc.)
- ❌ Invalid file path

## Future Enhancements

Potential improvements:

- 🔄 Drag and drop support
- 🔄 Multiple file download (zip)
- 🔄 File preview modal for PDFs/docs
- 🔄 Edit file names before upload
- 🔄 Paste images from clipboard
- 🔄 Auto-retry failed uploads

## Troubleshooting

### Files not uploading?

1. Check Supabase dashboard - is the `attachments` bucket created?
2. Verify environment variables are set correctly
3. Check browser console for errors
4. Ensure bucket policies allow uploads

### Preview not showing?

- Only images show previews
- Other file types show icons
- Check if the file is actually an image MIME type

### Getting "quota exceeded" errors?

- Check your Supabase storage quota
- Consider adding file type restrictions
- Implement cleanup for old files

## Notes

- This is currently a standalone demo feature
- Mock IDs are used for the demo page
- Integration with real comments will require:
  - Actual user authentication
  - Comment ID generation
  - Database schema for storing attachment references
  - Cleanup logic when comments are deleted
