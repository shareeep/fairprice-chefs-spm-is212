# Comments Feature - Testing Guide
**Last Updated:** October 13, 2025

## Overview
Complete comments feature implementation for FairPrice Chefs SPM task management system with:
- ✅ MongoDB storage (separate collection with indexes)
- ✅ Socket.IO real-time updates across all clients
- ✅ @username mentions with autocomplete dropdown
- ✅ Support for usernames with spaces
- ✅ Mentioned users stored as objects (user_id + username)
- ✅ Portal-based dropdown (works in modals/dialogs)
- ✅ File attachments (up to 3 files, 5MB each) via Supabase Storage
- ✅ Pagination (10 comments per page, newest first)
- ✅ Delete functionality (author only, hard delete)
- ✅ Unified UI with single border (no overlay)
- ✅ Keyboard shortcuts (Enter to submit, Shift+Enter for new line)
- ✅ Cannot mention yourself (current user filtered out)
- ✅ No edit functionality (as per requirements)

## Backend Service

### Port
- Comments API: `http://localhost:5703`

### Endpoints
```
GET /health
  - Health check endpoint
  - Response: { status: 'healthy', service: 'comments-api' }

GET /tasks/<task_id>/comments?page=1&limit=10
  - Fetch paginated comments for a task (sorted newest first)
  - Query params: page (default 1), limit (default 10, max 50)
  - Response: { comments: [...], pagination: { page, limit, total, totalPages, hasMore } }

POST /tasks/<task_id>/comments
  - Create new comment with auto-generated comment_id
  - Body: { 
      user_id: "uuid",
      username: "string",
      text: "string",
      mentioned_users: [{ user_id: "uuid", username: "string" }],
      attachment_urls: ["https://..."]
    }
  - Response: { message, comment_id: "CMT-XXXXXX", comment: {...} }

DELETE /comments/<comment_id>?user_id=<user_id>
  - Delete comment (hard delete, author only via user_id check)
  - Query params: user_id (for logging/tracking)
  - Response: { message, comment_id }
```

### Socket.IO Events
```javascript
// Server emits
comment_added: { task_id, comment: {...} }
comment_deleted: { task_id, comment_id }
```

### Starting Backend
```bash
cd backend
docker-compose up comments-api
```

Or to rebuild:
```bash
docker-compose up --build comments-api
```

## Frontend Components

### Component Structure
```
frontend/src/components/comments/
├── CommentBox.tsx          - Input with mentions & attachments
├── CommentDisplay.tsx      - Display with delete & pagination
├── CommentSection.tsx      - Container combining both
└── MentionAutocomplete.tsx - Portal-rendered dropdown
```

### Key Files
1. **`frontend/src/types/comment.ts`**
   - `Comment`, `DisplayComment`, `MentionedUser`, `MentionableUser`
   - `CommentsPagination`, `CreateCommentRequest`
   - Socket.IO event types

2. **`frontend/src/hooks/useComments.ts`**
   - Main hook for comment operations with Socket.IO
   - `fetchComments()` - Load with pagination
   - `addComment()` - Create with file upload
   - `deleteComment()` - Delete (author only)
   - `loadMoreComments()` - Load next page
   - Automatic duplicate prevention

3. **`frontend/src/components/comments/MentionAutocomplete.tsx`**
   - Portal-based dropdown (fixed positioning, z-index: 99999)
   - Keyboard navigation (Arrow Up/Down, Enter, Escape)
   - Mouse click and hover selection
   - Case-insensitive filtering
   - 200ms delay before click-outside handler

4. **`frontend/src/components/comments/CommentBox.tsx`** (Reorganized)
   - Unified container with single border
   - Textarea with action bar below (separated with border-top)
   - @mention detection (triggers on @ key)
   - Autocomplete integration with MentionAutocomplete
   - File attachments (max 3, 5MB each, drag & drop)
   - Enter to submit, Shift+Enter for new line
   - Extracts mentioned users as objects {user_id, username}
   - Regex-based extraction (longest username first)

5. **`frontend/src/components/comments/CommentDisplay.tsx`** (Reorganized)
   - Newest comments first
   - Delete button (author only, visible on hover)
   - Pagination "Load More" button with count
   - @mention highlighting using mentioned_users data
   - Attachment previews with download links
   - Delete confirmation dialog
   - Relative timestamps

6. **`frontend/src/components/comments/CommentSection.tsx`**
   - Container combining CommentBox + CommentDisplay
   - Manages all operations via useComments hook
   - Filters current user from mentionable list
   - File upload via Supabase before comment creation
   - Error handling and loading states

7. **Integrated into `frontend/src/pages/taskboard.tsx`**
   - Added CommentSection in task details Dialog
   - Mentionable users: task creator, owner, assigned users (deduplicated, excluding current user)
   - Positioned below task details

## Testing Checklist

### 1. Setup
- [ ] Start MongoDB (ensure comments collection exists)
- [ ] Start backend comments service: `docker-compose up comments-api`
- [ ] Start frontend: `cd frontend && npm run dev`
- [ ] Verify Supabase 'attachments' bucket exists

