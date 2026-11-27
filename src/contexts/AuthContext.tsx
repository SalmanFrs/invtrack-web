import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api } from "../lib/api";
import type { AuthUser } from "../types/auth";

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem("invtrack_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("invtrack_token"),
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    !!localStorage.getItem("invtrack_token"),
  );

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    api
      .get("/me")
      .then((res) => {
        const fetchedUser = res.data.user ?? res.data.data ?? res.data;
        setUser(fetchedUser);
        localStorage.setItem("invtrack_user", JSON.stringify(fetchedUser));
      })
      .catch(() => {
        localStorage.removeItem("invtrack_token");
        localStorage.removeItem("invtrack_user");
        setToken(null);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, [token]);

  const login = async (email: string, password: string) => {
    const res = await api.post("/login", { email, password });
    const { token: newToken, user: loggedInUser } = res.data;

    localStorage.setItem("invtrack_token", newToken);
    localStorage.setItem("invtrack_user", JSON.stringify(loggedInUser));
    setToken(newToken);
    setUser(loggedInUser);
  };

  const logout = async () => {
    try {
      await api.post("/logout");
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem("invtrack_token");
      localStorage.removeItem("invtrack_user");
      setToken(null);
      setUser(null);
    }
  };

  const hasRole = (role: string) => {
    return user?.roles?.includes(role) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, login, logout, hasRole }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
