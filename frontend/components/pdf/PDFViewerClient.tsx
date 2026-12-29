"use client"

import React, { useState, useCallback, useEffect, useRef } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { Button } from '@/components/ui/button'
import { 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw,
  FileText,
  Grid3x3
} from 'lucide-react'

// Import CSS for react-pdf
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

// Set up PDF.js worker
if (typeof window !== 'undefined') {
  pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`
}

interface PDFViewerClientProps {
  file: File | string | null
  onLoadSuccess?: (pdf: { numPages: number }) => void
  onLoadError?: (error: Error) => void
  scrollToPage?: number
  onToggleThumbnails?: () => void
  showThumbnails?: boolean
  onTextSelect?: (text: string) => void
}

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2]

export function PDFViewerClient({ file, onLoadSuccess, onLoadError, scrollToPage, onToggleThumbnails, showThumbnails, onTextSelect }: PDFViewerClientProps) {
  const [numPages, setNumPages] = useState<number>(0)
  const [scale, setScale] = useState<number>(1)
  const [rotation, setRotation] = useState<number>(0)
  const [pageInput, setPageInput] = useState<string>('')
  const [selectionHint, setSelectionHint] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
    onLoadSuccess?.({ numPages })
  }, [onLoadSuccess])

  const onDocumentLoadError = useCallback((error: Error) => {
    onLoadError?.(error)
  }, [onLoadError])

  const scrollToTop = () => {
    const container = document.querySelector('.pdf-container')
    container?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const scrollToBottom = () => {
    const container = document.querySelector('.pdf-container')
    container?.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
  }

  const zoomIn = () => {
    const currentIndex = ZOOM_LEVELS.findIndex(level => level >= scale)
    const nextIndex = Math.min(ZOOM_LEVELS.length - 1, currentIndex + 1)
    setScale(ZOOM_LEVELS[nextIndex])
  }

  const zoomOut = () => {
    const currentIndex = ZOOM_LEVELS.findIndex(level => level >= scale)
    const prevIndex = Math.max(0, currentIndex - 1)
    setScale(ZOOM_LEVELS[prevIndex])
  }

  const rotate = () => {
    setRotation(prev => (prev + 90) % 360)
  }

  const scrollToPageFunction = useCallback((pageNum: number) => {
    if (pageNum >= 1 && pageNum <= numPages) {
      // Wait a bit for the page to render if needed
      setTimeout(() => {
        // Try multiple possible scroll containers in priority order
        const containers = [
          document.querySelector('[data-testid="pdf-scroll-container"]'), // Primary: CardContent with overflow
          document.querySelector('.overflow-y-auto'), // CardContent with overflow class
          document.querySelector('.pdf-container'), // Fallback: inner container
          document.querySelector('[data-testid="pdf-container"]') // Fallback: inner container with testid
        ].filter(Boolean)
        
        const pageElement = document.querySelector(`[data-page-number="${pageNum}"]`)
        
        if (pageElement && containers.length > 0) {
          // Try each container until we find one that works
          for (const container of containers) {
            if (container && container.contains(pageElement)) {
              const containerRect = container.getBoundingClientRect()
              const pageRect = pageElement.getBoundingClientRect()
              
              // Calculate scroll position to center the page in the container
              const containerHeight = containerRect.height
              const pageHeight = pageRect.height
              const currentScrollTop = container.scrollTop || 0
              const relativePageTop = pageRect.top - containerRect.top
              const targetScrollTop = currentScrollTop + relativePageTop - (containerHeight / 2) + (pageHeight / 2)
              
              container.scrollTo({ top: Math.max(0, targetScrollTop), behavior: 'smooth' })
              console.log(`Scrolled to page ${pageNum} using container:`, container.className || container.tagName)
              return // Exit once we've successfully scrolled
            }
          }
        }
        
        // Enhanced fallback: scroll based on page index with better estimation
        const pageIndex = pageNum - 1
        const estimatedPageHeight = 600 // More conservative estimate
        const estimatedGap = 8 // Gap between pages
        const estimatedScrollTop = pageIndex * (estimatedPageHeight + estimatedGap)
        
        // Try fallback on any available scroll container
        for (const container of containers) {
          if (container) {
            container.scrollTo({ top: estimatedScrollTop, behavior: 'smooth' })
            console.log(`Fallback scroll to page ${pageNum} using container:`, container.className || container.tagName)
            break
          }
        }
        
        console.log(`Attempted to scroll to page ${pageNum}`, { containers: containers.length, pageElement: !!pageElement })
      }, 200) // Increased timeout for better reliability
    }
  }, [numPages])

  // Scroll to specific page when scrollToPage prop changes
  useEffect(() => {
    if (scrollToPage && scrollToPage >= 1 && scrollToPage <= numPages) {
      scrollToPageFunction(scrollToPage)
    }
  }, [scrollToPage, numPages, scrollToPageFunction])

  // Detect text selection inside the PDF container
  useEffect(() => {
    if (!onTextSelect) return
    const container = containerRef.current
    if (!container) return

    const handleMouseUp = () => {
      const selection = window.getSelection()
      if (!selection) return
      const text = selection.toString().trim()
      if (!text) return
      // Only fire when the selection is inside the PDF container
      if (container.contains(selection.anchorNode)) {
        onTextSelect(text)
        setSelectionHint(true)
        setTimeout(() => setSelectionHint(false), 1800)
      }
    }

    container.addEventListener('mouseup', handleMouseUp)
    return () => container.removeEventListener('mouseup', handleMouseUp)
  }, [onTextSelect])

  const handlePageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPageInput(e.target.value)
  }

  const handlePageInputSubmit = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const page = parseInt(pageInput)
      if (page >= 1 && page <= numPages) {
        scrollToPageFunction(page)
        setPageInput('') // Clear input after successful navigation
      } else {
        // Invalid page number - reset input
        setPageInput('')
      }
    }
  }

  const handlePageInputBlur = () => {
    const page = parseInt(pageInput)
    if (page >= 1 && page <= numPages) {
      scrollToPageFunction(page)
    }
    setPageInput('') // Always clear input on blur
  }

  if (!file) {
    return (
      <div className="flex-1 flex items-center justify-center bg-muted/20 rounded-lg">
        <div className="text-center text-muted-foreground">
          <FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">No document uploaded</h3>
          <p className="text-sm">Upload a PDF to start learning with AI</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* PDF Controls */}
      <div className="flex items-center justify-between px-2 py-0.5 border-b bg-background flex-shrink-0">
        <div className="flex items-center gap-1">
          {/* Thumbnail Toggle */}
          <Button
            variant={showThumbnails ? "default" : "outline"}
            size="sm"
            onClick={onToggleThumbnails}
            className="h-6 px-2"
          >
            <Grid3x3 className="h-3 w-3" />
          </Button>
          
          {/* Page Navigation */}
          <Button
            variant="outline"
            size="sm"
            onClick={scrollToTop}
            className="h-6 px-2"
          >
            <ChevronLeft className="h-3 w-3" />
          </Button>
          
          <div className="flex items-center gap-1 text-xs">
            <span className="text-muted-foreground text-xs">Go to:</span>
            <input
              type="number"
              placeholder="Page"
              value={pageInput}
              onChange={handlePageInputChange}
              onKeyDown={handlePageInputSubmit}
              onBlur={handlePageInputBlur}
              min={1}
              max={numPages}
              className="w-12 px-1 py-0.5 text-center border rounded text-xs"
            />
            <span className="text-muted-foreground">/{numPages}</span>
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={scrollToBottom}
            className="h-6 px-2"
          >
            <ChevronRight className="h-3 w-3" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          {/* Zoom Controls */}
          <Button
            variant="outline"
            size="sm"
            onClick={zoomOut}
            disabled={scale <= ZOOM_LEVELS[0]}
            className="h-6 px-2"
          >
            <ZoomOut className="h-3 w-3" />
          </Button>
          
          <span className="text-xs text-muted-foreground min-w-8 text-center">
            {Math.round(scale * 100)}%
          </span>
          
          <Button
            variant="outline"
            size="sm"
            onClick={zoomIn}
            disabled={scale >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
            className="h-6 px-2"
          >
            <ZoomIn className="h-3 w-3" />
          </Button>

          {/* Rotation */}
          <Button
            variant="outline"
            size="sm"
            onClick={rotate}
            className="h-6 px-2"
          >
            <RotateCcw className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* PDF Content */}
      <div ref={containerRef} className="relative bg-gray-100 p-1 pdf-container" data-testid="pdf-container">
        {selectionHint && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 bg-primary text-primary-foreground text-xs px-3 py-1 rounded-full shadow pointer-events-none animate-in fade-in">
            Text sent to chat ✓
          </div>
        )}
        <div className="flex flex-col items-center gap-2 min-w-max">
          <Document
            file={file}
            onLoadSuccess={onDocumentLoadSuccess}
            onLoadError={onDocumentLoadError}
            loading={
              <div className="flex items-center justify-center p-8">
                <div className="text-center">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
                  <p className="text-sm text-muted-foreground">Loading PDF...</p>
                </div>
              </div>
            }
            error={
              <div className="flex items-center justify-center p-8">
                <div className="text-center text-red-600">
                  <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Failed to load PDF</p>
                </div>
              </div>
            }
          >
            {Array.from(new Array(numPages), (_, index) => (
              <Page
                key={`page_${index + 1}`}
                pageNumber={index + 1}
                scale={scale}
                rotate={rotation}
                renderTextLayer={true}
                renderAnnotationLayer={true}
                className="shadow-lg mb-2"
                data-page-number={index + 1}
                onRenderError={(error: Error) => {
                  // Ignore AbortException — this fires when a render is cancelled
                  // mid-flight (e.g. zoom/rotate change). It is expected and harmless.
                  if (!error?.message?.includes('cancelled') && !error?.name?.includes('Abort')) {
                    console.error('PDF page render error:', error)
                  }
                }}
              />
            ))}
          </Document>
        </div>
      </div>
    </div>
  )
}
