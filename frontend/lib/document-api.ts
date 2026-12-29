// Document API service functions

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface Document {
  id: string;
  user_id: string;
  filename: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  page_count?: number;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  created_at: string;
  updated_at: string;
  processed_at?: string;
}

export interface DocumentUploadResponse {
  success: boolean;
  message: string;
  document?: Document;
}

export interface APIResponse {
  success: boolean;
  message: string;
  data?: unknown;
}

// Generic API request function with auth
async function authenticatedRequest<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}/api${endpoint}`;
  
  // Get auth token from localStorage or session
  const token = localStorage.getItem('token');
  
  const defaultOptions: RequestInit = {
    headers: {
      'Authorization': token ? `Bearer ${token}` : '',
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    },
  };

  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, mergedOptions);
    
    if (response.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('token');
      window.location.href = '/auth/login';
      throw new Error('Authentication required');
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.detail || `API Error: ${response.status}`);
    }

    return data;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('An unexpected error occurred');
  }
}

// Upload a document with progress tracking
export async function uploadDocument(
  file: File,
  onProgress?: (progress: number) => void
): Promise<DocumentUploadResponse> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();

    // Track upload progress
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = Math.round((event.loaded / event.total) * 100);
        onProgress(progress);
      }
    });

    xhr.addEventListener('load', () => {
      try {
        const response = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(response);
        } else {
          reject(new Error(response.message || response.detail || 'Upload failed'));
        }
      } catch (error) {
        reject(new Error('Failed to parse response'));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Upload cancelled'));
    });

    // Open the request first
    xhr.open('POST', `${API_BASE_URL}/api/documents/upload`);
    
    // Set headers after opening but before sending
    const token = localStorage.getItem('token');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.send(formData);
  });
}

// Get all user documents
export async function getUserDocuments(): Promise<Document[]> {
  return authenticatedRequest<Document[]>('/documents/', {
    method: 'GET',
  });
}

// Get a specific document
export async function getDocument(documentId: string): Promise<Document> {
  return authenticatedRequest<Document>(`/documents/${documentId}`, {
    method: 'GET',
  });
}

// Get document as blob for PDF viewer
export async function getDocumentBlob(documentId: string): Promise<string> {
  const token = localStorage.getItem('token');
  
  if (!token) {
    throw new Error('Authentication required');
  }

  const response = await fetch(`${API_BASE_URL}/api/documents/${documentId}/download`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch document');
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

// Get document download URL (for direct downloads)
export function getDocumentDownloadUrl(documentId: string): string {
  const token = localStorage.getItem('token');
  const baseUrl = `${API_BASE_URL}/api/documents/${documentId}/download`;
  
  if (token) {
    return `${baseUrl}?token=${encodeURIComponent(token)}`;
  }
  
  return baseUrl;
}

// Delete a document
export async function deleteDocument(documentId: string): Promise<APIResponse> {
  return authenticatedRequest<APIResponse>(`/documents/${documentId}`, {
    method: 'DELETE',
  });
}

// Format file size for display
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Validate PDF file before upload
export function validatePDFFile(file: File, maxSizeMB: number = 50): string | null {
  // Check file type
  if (file.type !== 'application/pdf') {
    return 'Please upload a PDF file only';
  }

  // Check file extension
  if (!file.name.toLowerCase().endsWith('.pdf')) {
    return 'File must have .pdf extension';
  }

  // Check file size
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return `File size must be less than ${maxSizeMB}MB`;
  }

  return null;
}