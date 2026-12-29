"use client"

import React, { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Upload, File, X, CheckCircle, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FileUploadProps {
  onFileUpload: (file: File) => void
  onUploadProgress?: (progress: number) => void
  onUploadComplete?: (response: unknown) => void
  onUploadError?: (error: string) => void
  isUploading?: boolean
  uploadProgress?: number
  maxSize?: number // in MB
}

export function FileUpload({
  onFileUpload,
  onUploadProgress,
  onUploadComplete,
  onUploadError,
  isUploading = false,
  uploadProgress = 0,
  maxSize = 50
}: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string>('')

  const validateFile = (file: File): string | null => {
    // Check file type
    if (file.type !== 'application/pdf') {
      return 'Please upload a PDF file only'
    }

    // Check file size (convert MB to bytes)
    const maxSizeBytes = maxSize * 1024 * 1024
    if (file.size > maxSizeBytes) {
      return `File size must be less than ${maxSize}MB`
    }

    return null
  }

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    const validationError = validateFile(file)
    if (validationError) {
      setErrorMessage(validationError)
      setUploadStatus('error')
      onUploadError?.(validationError)
      return
    }

    setSelectedFile(file)
    setUploadStatus('idle')
    setErrorMessage('')
    onFileUpload(file)
  }, [onFileUpload, onUploadError, maxSize])

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    maxFiles: 1,
    multiple: false
  })

  const removeFile = () => {
    setSelectedFile(null)
    setUploadStatus('idle')
    setErrorMessage('')
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={cn(
          "border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors",
          isDragActive && !isDragReject && "border-primary bg-primary/5",
          isDragReject && "border-red-500 bg-red-50",
          !isDragActive && "border-muted-foreground/25 hover:border-primary/50",
          selectedFile && "border-green-500 bg-green-50"
        )}
      >
        <input {...getInputProps()} />
        
        <div className="flex flex-col items-center gap-2">
          {uploadStatus === 'success' ? (
            <CheckCircle className="h-8 w-8 text-green-600" />
          ) : uploadStatus === 'error' ? (
            <AlertCircle className="h-8 w-8 text-red-600" />
          ) : (
            <Upload className="h-8 w-8 text-muted-foreground" />
          )}
          
          <div className="space-y-1">
            {isDragActive ? (
              <p className="text-sm font-medium">
                {isDragReject ? 'Invalid file type' : 'Drop your PDF here'}
              </p>
            ) : (
              <>
                <p className="text-sm font-medium">
                  Drop your PDF here, or <span className="text-primary">browse</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Maximum file size: {maxSize}MB
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Selected File Display */}
      {selectedFile && (
        <div className="border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <File className="h-8 w-8 text-red-600" />
              <div>
                <p className="text-sm font-medium truncate max-w-48">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>
            
            {!isUploading && (
              <Button
                variant="ghost"
                size="sm"
                onClick={removeFile}
                className="text-muted-foreground hover:text-red-600"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="mt-3 space-y-2">
              <Progress value={uploadProgress} className="h-2" />
              <p className="text-xs text-muted-foreground text-center">
                Uploading... {uploadProgress}%
              </p>
            </div>
          )}

          {/* Success Message */}
          {uploadStatus === 'success' && (
            <div className="mt-3 flex items-center gap-2 text-green-600">
              <CheckCircle className="h-4 w-4" />
              <p className="text-xs">Upload completed successfully!</p>
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {errorMessage && uploadStatus === 'error' && (
        <div className="border border-red-200 rounded-lg p-3 bg-red-50">
          <div className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-4 w-4" />
            <p className="text-sm">{errorMessage}</p>
          </div>
        </div>
      )}
    </div>
  )
}