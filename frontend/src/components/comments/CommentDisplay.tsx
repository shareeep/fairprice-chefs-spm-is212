import React from 'react'
import { Image as ImageIcon, FileText, File, ExternalLink, Download, Trash2, Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DisplayComment, CommentsPagination } from '@/types/comment'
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

// Keep old interfaces for backward compatibility
export interface CommentAttachment {
  id: string
  fileName: string
  fileSize: number
  fileType: string
  url?: string
  preview?: string
}

export interface Comment {
  id: string
  text: string
  attachments: CommentAttachment[]
  author?: string
  timestamp?: Date
  uploading?: boolean
}

interface CommentDisplayProps {
  comments: DisplayComment[]
  currentUserId?: string
  onDelete?: (commentId: string) => Promise<void>
  pagination?: CommentsPagination | null
  onLoadMore?: () => Promise<void>
  isLoadingMore?: boolean
}

export function CommentDisplay({ 
  comments, 
  currentUserId,
  onDelete,
  pagination,
  onLoadMore,
  isLoadingMore = false
}: CommentDisplayProps) {
  const [commentToDelete, setCommentToDelete] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  // Helper to parse attachment URLs into structured data
  const parseAttachments = (attachmentUrls: string[]) => {
    return attachmentUrls.map((url) => {
      const filename = url.split('/').pop() || 'file'
      const fileExtension = filename.split('.').pop()?.toLowerCase() || ''
      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileExtension)
      
      return {
        url,
        filename,
        isImage,
      }
    })
  }

  // Helper to highlight @mentions in text based on mentioned_users data
  const highlightMentions = (text: string, mentionedUsers: Array<{ user_id: string; username: string }>) => {
    if (!text || !mentionedUsers || mentionedUsers.length === 0) return text
    
    // Sort by username length (longest first) to avoid partial matches
    const sortedMentions = [...mentionedUsers].sort((a, b) => b.username.length - a.username.length)
    
    let result: React.ReactNode[] = [text]
    
    // Replace each mentioned username with a highlighted version
    sortedMentions.forEach((mention, mentionIndex) => {
      const newResult: React.ReactNode[] = []
      
      result.forEach((part, partIndex) => {
        if (typeof part === 'string') {
          // Escape special regex characters in username
          const escapedUsername = mention.username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const regex = new RegExp(`@${escapedUsername}(?=\\s|[.,!?]|$)`, 'g')
          
          const parts = part.split(regex)
          const matches = part.match(regex)
          
          parts.forEach((textPart, i) => {
            newResult.push(textPart)
            if (matches && i < matches.length) {
              newResult.push(
                <span key={`mention-${mentionIndex}-${partIndex}-${i}`} className="text-blue-600 font-medium">
                  {matches[i]}
                </span>
              )
            }
          })
        } else {
          newResult.push(part)
        }
      })
      
      result = newResult
    })
    
    return result
  }

  const handleDeleteClick = (commentId: string) => {
    setCommentToDelete(commentId)
  }

  const confirmDelete = async () => {
    if (!commentToDelete || !onDelete) return

    setIsDeleting(true)
    try {
      await onDelete(commentToDelete)
      setCommentToDelete(null)
    } catch (error) {
      console.error('Failed to delete comment:', error)
    } finally {
      setIsDeleting(false)
    }
  }
  const getFileIcon = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase() || ''
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
      return <ImageIcon className="h-4 w-4" />
    }
    if (ext === 'pdf') {
      return <FileText className="h-4 w-4" />
    }
    return <File className="h-4 w-4" />
  }

  const formatTimestamp = (date: Date): string => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    
    return date.toLocaleDateString()
  }

  if (comments.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No comments yet. Be the first to comment!
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4">
        {comments.map((comment) => {
          const attachments = parseAttachments(comment.attachment_urls || [])
          const canDelete = currentUserId && onDelete && comment.user_id === currentUserId

          return (
            <Card key={comment.comment_id}>
              <CardContent className="pt-4 space-y-3">
                {/* Comment Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {comment.username}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatTimestamp(new Date(comment.created_at))}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {comment.isUploading && (
                      <Badge variant="secondary" className="text-xs">
                        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                        Uploading...
                      </Badge>
                    )}
                    {canDelete && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteClick(comment.comment_id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Comment Text with Highlighted Mentions */}
                {comment.text && (
                  <p className="text-sm whitespace-pre-wrap">
                    {highlightMentions(comment.text, comment.mentioned_users)}
                  </p>
                )}

                {/* Attachments */}
                {attachments.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {attachments.map((attachment, index) => (
                        <div
                          key={index}
                          className="group relative border rounded-lg overflow-hidden bg-card hover:bg-accent/50 transition-colors"
                        >
                          {/* Image Preview */}
                          {attachment.isImage ? (
                            <div className="relative">
                              <img
                                src={attachment.url}
                                alt={attachment.filename}
                                className="w-32 h-32 object-cover"
                              />
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="h-8 w-8 p-0"
                                  asChild
                                >
                                  <a
                                    href={attachment.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <ExternalLink className="h-4 w-4" />
                                  </a>
                                </Button>
                              </div>
                            </div>
                          ) : (
                            /* File Info for Non-Images */
                            <div className="flex items-center gap-3 p-3 min-w-[200px]">
                              <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center bg-muted rounded">
                                {getFileIcon(attachment.filename)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {attachment.filename}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="flex-shrink-0 h-8 w-8 p-0"
                                asChild
                              >
                                <a
                                  href={attachment.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                >
                                  <Download className="h-4 w-4" />
                                </a>
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Load More Button */}
      {pagination && pagination.hasMore && onLoadMore && (
        <div className="flex justify-center mt-4">
          <Button
            variant="outline"
            onClick={onLoadMore}
            disabled={isLoadingMore}
          >
            {isLoadingMore ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Loading...
              </>
            ) : (
              `Load More (${pagination.total - comments.length} remaining)`
            )}
          </Button>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!commentToDelete} onOpenChange={() => setCommentToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete comment?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the comment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export default CommentDisplay
