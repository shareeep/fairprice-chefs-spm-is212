import React from 'react'
import { Image as ImageIcon, FileText, File, ExternalLink, Download } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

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
  comments: Comment[]
}

export function CommentDisplay({ comments }: CommentDisplayProps) {
  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4" />
    }
    if (fileType === 'application/pdf') {
      return <FileText className="h-4 w-4" />
    }
    return <File className="h-4 w-4" />
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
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
    <div className="space-y-4">
      {comments.map((comment) => (
        <Card key={comment.id}>
          <CardContent className="pt-4 space-y-3">
            {/* Comment Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">
                  {comment.author || 'Anonymous'}
                </span>
                {comment.timestamp && (
                  <span className="text-xs text-muted-foreground">
                    {formatTimestamp(comment.timestamp)}
                  </span>
                )}
              </div>
              {comment.uploading && (
                <Badge variant="secondary" className="text-xs">
                  Uploading...
                </Badge>
              )}
            </div>

            {/* Comment Text */}
            {comment.text && (
              <p className="text-sm whitespace-pre-wrap">{comment.text}</p>
            )}

            {/* Attachments */}
            {comment.attachments.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {comment.attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="group relative border rounded-lg overflow-hidden bg-card hover:bg-accent/50 transition-colors"
                    >
                      {/* Image Preview */}
                      {attachment.preview && attachment.fileType.startsWith('image/') ? (
                        <div className="relative">
                          <img
                            src={attachment.preview}
                            alt={attachment.fileName}
                            className="w-32 h-32 object-cover"
                          />
                          {attachment.url && (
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
                          )}
                        </div>
                      ) : (
                        /* File Info for Non-Images */
                        <div className="flex items-center gap-3 p-3 min-w-[200px]">
                          <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center bg-muted rounded">
                            {getFileIcon(attachment.fileType)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">
                              {attachment.fileName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatFileSize(attachment.fileSize)}
                            </p>
                          </div>
                          {attachment.url && (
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
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default CommentDisplay
