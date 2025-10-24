import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Bell, CheckCircle, Clock } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

interface TaskNotification {
  notificationId: string
  taskId: string
  taskName: string
  taskStatus: string
  changeType: 'status_change' | 'new_task' | 'owner_change' | 'task_deleted'
  additionalInfo?: {
    old_status?: string
    new_status?: string
    owner_username?: string
    owner_id?: string
    creator_username?: string
    creator_id?: string
    assigned_usernames?: string[]
    assigned_userid?: string[]
    projectId?: string
  }
  createdAt: string
  updatedAt: string
}

interface CommentNotification {
  notificationId: string
  taskId: string
  changeType: 'new_comment' | 'mention'
  comment_id: string
  commenter_id: string
  mentioned_users?: string[]
  users_involved?: string[]
  text?: string
  created_at: string
}

type Notification = TaskNotification | CommentNotification

const NotificationCenter: React.FC = () => {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<{
    task_notifications: TaskNotification[]
    comment_notifications: CommentNotification[]
  }>({ task_notifications: [], comment_notifications: [] })
  const [readNotifications, setReadNotifications] = useState<{
    task_notifications: TaskNotification[]
    comment_notifications: CommentNotification[]
  }>({ task_notifications: [], comment_notifications: [] })
  const [loading, setLoading] = useState(true)
  const [showRead, setShowRead] = useState(false)
  const [filter, setFilter] = useState<'all' | 'tasks' | 'comments'>('all')

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch(`http://localhost:5958/notifications/${user?.id}`)
      const data = await response.json()
      setNotifications(data)
    } catch (error) {
      console.error('Error fetching notifications:', error)
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (user?.id) {
      fetchNotifications()
    }
  }, [user?.id, fetchNotifications])

  const fetchReadNotifications = async () => {
    try {
      const response = await fetch(`http://localhost:5958/notifications/${user?.id}/read`)
      const data = await response.json()
      setReadNotifications(data)
    } catch (error) {
      console.error('Error fetching read notifications:', error)
    }
  }

  const markAsRead = async (notificationId: string) => {
    try {
      // Optimistically update the UI first
      setNotifications(prev => ({
        task_notifications: prev.task_notifications.filter(n => n.notificationId !== notificationId),
        comment_notifications: prev.comment_notifications.filter(n => n.notificationId !== notificationId)
      }))

      // Then make the API call
      await fetch('http://localhost:5958/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId })
      })
    } catch (error) {
      console.error('Error marking notification as read:', error)
      // Optionally: refetch notifications if the API call fails
      fetchNotifications()
    }
  }

  const handleShowRead = () => {
    setShowRead(!showRead)
    if (!showRead) {
      fetchReadNotifications()
    }
  }

  const getTaskNotificationMessage = (notification: TaskNotification) => {
    switch (notification.changeType) {
      case 'status_change':
        return `Task "${notification.taskName}" status changed from ${notification.additionalInfo?.old_status} to ${notification.additionalInfo?.new_status}`
      case 'new_task':
        return `New task "${notification.taskName}" was created`
      case 'owner_change':
        return `Task "${notification.taskName}" owner changed to ${notification.additionalInfo?.owner_username}`
      case 'task_deleted':
        return `Task "${notification.taskName}" was deleted`
      default:
        return `Task "${notification.taskName}" was updated`
    }
  }

  const getCommentNotificationMessage = (notification: CommentNotification) => {
    switch (notification.changeType) {
      case 'new_comment':
        return `New comment on task ${notification.taskId} : ${notification.text}`
      case 'mention':
        return `You were mentioned in a comment on task ${notification.taskId} : ${notification.text}`
      default:
        return `Comment activity on task ${notification.taskId}`
    }
  }

  const getNotificationTime = (notification: Notification) => {
    const timeField = 'createdAt' in notification ? notification.createdAt : notification.created_at
    return formatDistanceToNow(new Date(timeField), { addSuffix: true })
  }

  const renderNotificationCard = (notification: Notification, isRead: boolean = false) => {
    const isTaskNotification = 'taskName' in notification
    const message = isTaskNotification 
      ? getTaskNotificationMessage(notification as TaskNotification)
      : getCommentNotificationMessage(notification as CommentNotification)
    
    const notificationId = isTaskNotification 
      ? (notification as TaskNotification).notificationId 
      : (notification as CommentNotification).notificationId

    return (
      <Card key={notificationId} className="mb-3">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-blue-500" />
              <Badge variant={isTaskNotification ? 'default' : 'secondary'}>
                {isTaskNotification ? 'Task' : 'Comment'}
              </Badge>
              {isRead && <Badge variant="outline">Read</Badge>}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {getNotificationTime(notification)}
              </span>
              {!isRead && (
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => markAsRead(notificationId)}
                >
                  Mark as Read<CheckCircle className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{message}</p>
          {isTaskNotification && (notification as TaskNotification).additionalInfo?.projectId && (
            <p className="text-xs text-muted-foreground mt-1">
              Project: {(notification as TaskNotification).additionalInfo?.projectId}
            </p>
          )}
        </CardContent>
      </Card>
    )
  }

  const getFilteredNotifications = (notifications: typeof NotificationCenter.prototype.notifications) => {
    const allNotifications = [
      ...notifications.task_notifications.map(n => ({ ...n, type: 'task' as const })),
      ...notifications.comment_notifications.map(n => ({ ...n, type: 'comment' as const }))
    ]

    switch (filter) {
      case 'tasks':
        return notifications.task_notifications
      case 'comments':
        return notifications.comment_notifications
      default:
        return allNotifications
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto py-16 px-4 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Clock className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading notifications...</p>
        </div>
      </div>
    )
  }

  const currentNotifications = showRead ? readNotifications : notifications
  const filteredNotifications = getFilteredNotifications(currentNotifications)

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Notification Center</h1>
          <p className="text-muted-foreground">
            {showRead ? 'Read notifications' : 'Unread notifications'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={showRead ? 'default' : 'outline'}
            onClick={handleShowRead}
            className="flex items-center gap-2"
          >
            <CheckCircle className="h-4 w-4" />
            {showRead ? 'Show Unread' : 'Show Read'}
          </Button>
        </div>
      </div>

      <Tabs value={filter} onValueChange={(value) => setFilter(value as typeof filter)} className="mb-6">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="comments">Comments</TabsTrigger>
        </TabsList>
      </Tabs>

      {Array.isArray(filteredNotifications) ? (
        filteredNotifications.length > 0 ? (
          <div className="space-y-4">
            {filteredNotifications.map(notification => 
              renderNotificationCard(notification, showRead)
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No notifications</h3>
              <p className="text-muted-foreground">
                {showRead 
                  ? "You don't have any read notifications yet."
                  : "You're all caught up! No unread notifications."
                }
              </p>
            </CardContent>
          </Card>
        )
      ) : (
        <div className="space-y-4">
          {filteredNotifications.task_notifications?.map(notification => 
            renderNotificationCard(notification, showRead)
          )}
          {filteredNotifications.comment_notifications?.map(notification => 
            renderNotificationCard(notification, showRead)
          )}
        </div>
      )}
    </div>
  )
}

export default NotificationCenter
