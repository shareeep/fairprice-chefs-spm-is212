import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MentionableUser } from '@/types/comment'

interface MentionAutocompleteProps {
  users: MentionableUser[]
  query: string
  onSelect: (user: MentionableUser) => void
  onClose: () => void
  textareaRef: HTMLTextAreaElement
  cursorPosition: number
}

/**
 * Autocomplete dropdown for @username mentions
 * Shows filtered list of mentionable users based on query
 * Uses portal for proper positioning in modals/dialogs
 */
export function MentionAutocomplete({
  users,
  query,
  onSelect,
  onClose,
  textareaRef,
  cursorPosition,
}: MentionAutocompleteProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Filter users based on query (case-insensitive)
  const filteredUsers = users.filter((user) =>
    user.username.toLowerCase().includes(query.toLowerCase())
  )

  // Calculate dropdown position based on cursor location in textarea
  useEffect(() => {
    if (!textareaRef) return

    const textBeforeCursor = textareaRef.value.substring(0, cursorPosition)
    const lines = textBeforeCursor.split('\n')
    const currentLine = lines.length - 1
    const currentLineText = lines[currentLine]
    
    // Get textarea position relative to viewport
    const rect = textareaRef.getBoundingClientRect()
    const style = window.getComputedStyle(textareaRef)
    const lineHeight = parseInt(style.lineHeight) || 24
    const paddingTop = parseInt(style.paddingTop) || 0
    const paddingLeft = parseInt(style.paddingLeft) || 0
    
    // Calculate approximate cursor position
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (context) {
      context.font = `${style.fontSize} ${style.fontFamily}`
      const textWidth = context.measureText(currentLineText).width
      
      setPosition({
        top: rect.top + window.scrollY + paddingTop + (currentLine * lineHeight) + lineHeight + 4,
        left: rect.left + window.scrollX + paddingLeft + textWidth
      })
    }
  }, [textareaRef, cursorPosition])

  // Reset selection when filtered users change
  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (filteredUsers.length === 0) return

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex((prev) => (prev + 1) % filteredUsers.length)
          break
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex((prev) =>
            prev === 0 ? filteredUsers.length - 1 : prev - 1
          )
          break
        case 'Enter':
          e.preventDefault()
          if (filteredUsers[selectedIndex]) {
            onSelect(filteredUsers[selectedIndex])
          }
          break
        case 'Escape':
          e.preventDefault()
          onClose()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [filteredUsers, selectedIndex, onSelect, onClose])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      
      // Don't close if clicking inside the dropdown
      if (dropdownRef.current?.contains(target)) {
        return
      }
      
      // Close if clicking outside
      onClose()
    }

    // Add listener with a delay
    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside)
    }, 200)

    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [onClose])

  const dropdownContent = (
    <div
      ref={dropdownRef}
      className="fixed w-64 bg-white border border-gray-200 rounded-md shadow-2xl max-h-64 overflow-y-auto pointer-events-auto"
      style={{ 
        top: `${position.top}px`, 
        left: `${position.left}px`,
        zIndex: 99999
      }}
    >
      {filteredUsers.length === 0 ? (
        <div className="px-3 py-2 text-sm text-gray-500">
          No users found matching "{query}"
        </div>
      ) : (
        <div className="py-1">
          {filteredUsers.map((user, index) => (
            <button
              key={user.user_id}
              type="button"
              className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-100 transition-colors cursor-pointer pointer-events-auto ${
                index === selectedIndex ? 'bg-blue-50 text-blue-700' : 'text-gray-900'
              }`}
              onMouseDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onSelect(user)
              }}
              onMouseEnter={() => {
                setSelectedIndex(index)
              }}
            >
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                  <span className="text-xs font-medium text-gray-600">
                    {user.username.substring(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">@{user.username}</div>
                  {user.full_name && (
                    <div className="text-xs text-gray-500 truncate">{user.full_name}</div>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )

  return createPortal(dropdownContent, document.body)
}
