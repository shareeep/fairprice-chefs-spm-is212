import React, { useState } from 'react'
import { CommentBox, CommentAttachment as CommentBoxAttachment } from '@/components/CommentBox'
import { CommentDisplay, Comment, CommentAttachment } from '@/components/CommentDisplay'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loader2, CheckCircle2, XCircle, Trash2 } from 'lucide-react'
import { uploadFiles } from '@/utils/attachmentUpload'

export default function CommentsAttachmentDemo() {
  const [comments, setComments] = useState<Comment[]>([])
  const [uploading, setUploading] = useState(false)
  const [lastUploadResult, setLastUploadResult] = useState<{
    success: boolean
    errors: string[]
  } | null>(null)

  // Mock data for demo purposes - using proper ID format
  const mockOptions = {
    projectId: 'PRJ-000001',
    taskId: 'TSK-000001',
  }

  const handleCommentSubmit = async (commentData: { text: string; attachments: CommentBoxAttachment[] }) => {
    const commentId = `CMT-${String(Date.now()).slice(-6)}`
    
    setUploading(true)
    setLastUploadResult(null)

    // Create a temporary comment with local file previews
    const tempComment: Comment = {
      id: commentId,
      text: commentData.text,
      attachments: commentData.attachments.map(a => ({
        id: a.id,
        fileName: a.file.name,
        fileSize: a.file.size,
        fileType: a.file.type,
        preview: a.preview
      })),
      author: 'Current User',
      timestamp: new Date(),
      uploading: true
    }

    setComments([tempComment, ...comments])

    try {
      // Upload files to Supabase if there are any
      if (commentData.attachments.length > 0) {
        const files = commentData.attachments.map(a => a.file)
        
        const results = await uploadFiles(files, {
          ...mockOptions,
          commentId
        })

        if (!results.success) {
          setLastUploadResult({
            success: false,
            errors: results.errors
          })
          
          // Remove the temporary comment on error
          setComments(comments)
          return
        }

        // Update comment with uploaded file URLs
        const uploadedAttachments: CommentAttachment[] = results.results.map((result, index) => ({
          id: commentData.attachments[index].id,
          fileName: result.file.name,
          fileSize: result.file.size,
          fileType: result.file.type,
          url: result.url,
          preview: commentData.attachments[index].preview
        }))

        const finalComment: Comment = {
          ...tempComment,
          attachments: uploadedAttachments,
          uploading: false
        }

        setComments([finalComment, ...comments])
        setLastUploadResult({
          success: true,
          errors: []
        })
      } else {
        // No attachments, just post the text
        const finalComment: Comment = {
          ...tempComment,
          uploading: false
        }
        setComments([finalComment, ...comments])
        setLastUploadResult({
          success: true,
          errors: []
        })
      }
    } catch (error) {
      console.error('Comment submission error:', error)
      setLastUploadResult({
        success: false,
        errors: [error instanceof Error ? error.message : 'Unknown error occurred']
      })
      // Remove the temporary comment
      setComments(comments)
    } finally {
      setUploading(false)
    }
  }

  const handleClearComments = () => {
    setComments([])
    setLastUploadResult(null)
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold mb-2">Comments with Attachments Demo</h1>
          <p className="text-muted-foreground">
            Test the complete comment workflow with text and file attachments.
          </p>
        </div>

        {/* Context Info */}
        <Card>
          <CardHeader>
            <CardTitle>Demo Context</CardTitle>
            <CardDescription>Simulated task comment scenario</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="font-medium">Project:</span>
                <Badge variant="outline" className="ml-2">{mockOptions.projectId}</Badge>
              </div>
              <div>
                <span className="font-medium">Task:</span>
                <Badge variant="outline" className="ml-2">{mockOptions.taskId}</Badge>
              </div>
              <div>
                <span className="font-medium">Author:</span> Current User
              </div>
            </div>
            <div className="pt-2 border-t mt-4">
              <p className="text-sm font-medium mb-2">Storage Path Format:</p>
              <code className="block p-2 bg-muted rounded text-xs">
                {mockOptions.projectId}/{mockOptions.taskId}/CMT-xxxxxx/filename-xxxx.ext
              </code>
              <p className="text-xs text-muted-foreground mt-2">
                • Comments stored locally in this demo<br />
                • Attachments uploaded to Supabase Storage<br />
                • 4-character hash appended to filenames
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Last Upload Result */}
        {lastUploadResult && (
          <Alert variant={lastUploadResult.success ? 'default' : 'destructive'}>
            {lastUploadResult.success ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            <AlertTitle>
              {lastUploadResult.success ? 'Comment Posted!' : 'Upload Failed'}
            </AlertTitle>
            <AlertDescription>
              {lastUploadResult.success ? (
                'Your comment and attachments have been saved successfully.'
              ) : (
                <ul className="list-disc list-inside space-y-1 mt-2">
                  {lastUploadResult.errors.map((error, index) => (
                    <li key={index} className="text-sm">{error}</li>
                  ))}
                </ul>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Comment Input */}
        <Card>
          <CardHeader>
            <CardTitle>Add Comment</CardTitle>
            <CardDescription>
              Write your comment and optionally attach up to 3 files (max 5MB each)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CommentBox
              onSubmit={handleCommentSubmit}
              maxFiles={3}
              disabled={uploading}
              placeholder="Write a comment/attach file here"
            />
            {uploading && (
              <div className="flex items-center gap-2 mt-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading attachments
              </div>
            )}
          </CardContent>
        </Card>

        {/* Comments Display */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Comments ({comments.length})</CardTitle>
                <CardDescription>All posted comments appear below</CardDescription>
              </div>
              {comments.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearComments}
                  className="gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <CommentDisplay comments={comments} />
          </CardContent>
        </Card>

        
      </div>
    </div>
  )
}
