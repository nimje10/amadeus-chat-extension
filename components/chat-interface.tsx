"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Menu, LogOut, Plus, User2, Bot, Copy, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { supabase } from "@/lib/supabase"
import { useRouter } from "next/navigation"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  created_at?: string
}

interface Session {
  id: string
  title: string
  created_at: string
}

interface ApiResponse {
  answer: string
  relevantChunks: Array<{
    content: string
    similarity: number
    text_match: boolean
    rank_score: number
  }>
}

interface ContentPart {
  type: "text" | "command"
  content: string
}

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [showSidebar, setShowSidebar] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    fetchSessions()
  }, [])

  useEffect(() => {
    if (messagesEndRef.current) {
      scrollToBottom()
    }
  }, [])

  // Add click outside handler
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node)) {
        setShowSidebar(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const fetchSessions = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      const { data } = await supabase
        .from("chat_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
      if (data) setSessions(data)
    }
  }

  const createNewSession = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        throw new Error("No authenticated user")
      }

      const { data: session, error } = await supabase
        .from("chat_sessions")
        .insert({
          user_id: user.id,
          title: "New Chat",
        })
        .select()
        .single()

      if (error) {
        console.error("Error creating session:", error)
        throw error
      }

      if (!session) {
        throw new Error("No session data returned")
      }

      setCurrentSessionId(session.id)
      setSessions((prev) => [session, ...prev])
      setMessages([])
      return session
    } catch (error) {
      console.error("Error in createNewSession:", error)
      return null
    }
  }

  const loadSession = async (sessionId: string) => {
    try {
      setCurrentSessionId(sessionId)
      const { data: messages, error } = await supabase
        .from("messages")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true })

      if (error) {
        throw error
      }

      if (messages) {
        setMessages(messages)
      }
      setShowSidebar(false) // Close sidebar after selection
    } catch (error) {
      console.error("Error loading session:", error)
    }
  }

  const saveMessage = async (message: Omit<Message, "id">) => {
    try {
      if (!currentSessionId) {
        throw new Error("No active session")
      }

      console.log("Attempting to save message:", {
        session_id: currentSessionId,
        ...message,
      })

      const { data, error } = await supabase
        .from("messages")
        .insert({
          session_id: currentSessionId,
          role: message.role,
          content: message.content,
        })
        .select()
        .single()

      if (error) {
        console.error("Supabase error saving message:", {
          error,
          errorMessage: error.message,
          details: error.details,
          hint: error.hint,
        })
        throw error
      }

      if (!data) {
        throw new Error("No data returned from message insert")
      }

      console.log("Message saved successfully:", data)
      return data
    } catch (error) {
      console.error("Error in saveMessage:", {
        error,
        message: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
        sessionId: currentSessionId,
        messageDetails: message,
      })
      throw error // Re-throw to handle in handleSubmit
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/")
  }

  const startNewChat = async () => {
    const session = await createNewSession()
    if (session) {
      setMessages([])
      setCurrentSessionId(session.id)
    }
  }

  const parseMessageContent = (content: string): ContentPart[] => {
    const normalizedContent = content.replace(/\n\s*\n/g, "\n").trim()
    const parts: ContentPart[] = []
    const regex = /<BEGIN_COMMAND>(.*?)<END_COMMAND>/gs
    let lastIndex = 0
    let match

    while ((match = regex.exec(normalizedContent)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          type: "text",
          content: normalizedContent.slice(lastIndex, match.index).replace(/[`'"]/g, ""),
        })
      }

      parts.push({
        type: "command",
        content: match[1]
          .replace(/^Command:\s*/, "")
          .replace(/^[`'"]+|[`'"]+$/g, "")
          .trim(),
      })

      lastIndex = match.index + match[0].length
    }

    if (lastIndex < normalizedContent.length) {
      parts.push({
        type: "text",
        content: normalizedContent.slice(lastIndex).replace(/[`'"]/g, ""),
      })
    }

    return parts
  }

  const handleCopyCommand = async (command: string) => {
    await navigator.clipboard.writeText(command)
    setCopiedCommand(command)
    setTimeout(() => setCopiedCommand(null), 2000)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    setIsLoading(true)
    let sessionId = currentSessionId

    try {
      // Create new session if none exists
      if (!sessionId) {
        const newSession = await createNewSession()
        if (!newSession) {
          throw new Error("Failed to create new session")
        }
        sessionId = newSession.id
      }

      // Create temporary user message for immediate display
      const tempUserMessage: Message = {
        id: `temp-${Date.now()}`,
        role: "user",
        content: input,
      }

      // Update UI immediately
      setMessages((prev) => [...prev, tempUserMessage])
      setInput("")

      try {
        // Save user message to database
        const savedUserMessage = await saveMessage({
          role: "user",
          content: input,
        }).catch((error) => {
          console.error("Failed to save user message:", {
            error,
            sessionId: currentSessionId,
            input,
          })
          throw new Error(`Failed to save user message: ${error instanceof Error ? error.message : "Unknown error"}`)
        })

        if (!savedUserMessage) {
          throw new Error("No message data returned from database")
        }

        // Replace temporary message with saved one
        setMessages((prev) => prev.map((msg) => (msg.id === tempUserMessage.id ? savedUserMessage : msg)))
      } catch (error) {
        // Re-throw to be caught by the outer try-catch
        throw new Error(`Message saving failed: ${error instanceof Error ? error.message : "Unknown error"}`)
      }

      // Prepare chat history
      const chatHistory = messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }))

      // Log request details
      console.log("Sending request to API:", {
        query: input,
        chatHistory: chatHistory,
      })

      // Make API request
      const response = await fetch("/api/rag", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: input,
          chatHistory,
        }),
      })

      // Get response text first for error handling
      const responseText = await response.text()

      // Log raw response
      console.log("Raw API response:", responseText)

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status} - ${responseText}`)
      }

      // Parse JSON response
      let data: ApiResponse
      try {
        data = JSON.parse(responseText)
      } catch (e) {
        throw new Error(`Invalid JSON response: ${e instanceof Error ? e.message : String(e)}`)
      }

      if (!data || typeof data.answer !== "string") {
        throw new Error(`Invalid response format: ${JSON.stringify(data)}`)
      }

      // Save assistant message
      const savedAssistantMessage = await saveMessage({
        role: "assistant",
        content: data.answer,
      })

      if (!savedAssistantMessage) {
        throw new Error("Failed to save assistant message to database")
      }

      setMessages((prev) => [...prev, savedAssistantMessage])

      // Update session title with first user message if it's still "New Chat"
      if (sessionId && messages.length === 0) {
        const truncatedTitle = input.slice(0, 50) + (input.length > 50 ? "..." : "")
        const { error: updateError } = await supabase
          .from("chat_sessions")
          .update({ title: truncatedTitle })
          .eq("id", sessionId)

        if (updateError) {
          console.error("Error updating session title:", updateError)
        } else {
          setSessions((prev) =>
            prev.map((session) => (session.id === sessionId ? { ...session, title: truncatedTitle } : session)),
          )
        }
      }
    } catch (error) {
      console.error("Error in handleSubmit:", {
        error,
        message: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      })

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          role: "assistant",
          content: `Sorry, there was an error processing your request: ${error instanceof Error ? error.message : "Unknown error"}. Please try again.`,
        },
      ])
    } finally {
      setIsLoading(false)
      scrollToBottom()
    }
  }

  useEffect(() => {
    const checkDatabaseConnection = async () => {
      try {
        const { error } = await supabase.from("messages").select("count").limit(1)

        if (error) {
          console.error("Database connection check failed:", error)
        }
      } catch (error) {
        console.error("Failed to check database connection:", error)
      }
    }

    checkDatabaseConnection()
  }, [])

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div
        ref={sidebarRef}
        className={`fixed inset-y-0 left-0 transform ${
          showSidebar ? "translate-x-0" : "-translate-x-full"
        } w-64 bg-white shadow-lg transition-transform duration-300 ease-in-out z-20`}
      >
        <div className="p-4">
          <h2 className="text-xl font-semibold mb-4">Previous Sessions</h2>
          <div className="space-y-2">
            {sessions.map((session) => (
              <div
                key={session.id}
                className={`p-2 rounded cursor-pointer transition-colors ${
                  currentSessionId === session.id ? "bg-blue-100 text-blue-700" : "hover:bg-gray-100"
                }`}
                onClick={() => loadSession(session.id)}
              >
                <div className="text-sm font-medium truncate">{session.title || "New Chat"}</div>
                <div className="text-xs text-gray-500">{new Date(session.created_at).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="bg-white shadow-sm p-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="relative" onClick={() => setShowSidebar(!showSidebar)}>
              <Menu className="h-6 w-6" />
            </Button>
            <Button variant="outline" size="sm" className="hidden md:flex items-center gap-2" onClick={startNewChat}>
              <Plus className="h-4 w-4" />
              New Chat
            </Button>
          </div>
          <div className="text-xl font-semibold">Amadeus Chat</div>
          <Button variant="ghost" size="icon" onClick={handleLogout}>
            <LogOut className="h-6 w-6" />
          </Button>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-auto p-4">
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((message) => {
              const parts = parseMessageContent(message.content)

              return (
                <div
                  key={message.id}
                  className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {message.role === "assistant" && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                      <Bot className="h-5 w-5 text-blue-600" />
                    </div>
                  )}
                  <div className="max-w-[80%]">
                    <Card className={message.role === "user" ? "bg-blue-500" : "bg-white"}>
                      <CardContent className="p-3">
                        <div className={`space-y-1 ${message.role === "user" ? "text-white" : "text-gray-700"}`}>
                          {parts.map((part, index) =>
                            part.type === "command" ? (
                              <div key={index} className="my-2 relative group">
                                <pre className="bg-gray-100 rounded p-2 pr-10 font-mono text-sm text-gray-800 overflow-x-auto">
                                  <code>{part.content}</code>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => handleCopyCommand(part.content)}
                                  >
                                    {copiedCommand === part.content ? (
                                      <Check className="h-4 w-4 text-green-500" />
                                    ) : (
                                      <Copy className="h-4 w-4" />
                                    )}
                                  </Button>
                                </pre>
                              </div>
                            ) : (
                              <span key={index} className="whitespace-pre-wrap">
                                {part.content}
                              </span>
                            ),
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                  {message.role === "user" && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                      <User2 className="h-5 w-5 text-white" />
                    </div>
                  )}
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="bg-white border-t p-4">
          <div className="max-w-3xl mx-auto">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                className="flex-1"
                disabled={isLoading}
              />
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Sending..." : "Send"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

