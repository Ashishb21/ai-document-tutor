"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { useRouter } from "next/navigation"
import { authAPI, type User as APIUser, type RegisterData, type LoginData } from "./api"

interface User {
  id: string
  name: string
  email: string
  avatar: string
  isVerified: boolean
}

interface AuthContextType {
  user: User | null
  token: string | null
  login: (email: string, password: string) => Promise<boolean>
  register: (userData: RegisterData) => Promise<boolean>
  googleLogin: () => Promise<boolean>
  setUserFromStorage: () => void
  logout: () => void
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Convert API user to context user format
const convertAPIUser = (apiUser: APIUser): User => ({
  id: apiUser.id,
  name: apiUser.full_name,
  email: apiUser.email,
  avatar: apiUser.avatar_url || "https://github.com/shadcn.png",
  isVerified: apiUser.is_verified,
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkAuthStatus = async () => {
      // Check if user is logged in (from localStorage or session cookie)
      const savedToken = localStorage.getItem("token")
      const savedUser = localStorage.getItem("user")
      
      if (savedUser && savedToken) {
        try {
          // Verify token first
          await authAPI.verifyToken(savedToken)
          
          // Token is valid, set user and token
          setUser(JSON.parse(savedUser))
          setToken(savedToken)
        } catch (error) {
          // Token is invalid, clear everything
          console.error("Token verification failed:", error)
          localStorage.removeItem("token")
          localStorage.removeItem("user")
          setUser(null)
          setToken(null)
        }
      } else {
        // No token or user, clear everything
        localStorage.removeItem("token")
        localStorage.removeItem("user")
        setUser(null)
        setToken(null)
      }
      
      setIsLoading(false)
    }
    
    checkAuthStatus()
  }, [])

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const response = await authAPI.login({ email, password })
      
      const convertedUser = convertAPIUser(response.user)
      
      setUser(convertedUser)
      setToken(response.access_token)
      
      // Save to localStorage
      localStorage.setItem("token", response.access_token)
      localStorage.setItem("user", JSON.stringify(convertedUser))
      
      return true
    } catch (error) {
      console.error("Login failed:", error)
      return false
    }
  }

  const register = async (userData: RegisterData): Promise<boolean> => {
    try {
      const response = await authAPI.register(userData)
      
      if (response.success) {
        // After successful registration, automatically log the user in
        return await login(userData.email, userData.password)
      }
      
      return false
    } catch (error) {
      console.error("Registration failed:", error)
      return false
    }
  }

  const googleLogin = async (): Promise<boolean> => {
    try {
      // Get Google auth URL from backend
      const { auth_url } = await authAPI.googleLogin()
      
      // Redirect to Google OAuth
      window.location.href = auth_url
      
      return true
    } catch (error) {
      console.error("Google login failed:", error)
      return false
    }
  }

  const setUserFromStorage = () => {
    const savedToken = localStorage.getItem("token")
    const savedUser = localStorage.getItem("user")
    
    if (savedToken && savedUser) {
      setToken(savedToken)
      setUser(JSON.parse(savedUser))
    }
  }

  const logout = () => {
    // Call logout API if token exists
    if (token) {
      authAPI.logout(token).catch(error => {
        console.error("Logout API call failed:", error)
      })
    }
    
    setUser(null)
    setToken(null)
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    router.push("/auth/login")
  }

  return (
    <AuthContext.Provider value={{ user, token, login, register, googleLogin, setUserFromStorage, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}