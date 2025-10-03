import React, { useState, useRef } from 'react'
import { Paperclip, X, Image as ImageIcon, FileText, File } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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

export interface CommentAttachment {
  id: string
  file: File
  preview?: string
}

interface CommentBoxProps {
  onSubmit: (comment: { text: string; attachments: CommentAttachment[] }) => void
  placeholder?: string
  maxFiles?: number
  disabled?: boolean
}

export function CommentBox({
  onSubmit,
  placeholder = 'Write a comment...',
  maxFiles = 3,
  disabled = false
}: CommentBoxProps) {
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<CommentAttachment[]>([])
  const [error, setError] = useState<string | null>(null)
  const [showRemoveDialog, setShowRemoveDialog] = useState(false)
  const [attachmentToRemove, setAttachmentToRemove] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || [])
    
    if (selectedFiles.length === 0) return

    // Check if adding these files would exceed the limit
    if (attachments.length + selectedFiles.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed. Currently have ${attachments.length} file(s).`)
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

    // Create attachment objects
    const newAttachments: CommentAttachment[] = selectedFiles.map(file => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      file,
      preview: createPreview(file)
    }))

    setAttachments([...attachments, ...newAttachments])

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    // Only set dragging to false if we're leaving the drop zone itself
    if (e.currentTarget === dropZoneRef.current) {
      setIsDragging(false)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = e.dataTransfer.files
    if (!files || files.length === 0) return

    const fileArray = Array.from(files)
    
    // Check if adding these files would exceed the limit
    if (attachments.length + fileArray.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed. Currently have ${attachments.length} file(s).`)
      return
    }

    // Validate files
    const validation = validateFiles(fileArray)
    if (!validation.valid) {
      setError(validation.error || 'Invalid files')
      return
    }

    // Clear any previous errors
    setError(null)

    // Create attachment objects
    const newAttachments: CommentAttachment[] = fileArray.map(file => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      file,
      preview: createPreview(file)
    }))

    setAttachments([...attachments, ...newAttachments])
  }

  const handleRemoveAttachment = (attachmentId: string) => {
    setAttachmentToRemove(attachmentId)
    setShowRemoveDialog(true)
  }

  const confirmRemoveAttachment = () => {
    if (!attachmentToRemove) return

    const attachment = attachments.find(a => a.id === attachmentToRemove)
    
    // Revoke preview URL if it exists
    if (attachment?.preview) {
      URL.revokeObjectURL(attachment.preview)
    }

    setAttachments(attachments.filter(a => a.id !== attachmentToRemove))
    setShowRemoveDialog(false)
    setAttachmentToRemove(null)
    setError(null)
  }

  const handleSubmit = () => {
    if (!text.trim() && attachments.length === 0) {
      setError('Please enter a comment or attach files')
      return
    }

    onSubmit({
      text: text.trim(),
      attachments
    })

    // Reset form
    setText('')
    setAttachments([])
    setError(null)
  }

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) {
      return <ImageIcon className="h-3 w-3" />
    }
    if (file.type === 'application/pdf') {
      return <FileText className="h-3 w-3" />
    }
    return <File className="h-3 w-3" />
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const canAddMore = attachments.length < maxFiles

  return (
    <div className="space-y-3">
      {/* Text Input with Drag & Drop */}
      <div
        ref={dropZoneRef}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={`relative transition-all ${
          isDragging ? 'ring-2 ring-primary ring-offset-2' : ''
        }`}
      >
        <Textarea
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          className="min-h-[80px] resize-none"
        />
        {isDragging && (
          <div className="absolute inset-0 flex items-center justify-center bg-primary/10 border-2 border-dashed border-primary rounded-md pointer-events-none">
            <p className="text-sm font-medium text-primary">Drop files here</p>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <Alert variant="destructive" className="py-2">
          <AlertDescription className="text-sm">{error}</AlertDescription>
        </Alert>
      )}

      {/* Attachments List */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="relative group flex items-center gap-2 p-2 pr-8 border rounded-lg bg-card hover:bg-accent/50 transition-colors"
            >
              {/* Preview or Icon */}
              {attachment.preview ? (
                <img
                  src={attachment.preview}
                  alt={attachment.file.name}
                  className="w-10 h-10 object-cover rounded"
                />
              ) : (
                <div className="w-10 h-10 flex items-center justify-center bg-muted rounded">
                  {getFileIcon(attachment.file)}
                </div>
              )}

              {/* File Info */}
              <div className="flex flex-col min-w-0">
                <p className="text-xs font-medium truncate max-w-[120px]">
                  {attachment.file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(attachment.file.size)}
                </p>
              </div>

              {/* Remove Button */}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveAttachment(attachment.id)}
                disabled={disabled}
                className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* Attach Button */}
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
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || !canAddMore}
            className="gap-1 h-8"
          >
            <Paperclip className="h-4 w-4" />
          </Button>

          {/* File Count Badge */}
          {attachments.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {attachments.length} / {maxFiles}
            </Badge>
          )}
        </div>

        {/* Submit Button */}
        <Button
          onClick={handleSubmit}
          disabled={disabled || (!text.trim() && attachments.length === 0)}
          size="sm"
        >
          Post Comment
        </Button>
      </div>

      {/* Remove Confirmation Dialog */}
      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove attachment?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the file from your comment. You can add it again later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setAttachmentToRemove(null)}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemoveAttachment}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default CommentBox
