// API service functions for backend communication

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// API Response types
interface APIResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  avatar_url?: string;
}

interface RegisterData {
  email: string;
  full_name: string;
  password: string;
}

interface LoginData {
  email: string;
  password: string;
}

// Generic API fetch function
async function apiRequest<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}/api${endpoint}`;
  
  const defaultOptions: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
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
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `API Error: ${response.status}`);
    }

    return data;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('An unexpected error occurred');
  }
}

// Authentication API functions
export const authAPI = {
  // Register new user
  register: async (userData: RegisterData): Promise<APIResponse> => {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  // Login user
  login: async (credentials: LoginData): Promise<TokenResponse> => {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },

  // Google OAuth - Get auth URL
  googleLogin: async (): Promise<{ auth_url: string; state: string }> => {
    return apiRequest('/auth/google/login', {
      method: 'GET',
    });
  },

  // Google OAuth - Handle frontend callback
  googleCallback: async (accessToken: string): Promise<TokenResponse> => {
    return apiRequest('/auth/google/frontend-callback', {
      method: 'POST',
      body: JSON.stringify({ access_token: accessToken }),
    });
  },

  // Get current user profile
  getProfile: async (token: string): Promise<User> => {
    return apiRequest('/auth/me', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  },

  // Logout user
  logout: async (token: string): Promise<APIResponse> => {
    return apiRequest('/auth/logout', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  },

  // Verify token
  verifyToken: async (token: string): Promise<APIResponse> => {
    return apiRequest('/auth/verify-token', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  },
};

// Subscription API functions
export const subscriptionAPI = {
  // Get all subscription plans
  getPlans: async () => {
    return apiRequest('/subscriptions/plans');
  },

  // Get current user subscription
  getCurrentSubscription: async (token: string) => {
    return apiRequest('/subscriptions/current', {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  },
};

// Credits API functions
export const creditsAPI = {
  // Get credit balance
  getBalance: async (token: string) => {
    return apiRequest('/credits/balance', {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  },

  // Get credit history
  getHistory: async (token: string, limit = 50, offset = 0) => {
    return apiRequest(`/credits/history?limit=${limit}&offset=${offset}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
  },
};

// Health check
export const healthCheck = async (): Promise<{ status: string }> => {
  return apiRequest('/health');
};

// Export types
export type {
  APIResponse,
  TokenResponse,
  User,
  RegisterData,
  LoginData,
};