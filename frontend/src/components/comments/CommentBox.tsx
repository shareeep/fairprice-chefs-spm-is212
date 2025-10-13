import React, { useState, useRef, useEffect } from 'react'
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
import { MentionableUser } from '@/types/comment'
import { MentionAutocomplete } from '@/components/comments/MentionAutocomplete'

export interface CommentAttachment {
  id: string
  file: File
  preview?: string
}

interface CommentBoxProps {
  onSubmit: (comment: { 
    text: string
    attachments: CommentAttachment[]
    mentionedUserIds: Array<{ user_id: string; username: string }>
  }) => void
  placeholder?: string
  maxFiles?: number
  disabled?: boolean
  mentionableUsers?: MentionableUser[] // Users that can be mentioned
}

export function CommentBox({
  onSubmit,
  placeholder = 'Write a comment...',
  maxFiles = 3,
  disabled = false,
  mentionableUsers = []
}: CommentBoxProps) {
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<CommentAttachment[]>([])
  const [error, setError] = useState<string | null>(null)
  const [showRemoveDialog, setShowRemoveDialog] = useState(false)
  const [attachmentToRemove, setAttachmentToRemove] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  
  // Mention autocomplete state
  const [showMentions, setShowMentions] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionStartPos, setMentionStartPos] = useState(0)

  // Detect @ mentions in text
  useEffect(() => {
    if (!textareaRef.current) return

    const textarea = textareaRef.current
    const cursorPos = textarea.selectionStart
    const textBeforeCursor = text.substring(0, cursorPos)
    
    // Find the last @ before cursor that's not part of a completed mention
    const lastAtIndex = textBeforeCursor.lastIndexOf('@')
    
    if (lastAtIndex !== -1 && lastAtIndex === cursorPos - 1) {
      // User just typed @
      setShowMentions(true)
      setMentionQuery('')
      setMentionStartPos(lastAtIndex)
    } else if (lastAtIndex !== -1 && cursorPos > lastAtIndex) {
      // Check if there's text after @ (the mention query)
      const afterAt = textBeforeCursor.substring(lastAtIndex + 1)
      
      // Show mentions if: no spaces after @ and query is reasonable length
      if (!afterAt.includes(' ') && afterAt.length <= 30) {
        setShowMentions(true)
        setMentionQuery(afterAt)
        setMentionStartPos(lastAtIndex)
      } else {
        setShowMentions(false)
      }
    } else {
      setShowMentions(false)
    }
  }, [text])

  // Handle mention selection
  const handleMentionSelect = (user: MentionableUser) => {
    if (!textareaRef.current) return

    const cursorPos = textareaRef.current.selectionStart
    const beforeMention = text.substring(0, mentionStartPos)
    const afterMention = text.substring(cursorPos)
    
    // Insert @username and add a space
    const newText = `${beforeMention}@${user.username} ${afterMention}`
    setText(newText)
    
    // Close autocomplete
    setShowMentions(false)
    setMentionQuery('')
    
    // Set cursor position after the mention
    const newCursorPos = mentionStartPos + user.username.length + 2
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus()
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos)
      }
    }, 0)
  }

  // Extract mentioned users (user_id and username) from text
  const extractMentionedUsers = (commentText: string): Array<{ user_id: string; username: string }> => {
    const mentionedUsers: Array<{ user_id: string; username: string }> = []
    
    // For each mentionable user, check if their username appears after @ in the text
    // Sort by username length (longest first) to match "John Doe" before "John"
    const sortedUsers = [...mentionableUsers].sort((a, b) => b.username.length - a.username.length)
    
    for (const user of sortedUsers) {
      // Escape special regex characters in username
      const escapedUsername = user.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      // Match @username followed by a space, punctuation, or end of string
      const regex = new RegExp(`@${escapedUsername}(?=\\s|[.,!?]|$)`, 'g')
      
      if (regex.test(commentText)) {
        // Check if not already added
        if (!mentionedUsers.some(m => m.user_id === user.user_id)) {
          mentionedUsers.push({
            user_id: user.user_id,
            username: user.username
          })
        }
      }
    }
    
    return mentionedUsers
  }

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

    // Extract mentioned users from the text
    const mentionedUsers = extractMentionedUsers(text)

    onSubmit({
      text: text.trim(),
      attachments,
      mentionedUserIds: mentionedUsers,
    })

    // Reset form
    setText('')
    setAttachments([])
    setError(null)
    setShowMentions(false)
    setMentionQuery('')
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
      {/* Unified Container with Single Border */}
      <div
        ref={dropZoneRef}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={`border rounded-md transition-all ${
          isDragging ? 'ring-2 ring-primary ring-offset-2' : 'border-input'
        }`}
      >
        {/* Textarea - No border, fills container top portion */}
        <Textarea
          ref={textareaRef}
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Submit on Enter (unless Shift+Enter for new line or mention dropdown is open)
            if (e.key === 'Enter' && !e.shiftKey && !showMentions) {
              e.preventDefault()
              handleSubmit()
            }
          }}
          disabled={disabled}
          className="min-h-[80px] resize-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0 rounded-b-none"
        />
        
        {/* File Input (Hidden) */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled || !canAddMore}
          accept="*/*"
        />
        
        {/* Action Bar - Separated from textarea with border-top */}
        <div className="flex items-center justify-between border-t border-input bg-muted/30 px-3 py-2">
          <div className="flex items-center gap-2">
            {/* Attach Button */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
              disabled={disabled || !canAddMore}
              className="h-8 w-8 p-0 cursor-pointer"
              title="Attach files"
            >
              <Paperclip className="h-4 w-4" />
            </Button>

            {/* File Count Badge */}
            {attachments.length > 0 && (
              <Badge variant="secondary" className="text-xs h-6">
                {attachments.length} / {maxFiles}
              </Badge>
            )}
          </div>

          {/* Submit Button */}
          <Button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              handleSubmit()
            }}
            disabled={disabled || (!text.trim() && attachments.length === 0)}
            size="sm"
            className="h-8 cursor-pointer"
          >
            Post Comment
          </Button>
        </div>

        {isDragging && (
          <div className="absolute inset-0 flex items-center justify-center bg-primary/10 border-2 border-dashed border-primary rounded-md pointer-events-none">
            <p className="text-sm font-medium text-primary">Drop files here</p>
          </div>
        )}
      </div>

      {/* Mention Autocomplete - Portal-based positioning */}
      {showMentions && mentionableUsers.length > 0 && textareaRef.current && (
        <MentionAutocomplete
          users={mentionableUsers}
          query={mentionQuery}
          onSelect={handleMentionSelect}
          onClose={() => setShowMentions(false)}
          textareaRef={textareaRef.current}
          cursorPosition={mentionStartPos}
        />
      )}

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
