import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "wouter";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "embarcador" | "transportadora" | "motorista";
  ddd: string | null;
  phone: string | null;
  company: string | null;
  cnpj: string | null;
  logoUrl: string | null;
  segment: string | null;
  responsibleName: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  cnh: string | null;
  cnhCategory: string | null;
  cnhExpiry: string | null;
  antt: string | null;
  vehicleType: string | null;
  vehicleBrand: string | null;
  vehicleModel: string | null;
  vehicleYear: string | null;
  vehiclePlate: string | null;
  profilePhotoUrl: string | null;
  vehiclePhotoUrl: string | null;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  updateUser: (profile: any) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapProfile(profile: any): AuthUser {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email ?? "",
    role: profile.role,
    ddd: profile.ddd ?? null,
    phone: profile.phone ?? null,
    company: profile.company ?? null,
    cnpj: profile.cnpj ?? null,
    logoUrl: profile.logoUrl ?? null,
    segment: profile.segment ?? null,
    responsibleName: profile.responsibleName ?? null,
    address: profile.address ?? null,
    city: profile.city ?? null,
    state: profile.state ?? null,
    zipCode: profile.zipCode ?? null,
    cnh: profile.cnh ?? null,
    cnhCategory: profile.cnhCategory ?? null,
    cnhExpiry: profile.cnhExpiry ?? null,
    antt: profile.antt ?? null,
    vehicleType: profile.vehicleType ?? null,
    vehicleBrand: profile.vehicleBrand ?? null,
    vehicleModel: profile.vehicleModel ?? null,
    vehicleYear: profile.vehicleYear?.toString() ?? null,
    vehiclePlate: profile.vehiclePlate ?? null,
    profilePhotoUrl: profile.profilePhotoUrl ?? null,
    vehiclePhotoUrl: profile.vehiclePhotoUrl ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    if (storedToken) {
      restoreFromToken(storedToken);
    } else {
      setIsLoading(false);
    }
  }, []);

  async function restoreFromToken(storedToken: string) {
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${storedToken}` },
      });
      if (res.ok) {
        const profile = await res.json();
        setToken(storedToken);
        setUser(mapProfile(profile));
      } else {
        localStorage.removeItem("token");
      }
    } catch {
      localStorage.removeItem("token");
    } finally {
      setIsLoading(false);
    }
  }

  const handleLogin = (newToken: string, newUser: AuthUser) => {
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

  const handleUpdateUser = (profile: any) => {
    setUser(mapProfile(profile));
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login: handleLogin, logout: handleLogout, updateUser: handleUpdateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
