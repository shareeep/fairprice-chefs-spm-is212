import React, { useState } from 'react'
import { CommentBox, CommentAttachment } from '@/components/comments/CommentBox'
import { CommentDisplay } from '@/components/comments/CommentDisplay'
import { useComments } from '@/hooks/useComments'
import { MentionableUser } from '@/types/comment'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface CommentSectionProps {
  taskId: string
  currentUserId: string
  currentUsername: string
  mentionableUsers: MentionableUser[]
}

/**
 * Complete comments section that combines input and display
 * Handles all comment operations with real-time updates
 */
export function CommentSection({
  taskId,
  currentUserId,
  currentUsername,
  mentionableUsers,
}: CommentSectionProps) {
  const {
    comments,
    isLoading,
    error,
    pagination,
    addComment,
    deleteComment,
    loadMoreComments,
  } = useComments(taskId)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Filter out current user from mentionable users (can't mention yourself)
  const filteredMentionableUsers = mentionableUsers.filter(user => user.user_id !== currentUserId)

  const handleCommentSubmit = async (data: {
    text: string
    attachments: CommentAttachment[]
    mentionedUserIds: Array<{ user_id: string; username: string }>
  }) => {
    setIsSubmitting(true)
    setSubmitError(null)

    try {
      // Extract files from attachments
      const files = data.attachments.map((a) => a.file)

      // Add the comment (useComments hook will handle file upload)
      const result = await addComment(
        taskId,
        {
          user_id: currentUserId,
          username: currentUsername,
          text: data.text,
          mentioned_users: data.mentionedUserIds,
          attachment_urls: [], // Will be filled by addComment after upload
        },
        files
      )

      if (!result) {
        throw new Error('Failed to add comment')
      }

      // Success - the hook will update the comments list via Socket.IO
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to add comment'
      setSubmitError(errorMessage)
      console.error('[CommentSection] handleCommentSubmit error:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCommentDelete = async (commentId: string) => {
    try {
      const success = await deleteComment(commentId, taskId)
      if (!success) {
        throw new Error('Failed to delete comment')
      }
      // Success - the hook will update the comments list via Socket.IO
    } catch (err) {
      console.error('[CommentSection] handleCommentDelete error:', err)
      throw err // Re-throw so CommentDisplay can show error
    }
  }

  const handleLoadMore = async () => {
    try {
      await loadMoreComments()
    } catch (err) {
      console.error('[CommentSection] handleLoadMore error:', err)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Comments</h3>
        <p className="text-sm text-muted-foreground">
          Discuss this task with your team. Use @username to mention someone.
        </p>
      </div>

      <div className="border-t my-4" />

      {/* Comment Input */}
      <div>
        <CommentBox
          onSubmit={handleCommentSubmit}
          disabled={isSubmitting}
          mentionableUsers={filteredMentionableUsers}
          placeholder="Write a comment... Use @ to mention someone"
        />
        {submitError && (
          <Alert variant="destructive" className="mt-2">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}
      </div>

      <div className="border-t my-4" />

      {/* Comments Display */}
      {isLoading && comments.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          Loading comments...
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <CommentDisplay
          comments={comments}
          currentUserId={currentUserId}
          onDelete={handleCommentDelete}
          pagination={pagination}
          onLoadMore={handleLoadMore}
          isLoadingMore={isLoading}
        />
      )}
    </div>
  )
}

export default CommentSection
