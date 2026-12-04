import type { User } from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { auth } from "@/firebase/firebaseConfig";
import { observeAuthState } from "@/services/authService";

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
  refreshUser: (currentUser?: User | null) => Promise<boolean>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let authChangeVersion = 0;

    const unsubscribe = observeAuthState(async (currentUser) => {
      console.log(
        "[AUTH DURUMU]",
        currentUser ? currentUser.email : "Oturum yok",
        currentUser?.emailVerified,
      );
      const currentVersion = ++authChangeVersion;

      if (!currentUser) {
        if (isMounted) {
          setUser(null);
          setIsEmailVerified(false);
          setIsLoading(false);
        }
        return;
      }

      try {
        await currentUser.reload();
      } catch (error) {
        console.error("Kullanıcı oturumu yenilenemedi:", error);
      }

      // Bu sırada başka bir hesapla oturum açılmış olabilir.
      if (!isMounted || currentVersion !== authChangeVersion) {
        return;
      }

      const latestUser = auth.currentUser;

      setUser(latestUser);
      setIsEmailVerified(latestUser?.emailVerified === true);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  /**
   * Kullanıcı bilgilerini Firebase üzerinden yeniler.
   * Hesap değişmişse eski kullanıcıyı tekrar state'e yazmaz.
   */
  const refreshUser = useCallback(
    async (currentUser?: User | null): Promise<boolean> => {
      const targetUser = currentUser ?? auth.currentUser;

      if (!targetUser) {
        setUser(null);
        return false;
      }

      try {
        await targetUser.reload();
      } catch (error) {
        console.error("Kullanıcı bilgileri yenilenemedi:", error);
        throw error;
      }

      const latestUser = auth.currentUser;

      if (!latestUser || latestUser.uid !== targetUser.uid) {
        setUser(latestUser);
        setIsEmailVerified(latestUser?.emailVerified === true);
        return false;
      }

      setUser(latestUser);

      const verified = latestUser.emailVerified === true;
      setIsEmailVerified(verified);

      return verified;
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: isEmailVerified,
        isEmailVerified,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth, AuthProvider içerisinde kullanılmalıdır.");
  }

  return context;
}
