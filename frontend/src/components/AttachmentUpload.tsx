import React, { useState, useRef } from 'react'
import { Paperclip, X, FileText, Image as ImageIcon, File } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { validateFiles, createPreview } from '@/utils/attachmentUpload'

export interface AttachmentFile {
  id: string
  file: File
  preview?: string
  progress: number
  uploaded: boolean
  url?: string
  path?: string
  error?: string
}

interface AttachmentUploadProps {
  onFilesChange?: (files: AttachmentFile[]) => void
  maxFiles?: number
  disabled?: boolean
}

export function AttachmentUpload({
  onFilesChange,
  maxFiles = 3,
  disabled = false
}: AttachmentUploadProps) {
  const [files, setFiles] = useState<AttachmentFile[]>([])
  const [error, setError] = useState<string | null>(null)
  const [showRemoveDialog, setShowRemoveDialog] = useState(false)
  const [fileToRemove, setFileToRemove] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || [])
    
    if (selectedFiles.length === 0) return

    // Check if adding these files would exceed the limit
    if (files.length + selectedFiles.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed. Currently have ${files.length} file(s).`)
      return
    }

    // Validate files
    const validation = validateFiles(selectedFiles)
    if (!validation.valid) {
      setError(validation.error || 'Invalid files')
      return
    }

    // Clear any previous errors
    setError(null)

    // Create attachment file objects
    const newFiles: AttachmentFile[] = selectedFiles.map(file => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      file,
      preview: createPreview(file),
      progress: 0,
      uploaded: false
    }))

    const updatedFiles = [...files, ...newFiles]
    setFiles(updatedFiles)
    onFilesChange?.(updatedFiles)

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleRemoveFile = (fileId: string) => {
    setFileToRemove(fileId)
    setShowRemoveDialog(true)
  }

  const confirmRemoveFile = () => {
    if (!fileToRemove) return

    const fileToDelete = files.find(f => f.id === fileToRemove)
    
    // Revoke preview URL if it exists
    if (fileToDelete?.preview) {
      URL.revokeObjectURL(fileToDelete.preview)
    }

    const updatedFiles = files.filter(f => f.id !== fileToRemove)
    setFiles(updatedFiles)
    onFilesChange?.(updatedFiles)
    setShowRemoveDialog(false)
    setFileToRemove(null)
    setError(null)
  }

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4" />
    }
    if (file.type === 'application/pdf') {
      return <FileText className="h-4 w-4" />
    }
    return <File className="h-4 w-4" />
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const canAddMore = files.length < maxFiles

  return (
    <div className="space-y-4">
      {/* Attachment Button */}
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled || !canAddMore}
          accept="*/*"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || !canAddMore}
          className="gap-2"
        >
          <Paperclip className="h-4 w-4" />
          Attach Files
        </Button>
        {files.length > 0 && (
          <Badge variant="secondary">
            {files.length} / {maxFiles}
          </Badge>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((attachmentFile) => (
            <div
              key={attachmentFile.id}
              className="flex items-start gap-3 p-3 border rounded-lg bg-card"
            >
              {/* Preview or Icon */}
              <div className="flex-shrink-0">
                {attachmentFile.preview ? (
                  <img
                    src={attachmentFile.preview}
                    alt={attachmentFile.file.name}
                    className="w-12 h-12 object-cover rounded"
                  />
                ) : (
                  <div className="w-12 h-12 flex items-center justify-center bg-muted rounded">
                    {getFileIcon(attachmentFile.file)}
                  </div>
                )}
              </div>

              {/* File Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {attachmentFile.file.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(attachmentFile.file.size)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveFile(attachmentFile.id)}
                    disabled={disabled}
                    className="flex-shrink-0 h-8 w-8 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Progress Bar (shown during upload) */}
                {attachmentFile.progress > 0 && attachmentFile.progress < 100 && (
                  <div className="mt-2">
                    <Progress value={attachmentFile.progress} className="h-1" />
                  </div>
                )}

                {/* Upload Status */}
                {attachmentFile.uploaded && (
                  <Badge variant="default" className="mt-2">
                    Uploaded
                  </Badge>
                )}

                {attachmentFile.error && (
                  <p className="text-xs text-destructive mt-1">
                    {attachmentFile.error}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Remove Confirmation Dialog */}
      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove attachment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the file from your attachments. You can add it again later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setFileToRemove(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemoveFile}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default AttachmentUpload
