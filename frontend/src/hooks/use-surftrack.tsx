import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/services/api";
import type { SurfSession, UserProfile } from "@/types/surftrack";
import { spots as demoSpots, images } from "@/mock-data/surftrack";

export type Account = UserProfile & {
  id: string;
  firstName: string;
  lastName: string;
  role: "SURFER" | "ADMIN";
};
export type ActiveSession = {
  id: string;
  spotId: string;
  date: string;
  pausedAt: string | null;
  pausedMs: number;
};
type CatalogSpot = { id: string; name: string; city: string; country: string; image: string | null };
type PersonalStats = { total: number; hours: number; average: number; reports: number };

function useApiState() {
  const cache = useQueryClient();
  const auth = useQuery({
    queryKey: ["account"],
    retry: false,
    queryFn: async () => {
      try {
        return await api<Account>("auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
  const catalog = useQuery({
    queryKey: ["spots"],
    queryFn: () => api<CatalogSpot[]>("spots"),
    retry: false,
  });
  const account = auth.data ?? null;
  const personal = useQuery({
    queryKey: ["personal", account?.id],
    enabled: !!account,
    retry: false,
    queryFn: async () => {
      const [sessions, favorites, active, statistics] = await Promise.all([
        api<SurfSession[]>("sessions"),
        api<string[]>("favorites"),
        api<ActiveSession | null>("sessions/active"),
        api<PersonalStats>("statistics/me"),
      ]);
      return { sessions, favorites, active, statistics };
    },
  });
  useEffect(() => {
    const expire = () => {
      cache.setQueryData(["account"], null);
      cache.removeQueries({ queryKey: ["personal"] });
      cache.removeQueries({ queryKey: ["research"] });
    };
    window.addEventListener("surftrack:expired", expire);
    return () => window.removeEventListener("surftrack:expired", expire);
  }, [cache]);
  const refresh = () => cache.invalidateQueries({ queryKey: ["personal"] });
  const spots = (catalog.data ?? []).map((spot) => {
    const demo = demoSpots.find((item) => item.id === spot.id);
    return {
      ...(demo ?? {
        wave: "—",
        wind: null,
        period: null,
        quality: null,
        type: "Not available",
        x: -100,
        y: -100,
      }),
      ...spot,
      image: spot.image?.trim() || demo?.image || images.coast,
      region: spot.city,
      observations: 0,
    };
  });
  return {
    account,
    spots,
    catalog,
    profile: account ?? {
      name: "",
      email: "",
      location: "",
      level: "",
      units: "",
      publicProfile: false,
      researchConsent: false,
    },
    loading: auth.isPending || (!!account && personal.isPending),
    error: auth.error ?? personal.error,
    retry: () => {
      void auth.refetch();
      if (account) void personal.refetch();
    },
    sessions: personal.data?.sessions ?? [],
    favorites: personal.data?.favorites ?? [],
    active: personal.data?.active ?? null,
    statistics: personal.data?.statistics,
    refresh,
    authenticate: async (register: boolean, input: Record<string, string>) => {
      const user = await api<Account>(register ? "auth/register" : "auth/login", "POST", input);
      cache.setQueryData(["account"], user);
    },
    logout: async () => {
      await api("auth/logout", "POST");
      window.dispatchEvent(new Event("surftrack:expired"));
    },
    toggleFavorite: async (id: string) => {
      await api(`favorites/${id}`, personal.data?.favorites.includes(id) ? "DELETE" : "POST");
      await refresh();
    },
    saveProfile: async (profile: Partial<Account>) => {
      cache.setQueryData(["account"], await api<Account>("users/me", "PATCH", profile));
    },
  };
}
const AppContext = createContext<ReturnType<typeof useApiState> | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const state = useApiState();
  return <AppContext.Provider value={state}>{children}</AppContext.Provider>;
}
export function useSurfTrack() {
  const state = useContext(AppContext);
  if (!state) throw new Error("SurfTrack requires AppProvider");
  return state;
}
