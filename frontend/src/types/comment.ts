/**
 * Comment types for the comments feature
 * Matches the backend MongoDB schema and extends it for UI state
 */

/**
 * Mentioned user data stored in comment
 */
export interface MentionedUser {
  user_id: string;
  username: string;
}

/**
 * Base Comment interface matching backend MongoDB schema
 */
export interface Comment {
  comment_id: string; // Format: CMT-XXXXXX
  task_id: string;
  user_id: string;
  username: string;
  text: string;
  mentioned_users: MentionedUser[]; // Array of mentioned user objects
  attachment_urls: string[]; // Array of Supabase Storage URLs
  created_at: string; // ISO 8601 timestamp
}

/**
 * Extended Comment interface with UI state and parsed data
 */
export interface DisplayComment extends Comment {
  isUploading?: boolean; // For optimistic UI updates
  uploadProgress?: number; // Upload progress 0-100
  attachments?: CommentAttachment[]; // Parsed attachment data from URLs
}

/**
 * Parsed attachment data from Supabase Storage URLs
 */
export interface CommentAttachment {
  url: string;
  filename: string;
  isImage: boolean; // True if jpg, jpeg, png, gif, webp
  size?: number; // File size in bytes (if available)
}

/**
 * User data for mention autocomplete
 */
export interface MentionableUser {
  user_id: string;
  username: string;
  full_name?: string; // Optional display name
}

/**
 * Pagination metadata for comments list
 */
export interface CommentsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

/**
 * Request payload for creating a new comment
 */
export interface CreateCommentRequest {
  user_id: string;
  username: string;
  text: string;
  mentioned_users: MentionedUser[];
  attachment_urls: string[];
}

/**
 * Response from GET /tasks/<task_id>/comments
 */
export interface GetCommentsResponse {
  comments: Comment[];
  pagination: CommentsPagination;
}

/**
 * Response from POST /tasks/<task_id>/comments
 */
export interface CreateCommentResponse {
  message: string;
  comment_id: string;
  comment: Comment;
}

/**
 * Response from DELETE /comments/<comment_id>
 */
export interface DeleteCommentResponse {
  message: string;
  comment_id: string;
}

/**
 * Socket.IO event payloads
 */
export interface CommentAddedEvent {
  task_id: string;
  comment: Comment;
}

export interface CommentDeletedEvent {
  task_id: string;
  comment_id: string;
}

/**
 * Helper type for mention detection in text
 */
export interface MentionMatch {
  username: string;
  startIndex: number;
  endIndex: number;
}

/**
 * State for the useComments hook
 */
export interface UseCommentsState {
  comments: DisplayComment[];
  isLoading: boolean;
  error: string | null;
  pagination: CommentsPagination | null;
}

/**
 * Actions for the useComments hook
 */
export interface UseCommentsActions {
  fetchComments: (taskId: string, page?: number, limit?: number) => Promise<void>;
  addComment: (taskId: string, commentData: CreateCommentRequest, files?: File[]) => Promise<Comment | null>;
  deleteComment: (commentId: string, taskId: string) => Promise<boolean>;
  loadMoreComments: () => Promise<void>;
  refreshComments: () => Promise<void>;
}
