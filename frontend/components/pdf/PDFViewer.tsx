"use client"

import dynamic from 'next/dynamic'

// Dynamically import the PDF viewer to avoid SSR issues
const PDFViewerClient = dynamic(
  () => import('./PDFViewerClient').then(mod => ({ default: mod.PDFViewerClient })),
  { 
    ssr: false,
    loading: () => (
      <div className="flex-1 flex items-center justify-center bg-muted/20 rounded-lg">
        <div className="text-center text-muted-foreground">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
          <p className="text-sm">Loading PDF viewer...</p>
        </div>
      </div>
    )
  }
)

interface PDFViewerProps {
  file: File | string | null
  onLoadSuccess?: (pdf: { numPages: number }) => void
  onLoadError?: (error: Error) => void
  scrollToPage?: number
  onToggleThumbnails?: () => void
  showThumbnails?: boolean
  onTextSelect?: (text: string) => void
}

export function PDFViewer(props: PDFViewerProps) {
  return <PDFViewerClient {...props} />
}