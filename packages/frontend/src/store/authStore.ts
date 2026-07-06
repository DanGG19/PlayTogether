'use client';

import { create } from 'zustand';
import {
  createJSONStorage,
  persist,
} from 'zustand/middleware';

import {
  API_URL,
  getCurrentUser,
  getErrorMessage,
} from '@/lib/api';
import type { AuthUser } from '@/types/auth';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isLoading: boolean;
  isHydrated: boolean;
  error: string | null;

  setHydrated: (value: boolean) => void;
  loginWithSpotify: () => void;
  completeSpotifyLogin: (token: string) => Promise<void>;
  fetchUser: () => Promise<AuthUser>;
  logout: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isLoading: false,
      isHydrated: false,
      error: null,

      setHydrated: (value) => {
        set({ isHydrated: value });
      },

      loginWithSpotify: () => {
        set({
          isLoading: true,
          error: null,
        });

        window.location.assign(
          `${API_URL}/auth/spotify/login`,
        );
      },

      completeSpotifyLogin: async (token) => {
        set({
          token,
          user: null,
          error: null,
        });

        await get().fetchUser();
      },

      fetchUser: async () => {
        const token = get().token;

        if (!token) {
          throw new Error(
            'No existe un token de autenticación.',
          );
        }

        set({
          isLoading: true,
          error: null,
        });

        try {
          const user = await getCurrentUser(token);

          set({
            user,
            isLoading: false,
          });

          return user;
        } catch (error) {
          set({
            token: null,
            user: null,
            isLoading: false,
            error: getErrorMessage(error),
          });

          throw error;
        }
      },

      logout: () => {
        set({
          token: null,
          user: null,
          isLoading: false,
          error: null,
        });
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'music-room-auth',
      storage: createJSONStorage(() => localStorage),

      // Solo guardamos el token. El usuario se vuelve
      // a consultar al backend.
      partialize: (state) => ({
        token: state.token,
      }),

      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);