### 2. Basic Comment Operations
- [ ] Open a task in the taskboard
- [ ] Verify CommentSection appears below subtasks
- [ ] Add a text-only comment → Should appear immediately
- [ ] Refresh page → Comment should persist
- [ ] Add comment with 1 file attachment → Should upload to Supabase and appear
- [ ] Add comment with 3 files → All should upload successfully
- [ ] Try adding comment with 4 files → Should show error (max 3)
- [ ] Try adding file > 5MB → Should show validation error

### 3. Mention Functionality
- [ ] Type @ in comment box → Autocomplete dropdown appears
- [ ] Verify current user is NOT in the dropdown (can't mention yourself)
- [ ] Dropdown should work inside modal/dialog (portal rendering)
- [ ] Type @Day → Filters to usernames starting with "Day"
- [ ] Test with username containing spaces (e.g., "Dayner Pek")
- [ ] Press Arrow Down → Highlights next user
- [ ] Press Arrow Up → Highlights previous user
- [ ] Press Escape → Closes dropdown
- [ ] Press Enter on highlighted user → Inserts @username with space
- [ ] Click user in dropdown → Inserts @username with space
- [ ] Hover over user → Highlights (visual feedback)
- [ ] Submit comment with @username → Should save mentioned_users as array of objects
- [ ] View comment → Full @username should be highlighted in blue (not just first word)
- [ ] Comment with multiple mentions → All should be highlighted
- [ ] Mention same user twice → Should appear twice, stored once in mentioned_users

### 4. Delete Functionality
- [ ] View your own comment → Delete button (trash icon) appears
- [ ] View someone else's comment → Delete button should NOT appear
- [ ] Click delete button → Confirmation dialog appears
- [ ] Cancel delete → Dialog closes, comment remains
- [ ] Confirm delete → Comment disappears immediately
- [ ] Refresh page → Comment should be gone

### 5. Pagination
- [ ] Add more than 10 comments to a task
- [ ] First 10 comments should load initially
- [ ] "Load More" button appears at bottom
- [ ] Shows remaining count: "Load More (X remaining)"
- [ ] Click "Load More" → Next 10 comments load
- [ ] Continue until all loaded → Button disappears

### 6. Real-Time Updates (CRITICAL!)
- [ ] Open same task in two browser tabs/windows
- [ ] Tab 1: Add comment → Tab 2: Comment appears automatically
- [ ] Tab 2: Add comment with mention → Tab 1: Comment appears with highlighted mention
- [ ] Tab 1: Delete comment → Tab 2: Comment disappears automatically
- [ ] Test with attachment upload → Real-time sync works

### 7. Attachment Display
- [ ] Upload image (jpg/png) → Shows image preview thumbnail
- [ ] Click image thumbnail → Opens image in new tab
- [ ] Upload PDF → Shows file icon with filename
- [ ] Click PDF download button → Downloads file
- [ ] Upload other file type → Shows generic file icon
- [ ] Verify all Supabase paths: `projectId/taskId/commentId/filename-hash.ext`

### 8. UI/UX Testing
- [ ] Comment box has single unified border (not double border)
- [ ] Action bar is separated from textarea with border-top
- [ ] Text doesn't overlay with action bar when typing multiple lines
- [ ] Attachment icon shows cursor pointer on hover
- [ ] Submit button shows cursor pointer on hover
- [ ] Press Enter → Submits comment (not new line)
- [ ] Press Shift+Enter → Creates new line (doesn't submit)
- [ ] File count badge shows "X / 3" when files attached
- [ ] Loading spinner appears during file upload
- [ ] Error messages appear and are readable
- [ ] Delete button appears only on hover for own comments

### 9. Edge Cases
- [ ] Add comment with empty text → Should show error
- [ ] Add comment with only spaces → Should show error
- [ ] Add comment with only attachments (no text) → Should succeed
- [ ] Mention non-existent user manually (@fakeuser) → Should not break, no highlight
- [ ] Username with special chars (if any) → Should handle correctly
- [ ] Very long comment text → Should wrap properly
- [ ] Very long username in mention → Should highlight correctly
- [ ] Rapidly add multiple comments → All should appear in correct order
- [ ] Delete comment while another user is viewing → Should disappear for both
- [ ] Network interruption during comment submit → Should show error
- [ ] Close task dialog mid-upload → Should handle gracefully
- [ ] Socket.IO disconnect/reconnect → Should auto-reconnect
- [ ] Close task dialog → Socket.IO should disconnect cleanly
- [ ] Reopen task dialog → Should reconnect and load fresh data

### 9. Error Handling
- [ ] Stop backend service → Frontend shows error message
- [ ] Add comment with backend down → Shows error, doesn't crash
- [ ] Restart backend → Can add comments again
- [ ] Network error during file upload → Shows error message
- [ ] Delete comment with network error → Shows error in dialog

### 10. MongoDB Data Verification
- [ ] Check comment document structure in MongoDB
- [ ] Verify comment_id format is CMT-XXXXXX (6-char hex)
- [ ] Verify mentioned_users is array of objects: `[{user_id: "uuid", username: "string"}]`
- [ ] Verify attachment_urls is array of strings
- [ ] Verify created_at is ISO 8601 format with Z (UTC)
- [ ] Check indexes exist on task_id and comment_id
- [ ] Verify no duplicate comments (check by comment_id)

## Environment Variables

Ensure these are set:

### Backend (backend/comments/.env or docker-compose.yml)
```
MONGODB_URI=mongodb://localhost:27017/
MONGODB_DB=spm
```

### Frontend (frontend/.env)
```
VITE_COMMENTS_API_URL=http://localhost:5703
VITE_SUPABASE_URL=<your-supabase-url>
VITE_SUPABASE_ANON_KEY=<your-supabase-key>
```

## MongoDB Schema Verification

Check comments collection:
```javascript
db.comments.findOne()

// Expected structure (UPDATED):
{
  _id: ObjectId("..."),
  comment_id: "CMT-A1B2C3",            // 6-char hex
  task_id: "TSK-HR0001",
  user_id: "uuid-string",
  username: "John Doe",                // Supports spaces
  text: "This is a comment @Jane Smith",
  mentioned_users: [                   // Array of objects (UPDATED)
    {
      user_id: "jane-uuid",
      username: "Jane Smith"
    }
  ],
  attachment_urls: [
    "https://xxx.supabase.co/storage/v1/object/public/attachments/PRJ-000001/TSK-HR0001/CMT-A1B2C3/screenshot-a7f3.png"
  ],
  created_at: "2025-10-13T06:48:19.833525Z"  // ISO 8601 UTC
}

// Check indexes:
db.comments.getIndexes()
// Should have indexes on: task_id, comment_id
```

## Troubleshooting

### Comments not appearing
1. Check browser console for errors
2. Verify comments-api is running on port 5703
3. Check MongoDB connection
4. Verify Socket.IO connection in Network tab (WebSocket)

### Socket.IO not working
1. Check CORS settings in backend/comments/comments.py
2. Verify `cors_allowed_origins="*"` is set
3. Check firewall settings
4. Try polling transport instead of websocket

### File upload failing
1. Verify Supabase bucket 'attachments' exists
2. Check bucket permissions (public read)
3. Verify VITE_SUPABASE_* env variables
4. Check file size < 5MB
5. Check browser console for upload errors

### Mentions not working
1. Check mentionableUsers prop is passed to CommentSection
2. Verify users have user_id and username fields
3. Check mentioned_users in MongoDB is array of objects (not strings)
4. Verify regex matching in CommentBox.extractMentionedUsers()
5. Check CommentDisplay.highlightMentions() receives mentioned_users
6. Test with usernames containing spaces
7. Verify current user is filtered out from dropdown

### Action bar overlaying text
1. Ensure unified container approach (no absolute positioning)
2. Check border-top separates textarea from action bar
3. Verify textarea has proper padding (not pb-X)
4. Action bar should be a separate div below textarea

### Dropdown not appearing in modals
1. Verify MentionAutocomplete uses createPortal
2. Check fixed positioning with z-index: 99999
3. Verify pointer-events-auto on dropdown
4. Check 200ms delay before click-outside listener

## Success Criteria

✅ **Feature is ready for production when:**
1. All 10 testing sections pass without errors
2. Real-time updates work flawlessly across multiple tabs
3. Mentions highlight correctly (full username in blue)
4. File uploads work with all formats
5. Pagination loads correctly
6. Delete works only for authors
7. No console errors in browser or backend
8. MongoDB data structure matches schema
9. UI is responsive and polished
10. Error handling is graceful

## Known Limitations
- No edit functionality (by design - comments are immutable once posted)
- Hard delete only (no soft delete or archive)
- Max 3 files per comment (configurable)
- Max 5MB per file (configurable)
- Pagination shows 10 per page (configurable)
- Mentions stored at creation time (username changes don't update old comments)
1. Verify mentionableUsers prop is passed correctly
2. Check that userMap in taskboard.tsx has username field
3. Verify @ detection logic in CommentBox
4. Check mention extraction in handleCommentSubmit

## Success Criteria

✅ All 10 sections of testing checklist pass
✅ Real-time updates work across multiple tabs
✅ No console errors
✅ Comments persist after page refresh
✅ Mentions highlight correctly
✅ File attachments upload and display properly
✅ Pagination loads more comments
✅ Delete only works for comment author
✅ MongoDB stores data with correct schema
✅ Supabase stores files in correct path structure

## Next Steps

After testing is complete:
1. Document any bugs found
2. Add error logging/monitoring
3. Consider adding notification system for mentions
4. Possibly add comment edit functionality (if requirements change)
5. Add unit tests for components
6. Add integration tests for API endpoints
