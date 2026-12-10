import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useMemo,
  useCallback,
} from "react";
import { Alert, Platform } from "react-native";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import {
  clearApiToken,
  fetchBackendStravaAuthUrl,
  fetchStravaActivities,
  getStoredApiToken,
  saveApiToken,
} from "../services/strava";
import { StravaActivity } from "../types/strava";

WebBrowser.maybeCompleteAuthSession();

export type SportFilterType = "all" | "Ride" | "Other";

const RIDE_SPORT_TYPES: ReadonlySet<string> = new Set([
  "Ride",
  "EBikeRide",
  "VirtualRide",
  "GravelRide",
  "MountainBikeRide",
  "EMountainBikeRide",
  "Handcycle",
  "Velomobile",
]);

const getActivitySportType = (act: StravaActivity): string =>
  act.sport_type ?? act.type ?? "";

interface StravaContextType {
  activities: StravaActivity[];
  filteredActivities: StravaActivity[];
  sportFilter: SportFilterType;
  setSportFilter: (filter: SportFilterType) => void;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  refresh: () => Promise<void>;
}

const StravaContext = createContext<StravaContextType | undefined>(undefined);

const resolveRedirectUri = () => {
  if (process.env.EXPO_PUBLIC_STRAVA_REDIRECT_URI) {
    return process.env.EXPO_PUBLIC_STRAVA_REDIRECT_URI;
  }

  if (Platform.OS === "web") {
    return AuthSession.makeRedirectUri({
      path: "oauth",
      preferLocalhost: true,
    });
  }

  // Dev build / native: never use the Expo AuthSession proxy.
  return AuthSession.makeRedirectUri({
    scheme: "velotafdashboard",
    path: "oauth",
  });
};

export function StravaProvider({ children }: { children: ReactNode }) {
  const [activities, setActivities] = useState<StravaActivity[]>([]);
  const [sportFilter, setSportFilter] = useState<SportFilterType>("Ride"); // Vélo par défaut
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const loadActivities = useCallback(async (authToken = token) => {
    if (!authToken) {
      setActivities([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const data = await fetchStravaActivities(authToken);
      setActivities(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données Strava.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  const connect = useCallback(async () => {
    try {
      setError(null);
      const appRedirectUri = resolveRedirectUri();
      const authUrl = await fetchBackendStravaAuthUrl(appRedirectUri);
      const result = await WebBrowser.openAuthSessionAsync(
        authUrl,
        appRedirectUri,
      );
      if (result.type !== "success") {
        throw new Error("Connexion Strava annulée.");
      }

      const callbackUrl = new URL(result.url);
      const apiToken = callbackUrl.searchParams.get("token");
      if (!apiToken || typeof apiToken !== "string") {
        throw new Error("Token API introuvable");
      }

      await saveApiToken(apiToken);
      setToken(apiToken);
      await loadActivities(apiToken);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erreur de connexion";
      setError(message);
      Alert.alert("Connexion Strava", message);
    }
  }, [loadActivities]);

  const disconnect = useCallback(async () => {
    await clearApiToken();
    setToken(null);
    setActivities([]);
    setError(null);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      const stored = await getStoredApiToken();
      setToken(stored);
      await loadActivities(stored);
    };
    bootstrap();
  }, []);

  // Recalcul automatique dès que l'API répond ou que l'utilisateur change de sport
  const filteredActivities = useMemo(() => {
    if (sportFilter === "all") return activities;

    if (sportFilter === "Ride") {
      return activities.filter((act) =>
        RIDE_SPORT_TYPES.has(getActivitySportType(act)),
      );
    }

    return activities.filter(
      (act) => !RIDE_SPORT_TYPES.has(getActivitySportType(act)),
    );
  }, [activities, sportFilter]);

  const value = useMemo(() => ({
    activities,
    filteredActivities,
    sportFilter,
    setSportFilter,
    loading,
    error,
    isAuthenticated: Boolean(token),
    connect,
    disconnect,
    refresh: loadActivities,
  }), [activities, filteredActivities, sportFilter, loading, error, token, connect, disconnect, loadActivities]);

  return (
    <StravaContext.Provider value={value}>
      {children}
    </StravaContext.Provider>
  );
}

export function useStrava() {
  const context = useContext(StravaContext);
  if (context === undefined)
    throw new Error("useStrava doit être utilisé dans un StravaProvider");
  return context;
}
