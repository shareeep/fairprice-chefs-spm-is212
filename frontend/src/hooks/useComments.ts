import { useEffect, useState, useCallback, useRef } from "react";
import { io, Socket } from "socket.io-client";
import {
  Comment,
  DisplayComment,
  CommentsPagination,
  CreateCommentRequest,
  GetCommentsResponse,
  CreateCommentResponse,
  DeleteCommentResponse,
  CommentAddedEvent,
  CommentDeletedEvent,
  UseCommentsState,
  UseCommentsActions,
} from "@/types/comment";
import { uploadFiles } from "@/utils/attachmentUpload";

// Comments API configuration
const COMMENTS_API_URL = import.meta.env.VITE_COMMENTS_API_URL || "http://localhost:5703";

/**
 * Hook for managing comments with real-time updates via Socket.IO
 * Provides CRUD operations and automatic synchronization across clients
 */
export function useComments(taskId: string): UseCommentsState & UseCommentsActions {
  const [comments, setComments] = useState<DisplayComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<CommentsPagination | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const currentTaskIdRef = useRef<string>(taskId);

  // Initialize Socket.IO connection
  useEffect(() => {
    currentTaskIdRef.current = taskId;

    // Create socket connection
    const socket = io(COMMENTS_API_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("[useComments] Socket.IO connected to comments service");
    });

    socket.on("disconnect", () => {
      console.log("[useComments] Socket.IO disconnected from comments service");
    });

    socket.on("connect_error", (err) => {
      console.error("[useComments] Socket.IO connection error:", err);
    });

    // Handle comment_added event
    socket.on("comment_added", (event: CommentAddedEvent) => {
      console.log("[useComments] comment_added event received:", event);
      
      // Only update if the event is for the current task
      if (event.task_id === currentTaskIdRef.current) {
        setComments((prev) => {
          // Check if comment already exists (prevent duplicates)
          const exists = prev.some((c) => c.comment_id === event.comment.comment_id);
          if (exists) return prev;
          
          // Add new comment at the beginning
          return [event.comment as DisplayComment, ...prev];
        });

        // Update pagination total
        setPagination((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            total: prev.total + 1,
          };
        });
      }
    });

    // Handle comment_deleted event
    socket.on("comment_deleted", (event: CommentDeletedEvent) => {
      console.log("[useComments] comment_deleted event received:", event);
      
      // Only update if the event is for the current task
      if (event.task_id === currentTaskIdRef.current) {
        setComments((prev) => prev.filter((c) => c.comment_id !== event.comment_id));

        // Update pagination total
        setPagination((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            total: Math.max(0, prev.total - 1),
          };
        });
      }
    });

    // Cleanup on unmount
    return () => {
      socket.off("comment_added");
      socket.off("comment_deleted");
      socket.disconnect();
      socketRef.current = null;
    };
  }, [taskId]);

  /**
   * Fetch comments for the task with pagination
   */
  const fetchComments = useCallback(
    async (targetTaskId: string, page: number = 1, limit: number = 10) => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `${COMMENTS_API_URL}/tasks/${targetTaskId}/comments?page=${page}&limit=${limit}`
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch comments: ${response.statusText}`);
        }

        const data: GetCommentsResponse = await response.json();
        
        setComments(data.comments.map((c) => c as DisplayComment));
        setPagination(data.pagination);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to fetch comments";
        setError(errorMessage);
        console.error("[useComments] fetchComments error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  /**
   * Add a new comment with optional file attachments
   */
  const addComment = useCallback(
    async (
      targetTaskId: string,
      commentData: CreateCommentRequest,
      files?: File[]
    ): Promise<Comment | null> => {
      setError(null);

      try {
        let attachmentUrls: string[] = [];

        // Upload files first if provided
        if (files && files.length > 0) {
          // Generate a temporary comment_id for the file path
          const tempCommentId = `CMT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
          
          // Extract projectId from task_id (assuming format PRJ-XXXXXX)
          // You may need to adjust this based on your actual task_id format
          const projectId = targetTaskId.split("-")[0] + "-" + targetTaskId.split("-")[1];
          
          const uploadResult = await uploadFiles(files, {
            projectId,
            taskId: targetTaskId,
            commentId: tempCommentId,
          });

          if (!uploadResult.success) {
            throw new Error(
              uploadResult.errors.length > 0
                ? uploadResult.errors[0]
                : "Failed to upload attachments"
            );
          }

          attachmentUrls = uploadResult.results.map((r) => r.url);
        }

        // Create comment with attachment URLs
        const payload: CreateCommentRequest = {
          ...commentData,
          attachment_urls: attachmentUrls,
        };

        const response = await fetch(`${COMMENTS_API_URL}/tasks/${targetTaskId}/comments`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`Failed to create comment: ${response.statusText}`);
        }

        const data: CreateCommentResponse = await response.json();
        console.log("[useComments] Comment created successfully:", data.comment_id);

        // Socket.IO will handle adding the comment to the list via comment_added event
        return data.comment;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to add comment";
        setError(errorMessage);
        console.error("[useComments] addComment error:", err);
        return null;
      }
    },
    []
  );

  /**
   * Delete a comment (only by the author)
   */
  const deleteComment = useCallback(
    async (commentId: string, _taskId: string): Promise<boolean> => {
      setError(null);

      try {
        const response = await fetch(`${COMMENTS_API_URL}/comments/${commentId}`, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to delete comment: ${response.statusText}`);
        }

        const data: DeleteCommentResponse = await response.json();
        console.log("[useComments] Comment deleted successfully:", data.comment_id);

        // Socket.IO will handle removing the comment from the list via comment_deleted event
        return true;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to delete comment";
        setError(errorMessage);
        console.error("[useComments] deleteComment error:", err);
        return false;
      }
    },
    []
  );

  /**
   * Load more comments (next page)
   */
  const loadMoreComments = useCallback(async () => {
    if (!pagination || !pagination.hasMore || isLoading) return;

    const nextPage = pagination.page + 1;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `${COMMENTS_API_URL}/tasks/${taskId}/comments?page=${nextPage}&limit=${pagination.limit}`
      );

      if (!response.ok) {
        throw new Error(`Failed to load more comments: ${response.statusText}`);
      }

      const data: GetCommentsResponse = await response.json();
      
      // Append new comments to existing list
      setComments((prev) => [...prev, ...data.comments.map((c) => c as DisplayComment)]);
      setPagination(data.pagination);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load more comments";
      setError(errorMessage);
      console.error("[useComments] loadMoreComments error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [taskId, pagination, isLoading]);

  /**
   * Refresh comments (reload first page)
   */
  const refreshComments = useCallback(async () => {
    await fetchComments(taskId, 1, pagination?.limit || 10);
  }, [taskId, pagination?.limit, fetchComments]);

  // Initial fetch when taskId changes
  useEffect(() => {
    fetchComments(taskId);
  }, [taskId, fetchComments]);

  return {
    // State
    comments,
    isLoading,
    error,
    pagination,
    
    // Actions
    fetchComments,
    addComment,
    deleteComment,
    loadMoreComments,
    refreshComments,
  };
}
