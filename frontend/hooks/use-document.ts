import { useState, useCallback } from 'react'
import { 
  uploadDocument, 
  getUserDocuments, 
  deleteDocument, 
  getDocumentBlob,
  validatePDFFile,
  Document,
  DocumentUploadResponse 
} from '@/lib/document-api'

export interface UseDocumentReturn {
  // State
  documents: Document[]
  currentDocument: Document | null
  currentFile: File | null
  currentDocumentUrl: string | null
  isUploading: boolean
  uploadProgress: number
  isLoading: boolean
  error: string | null

  // Actions
  selectDocument: (document: Document) => Promise<void>
  selectFile: (file: File) => void
  uploadFile: (file: File) => Promise<void>
  deleteDoc: (documentId: string) => Promise<void>
  loadDocuments: () => Promise<void>
  clearError: () => void
  clearCurrentDocument: () => void
}

export function useDocument(): UseDocumentReturn {
  const [documents, setDocuments] = useState<Document[]>([])
  const [currentDocument, setCurrentDocument] = useState<Document | null>(null)
  const [currentFile, setCurrentFile] = useState<File | null>(null)
  const [currentDocumentUrl, setCurrentDocumentUrl] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const clearCurrentDocument = useCallback(() => {
    setCurrentDocument(null)
    setCurrentFile(null)
    if (currentDocumentUrl) {
      URL.revokeObjectURL(currentDocumentUrl)
      setCurrentDocumentUrl(null)
    }
  }, [currentDocumentUrl])

  const selectDocument = useCallback(async (document: Document) => {
    try {
      setError(null)
      setIsLoading(true)
      
      // Clear previous document URL
      if (currentDocumentUrl) {
        URL.revokeObjectURL(currentDocumentUrl)
      }
      
      // Get blob URL for the document
      const blobUrl = await getDocumentBlob(document.id)
      
      setCurrentDocument(document)
      setCurrentFile(null)
      setCurrentDocumentUrl(blobUrl)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load document'
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }, [clearError, currentDocumentUrl])

  const selectFile = useCallback((file: File) => {
    // Validate file
    const validationError = validatePDFFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    // Clear previous document URL
    if (currentDocumentUrl) {
      URL.revokeObjectURL(currentDocumentUrl)
      setCurrentDocumentUrl(null)
    }

    setCurrentFile(file)
    setCurrentDocument(null)
    clearError()
  }, [clearError, currentDocumentUrl])

  const uploadFile = useCallback(async (file: File) => {
    try {
      setError(null)
      setIsUploading(true)
      setUploadProgress(0)

      // Validate file
      const validationError = validatePDFFile(file)
      if (validationError) {
        throw new Error(validationError)
      }

      const response: DocumentUploadResponse = await uploadDocument(
        file,
        (progress) => setUploadProgress(progress)
      )

      if (response.success && response.document) {
        // Add new document to the list
        setDocuments(prev => [response.document!, ...prev])
        
        // Set as current document and file for immediate viewing
        setCurrentDocument(response.document)
        setCurrentFile(file) // Keep the file for immediate viewing
        
        // Clear any previous document URL since we're using the file directly
        if (currentDocumentUrl) {
          URL.revokeObjectURL(currentDocumentUrl)
          setCurrentDocumentUrl(null)
        }
        
        setUploadProgress(100)
      } else {
        throw new Error(response.message || 'Upload failed')
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Upload failed'
      setError(errorMessage)
      setCurrentFile(null)
    } finally {
      setIsUploading(false)
    }
  }, [])

  const deleteDoc = useCallback(async (documentId: string) => {
    try {
      setError(null)
      setIsLoading(true)

      await deleteDocument(documentId)
      
      // Remove from documents list
      setDocuments(prev => prev.filter(doc => doc.id !== documentId))
      
      // Clear current document if it was deleted
      if (currentDocument?.id === documentId) {
        clearCurrentDocument()
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Delete failed'
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }, [currentDocument, clearCurrentDocument])

  const loadDocuments = useCallback(async () => {
    try {
      setError(null)
      setIsLoading(true)
      
      const docs = await getUserDocuments()
      setDocuments(docs)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load documents'
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }, [])

  return {
    // State
    documents,
    currentDocument,
    currentFile,
    currentDocumentUrl,
    isUploading,
    uploadProgress,
    isLoading,
    error,

    // Actions
    selectDocument,
    selectFile,
    uploadFile,
    deleteDoc,
    loadDocuments,
    clearError,
    clearCurrentDocument,
  }
}