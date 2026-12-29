"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { getErrorMessage } from "@/lib/utils"

function GoogleCallbackContent() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading")
  const [message, setMessage] = useState("")
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setUserFromStorage } = useAuth()

  useEffect(() => {
    const handleGoogleCallback = async () => {
      try {
        const success = searchParams.get("success")
        const error = searchParams.get("error")
        const token = searchParams.get("token")

        if (error) {
          throw new Error(`Google OAuth error: ${error}`)
        }

        if (!success) {
          throw new Error("No success confirmation received from backend")
        }

        setMessage("Processing Google login...")

        // If we have a JWT token from the URL, use it
        if (token) {
          console.log("JWT token received from URL:", token.substring(0, 20) + "...")
          
          // Store the JWT token
          localStorage.setItem("token", token)
          
          // The user info should also be in the cookie, but if we have the token,
          // we can also fetch user info from the API
          try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/auth/me`, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
              }
            })
            
            if (response.ok) {
              const userData = await response.json()
              console.log("Fetched user data with JWT token:", userData)
              
              // Store user data
              localStorage.setItem("user", JSON.stringify({
                id: userData.id,
                name: userData.full_name,
                email: userData.email,
                avatar: userData.avatar_url || "https://github.com/shadcn.png",
                isVerified: userData.is_verified,
              }))
              
              setUserFromStorage()
              setStatus("success")
              setMessage("Login successful! Redirecting...")
              
              setTimeout(() => {
                window.location.replace("/dashboard")
              }, 100)
              return
            }
          } catch (apiError) {
            console.error("Failed to fetch user data with JWT token:", apiError)
            // Fall back to cookie method below
          }
        }

        // Get user info from cookie set by backend
        const getCookie = (name: string) => {
          const value = `; ${document.cookie}`;
          const parts = value.split(`; ${name}=`);
          if (parts.length === 2) {
            const cookieValue = parts.pop()?.split(';').shift();
            return cookieValue && cookieValue.trim() !== '' ? cookieValue : null;
          }
          return null;
        }

        const userInfoCookie = getCookie("user_info")
        const sessionCookie = getCookie("session_token")
        
        console.log("All cookies:", document.cookie) // Debug log
        console.log("User info cookie:", userInfoCookie) // Debug log
        console.log("Session cookie exists:", !!sessionCookie) // Debug log
        
        if (!userInfoCookie) {
          // If no user info cookie but we have session cookie, make API call to get user data
          if (sessionCookie) {
            console.log("No user_info cookie but session exists, fetching user data from API...")
            try {
              const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/auth/me`, {
                method: 'GET',
                credentials: 'include',  // Include cookies
                headers: {
                  'Content-Type': 'application/json',
                }
              })
              
              if (response.ok) {
                const userData = await response.json()
                console.log("Fetched user data from API:", userData)
                
                // Store user data
                localStorage.setItem("user", JSON.stringify({
                  id: userData.id,
                  name: userData.full_name,
                  email: userData.email,
                  avatar: userData.avatar_url || "https://github.com/shadcn.png",
                  isVerified: userData.is_verified,
                }))
                
                setUserFromStorage()
                setStatus("success")
                setMessage("Login successful! Redirecting...")
                
                setTimeout(() => {
                  window.location.replace("/dashboard")
                }, 100)
                return
              }
            } catch (apiError) {
              console.error("Failed to fetch user data from API:", apiError)
            }
          }
          
          throw new Error("Authentication data not found in cookies and no valid session")
        }

        try {
          console.log("Raw cookie value:", userInfoCookie) // Debug log
          
          // The cookie value might be URL encoded, so decode it first
          let decodedCookie = userInfoCookie
          try {
            decodedCookie = decodeURIComponent(userInfoCookie)
            console.log("Decoded cookie value:", decodedCookie) // Debug log
          } catch (e) {
            console.log("Failed to decode cookie, using original:", e)
            decodedCookie = userInfoCookie
          }
          
          let userInfo
          try {
            userInfo = JSON.parse(decodedCookie)
            console.log("Parsed user info:", userInfo) // Debug log
          } catch (jsonError) {
            console.error("JSON parse error:", jsonError)
            console.error("Attempted to parse:", decodedCookie)
            throw new Error(`Failed to parse user data as JSON: ${getErrorMessage(jsonError, 'Unknown JSON error')}`)
          }
          
          if (!userInfo.id || !userInfo.email) {
            console.error("Invalid user structure:", userInfo)
            throw new Error("Invalid user data structure - missing id or email")
          }

          // Store user data in localStorage for auth context
          // Note: Session token is handled by httpOnly cookie automatically
          const userData = {
            id: userInfo.id,
            name: userInfo.full_name,
            email: userInfo.email,
            avatar: userInfo.avatar_url || "https://github.com/shadcn.png",
            isVerified: userInfo.is_verified,
          }
          
          console.log("Storing user data:", userData) // Debug log
          localStorage.setItem("user", JSON.stringify(userData))

          // Clear the temporary user info cookie (keep session_token cookie)
          document.cookie = "user_info=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=localhost;"

          // Update auth context with the stored user data
          setUserFromStorage()

          setStatus("success")
          setMessage("Login successful! Redirecting...")
          
          // Use window.location.replace for immediate navigation
          setTimeout(() => {
            window.location.replace("/dashboard")
          }, 100)

        } catch (parseError) {
          console.error("Parse error details:", parseError)
          throw new Error(`Failed to parse authentication data: ${getErrorMessage(parseError, 'Unknown parse error')}`)
        }

      } catch (error) {
        console.error("Google OAuth callback error:", error)
        setStatus("error")
        setMessage(getErrorMessage(error, "Authentication failed"))
        
        // Redirect to login page after error
        setTimeout(() => {
          router.push("/auth/login?error=google_auth_failed")
        }, 3000)
      }
    }

    handleGoogleCallback()
  }, [searchParams, router, setUserFromStorage])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-lg shadow-md p-6 text-center">
        {status === "loading" && (
          <div>
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Completing Google Sign In
            </h2>
            <p className="text-gray-600">{message || "Please wait..."}</p>
          </div>
        )}

        {status === "success" && (
          <div>
            <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="h-6 w-6 text-green-600"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path d="M5 13l4 4L19 7"></path>
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Success!
            </h2>
            <p className="text-gray-600">{message}</p>
          </div>
        )}

        {status === "error" && (
          <div>
            <div className="h-12 w-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="h-6 w-6 text-red-600"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Authentication Failed
            </h2>
            <p className="text-gray-600 mb-4">{message}</p>
            <p className="text-sm text-gray-500">
              Redirecting to login page...
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function GoogleCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">Loading...</div>
      }
    >
      <GoogleCallbackContent />
    </Suspense>
  )
}
