import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { User } from "@workspace/api-client-react";
import { getMe, getAuthOptions } from "@/lib/utils"; // Fallback to raw fetch if needed, but we'll use a direct fetch to avoid hook rules in effects

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();

  useEffect(() => {
    async function initAuth() {
      const storedToken = localStorage.getItem("token");
      if (storedToken) {
        try {
          // Direct fetch since we are outside a component render cycle for hooks
          const res = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${storedToken}` }
          });
          if (res.ok) {
            const data = await res.json();
            setUser(data);
            setToken(storedToken);
          } else {
            handleLogout();
          }
        } catch (error) {
          console.error("Auth init failed", error);
          handleLogout();
        }
      }
      setIsLoading(false);
    }
    initAuth();
  }, []);

  const handleLogin = (newToken: string, newUser: User) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
    setUser(newUser);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setLocation("/login");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login: handleLogin,
        logout: handleLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
