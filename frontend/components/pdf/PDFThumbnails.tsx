"use client"

import React, { useState, useCallback } from 'react'
import dynamic from 'next/dynamic'

// Dynamically import react-pdf components to avoid SSR issues
const Document = dynamic(
  () => import('react-pdf').then((mod) => mod.Document),
  { ssr: false }
)

const Page = dynamic(
  () => import('react-pdf').then((mod) => mod.Page),
  { ssr: false }
)

// Import CSS for react-pdf only on client side
if (typeof window !== 'undefined') {
  import('react-pdf/dist/Page/AnnotationLayer.css')
  import('react-pdf/dist/Page/TextLayer.css')
  
  // Set up PDF.js worker
  import('react-pdf').then((pdfjs) => {
    pdfjs.pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.pdfjs.version}/build/pdf.worker.min.mjs`
  })
}

interface PDFThumbnailsProps {
  file: File | string | null
  onPageClick?: (pageNumber: number) => void
  currentPage?: number
}

export function PDFThumbnails({ file, onPageClick, currentPage = 1 }: PDFThumbnailsProps) {
  const [numPages, setNumPages] = useState<number>(0)

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
  }, [])

  const handlePageClick = (pageNumber: number) => {
    onPageClick?.(pageNumber)
  }

  // Show loading state if running on server or components not loaded
  if (typeof window === 'undefined' || !Document || !Page) {
    return (
      <div className="text-xs text-muted-foreground text-center py-4">
        Loading...
      </div>
    )
  }

  if (!file) {
    return (
      <div className="text-xs text-muted-foreground text-center py-4">
        No document loaded
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <Document
        file={file}
        onLoadSuccess={onDocumentLoadSuccess}
        loading={
          <div className="text-xs text-muted-foreground text-center py-4">
            Loading thumbnails...
          </div>
        }
        error={
          <div className="text-xs text-red-600 text-center py-4">
            Failed to load thumbnails
          </div>
        }
      >
        {Array.from(new Array(numPages), (_, index) => {
          const pageNumber = index + 1
          const isCurrentPage = pageNumber === currentPage
          
          return (
            <div
              key={`thumbnail_${pageNumber}`}
              className={`cursor-pointer border-2 rounded p-0.5 transition-colors ${
                isCurrentPage 
                  ? 'border-blue-500 bg-blue-50' 
                  : 'border-gray-200 hover:border-gray-400'
              }`}
              onClick={() => handlePageClick(pageNumber)}
            >
              <Page
                pageNumber={pageNumber}
                scale={0.12}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                className="w-full"
              />
              <div className={`text-[10px] text-center mt-0.5 ${
                isCurrentPage ? 'text-blue-600 font-medium' : 'text-muted-foreground'
              }`}>
                {pageNumber}
              </div>
            </div>
          )
        })}
      </Document>
    </div>
  )
}