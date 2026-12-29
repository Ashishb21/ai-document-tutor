"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { AppSidebar } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Send, FileText, MessageCircle, Upload, AlertCircle, Download, X, Loader2 } from "lucide-react"
import { PDFViewer } from "@/components/pdf/PDFViewer"
import dynamic from "next/dynamic"
import { FileUpload } from "@/components/pdf/FileUpload"
import { useDocument } from "@/hooks/use-document"
import { getDocumentBlob } from "@/lib/document-api"
import { streamChat, type ChatMessage } from "@/lib/chat-api"

const PDFThumbnails = dynamic(
  () => import("@/components/pdf/PDFThumbnails").then((mod) => ({ default: mod.PDFThumbnails })),
  {
    ssr: false,
    loading: () => <div className="text-xs text-muted-foreground text-center py-4">Loading...</div>,
  }
)

export const iframeHeight = "800px"
export const description = "A sidebar with a header and a search form."

interface Message {
  role: "user" | "assistant"
  content: string
}

export default function Page() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  // Chat state
  const [chatInput, setChatInput] = useState("")
  const [chatHistory, setChatHistory] = useState<Message[]>([
    { role: "assistant", content: "Hello! I'm your AI tutor powered by Ollama. Upload a document, select any text from it, and ask me anything!" },
  ])
  const [isStreaming, setIsStreaming] = useState(false)
  const [selectedText, setSelectedText] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const chatBottomRef = useRef<HTMLDivElement>(null)

  // PDF / document state
  const [showUpload, setShowUpload] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [showThumbnails, setShowThumbnails] = useState(false)

  const {
    currentDocument,
    currentFile,
    currentDocumentUrl,
    isUploading,
    uploadProgress,
    error,
    uploadFile,
    selectFile,
    clearError,
    loadDocuments,
  } = useDocument()

  useEffect(() => {
    if (!isLoading && !user) router.push("/auth/login")
  }, [user, isLoading, router])

  useEffect(() => {
    if (user) loadDocuments()
  }, [user, loadDocuments])

  // Auto-scroll chat to bottom on new messages / streaming tokens
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatHistory])

  // ── Text selection from PDF ────────────────────────────────────────────
  const handleTextSelect = useCallback((text: string) => {
    setSelectedText(text)
    // Pre-fill input only if the user hasn't typed anything yet
    setChatInput((prev) => (prev.trim() === "" ? "" : prev))
  }, [])

  const clearSelectedText = () => setSelectedText(null)

  // ── Send message ──────────────────────────────────────────────────────
  const handleSendMessage = useCallback(() => {
    const userText = chatInput.trim()
    if (!userText || isStreaming) return

    // Build updated history with new user message
    const userMessage: Message = { role: "user", content: userText }
    const nextHistory: Message[] = [...chatHistory, userMessage]

    // Placeholder for the streaming assistant reply
    const assistantPlaceholder: Message = { role: "assistant", content: "" }
    setChatHistory([...nextHistory, assistantPlaceholder])
    setChatInput("")
    setIsStreaming(true)

    // Only include user/assistant turns (no system) in the payload
    const messagesPayload: ChatMessage[] = nextHistory.map((m) => ({
      role: m.role,
      content: m.content,
    }))

    abortRef.current = streamChat(messagesPayload, selectedText ?? null, {
      onToken: (token) => {
        setChatHistory((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: updated[updated.length - 1].content + token,
          }
          return updated
        })
      },
      onDone: () => {
        setIsStreaming(false)
        setSelectedText(null)
        abortRef.current = null
      },
      onError: (errMsg) => {
        setChatHistory((prev) => {
          const updated = [...prev]
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: `⚠️ ${errMsg}`,
          }
          return updated
        })
        setIsStreaming(false)
        abortRef.current = null
      },
    })
  }, [chatInput, chatHistory, isStreaming, selectedText])

  const handleStopStreaming = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsStreaming(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  // ── Document helpers ──────────────────────────────────────────────────
  const handleFileUpload = async (file: File) => {
    selectFile(file)
    setShowUpload(false)
    await uploadFile(file)
  }

  const handleDownload = async () => {
    if (currentDocument) {
      try {
        const blobUrl = await getDocumentBlob(currentDocument.id)
        const link = document.createElement("a")
        link.href = blobUrl
        link.download = currentDocument.original_filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(blobUrl)
      } catch (err) {
        console.error("Download error:", err)
      }
    } else if (currentFile) {
      const url = URL.createObjectURL(currentFile)
      const link = document.createElement("a")
      link.href = url
      link.download = currentFile.name
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="[--header-height:calc(--spacing(14))]">
      <SidebarProvider className="flex flex-col">
        <SiteHeader />
        <div className="flex flex-1">
          <AppSidebar />
          <SidebarInset>
            <div className="flex flex-1 flex-col gap-3 p-3 h-[calc(100vh-4rem)]">

              {/* Error display */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <div className="flex items-center gap-2 text-red-600">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-sm">{error}</span>
                    <Button variant="ghost" size="sm" onClick={clearError} className="ml-auto">×</Button>
                  </div>
                </div>
              )}

              {/* Upload modal */}
              {showUpload && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                  <div className="bg-background p-6 rounded-lg max-w-md w-full mx-4">
                    <h3 className="text-lg font-semibold mb-4">Upload PDF Document</h3>
                    <FileUpload
                      onFileUpload={handleFileUpload}
                      isUploading={isUploading}
                      uploadProgress={uploadProgress}
                      onUploadError={(err) => console.error(err)}
                    />
                    <Button variant="outline" onClick={() => setShowUpload(false)} className="w-full mt-4">
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Main layout */}
              <div className="flex gap-3">

                {/* Thumbnails panel */}
                {showThumbnails && (
                  <Card className="w-[10%] flex flex-col" style={{ height: "calc(100vh - 8rem)" }}>
                    <CardHeader className="flex-shrink-0 py-1 px-2">
                      <CardTitle className="text-xs font-medium">Pages</CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 p-1 overflow-y-auto">
                      <PDFThumbnails
                        file={currentFile || currentDocumentUrl}
                        onPageClick={setCurrentPage}
                        currentPage={currentPage}
                      />
                    </CardContent>
                  </Card>
                )}

                {/* PDF Viewer */}
                <Card
                  className={showThumbnails ? "w-[60%] flex flex-col" : "w-[70%] flex flex-col"}
                  style={{ height: "calc(100vh - 8rem)" }}
                >
                  <CardHeader className="flex-shrink-0 py-1 px-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <FileText className="h-4 w-4" />
                        Document Viewer
                        {currentDocument && (
                          <span className="text-xs font-normal text-muted-foreground truncate max-w-64">
                            — {currentDocument.original_filename}
                          </span>
                        )}
                      </CardTitle>
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setShowUpload(true)} className="h-6 text-xs px-2">
                          <Upload className="h-3 w-3 mr-1" />Upload
                        </Button>
                        {(currentFile || currentDocumentUrl) && (
                          <Button variant="outline" size="sm" onClick={handleDownload} className="h-6 text-xs px-2">
                            <Download className="h-3 w-3 mr-1" />Download
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 p-0 overflow-y-auto" data-testid="pdf-scroll-container">
                    <PDFViewer
                      file={currentFile || currentDocumentUrl}
                      scrollToPage={currentPage}
                      onToggleThumbnails={() => setShowThumbnails((p) => !p)}
                      showThumbnails={showThumbnails}
                      onTextSelect={handleTextSelect}
                      onLoadSuccess={() => {
                        setCurrentPage(1)
                      }}
                      onLoadError={(err) => console.error("PDF load error:", err)}
                    />
                  </CardContent>
                </Card>

                {/* AI Tutor Chat */}
                <Card className="w-[30%] flex flex-col" style={{ height: "calc(100vh - 8rem)" }}>
                  <CardHeader className="flex-shrink-0 py-1 px-4">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <MessageCircle className="h-4 w-4" />
                      AI Tutor Chat
                      <span className="ml-auto text-[10px] font-normal text-muted-foreground">Ollama</span>
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="flex-1 flex flex-col p-0 min-h-0">
                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
                      {chatHistory.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[85%] px-3 py-2 rounded-lg text-sm whitespace-pre-wrap ${
                              msg.role === "user"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {msg.content}
                            {/* Blinking cursor while streaming the last assistant message */}
                            {isStreaming && i === chatHistory.length - 1 && msg.role === "assistant" && (
                              <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-current align-middle animate-pulse" />
                            )}
                          </div>
                        </div>
                      ))}

                      {/* Typing indicator shown only when streaming starts but no tokens yet */}
                      {isStreaming && chatHistory[chatHistory.length - 1]?.content === "" && (
                        <div className="flex justify-start">
                          <div className="bg-muted rounded-lg px-3 py-2">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          </div>
                        </div>
                      )}

                      <div ref={chatBottomRef} />
                    </div>

                    {/* Input area */}
                    <div className="flex-shrink-0 p-3 border-t space-y-2">
                      {/* Selected text context chip */}
                      {selectedText && (
                        <div className="flex items-start gap-1 bg-primary/10 border border-primary/20 rounded-md px-2 py-1.5">
                          <span className="text-[10px] font-medium text-primary shrink-0 mt-0.5">Context:</span>
                          <span className="text-[10px] text-muted-foreground line-clamp-2 flex-1 leading-relaxed">
                            {selectedText}
                          </span>
                          <button
                            onClick={clearSelectedText}
                            className="shrink-0 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <div className="flex gap-2 items-end">
                        <Textarea
                          placeholder={
                            selectedText
                              ? "Ask about the selected text…"
                              : "Ask anything about your document…"
                          }
                          value={chatInput}
                          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setChatInput(e.target.value)}
                          onKeyDown={handleKeyDown}
                          rows={2}
                          className="flex-1 resize-none text-sm min-h-0"
                          disabled={isStreaming}
                        />
                        {isStreaming ? (
                          <Button
                            onClick={handleStopStreaming}
                            size="sm"
                            variant="outline"
                            className="h-9 px-2 shrink-0"
                          >
                            <span className="h-3 w-3 bg-foreground rounded-sm inline-block" />
                          </Button>
                        ) : (
                          <Button
                            onClick={handleSendMessage}
                            disabled={!chatInput.trim()}
                            size="sm"
                            className="h-9 px-2 shrink-0"
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        Shift+Enter for new line · Enter to send
                      </p>
                    </div>
                  </CardContent>
                </Card>

              </div>
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </div>
  )
}
