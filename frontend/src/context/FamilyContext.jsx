import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "../components/ui/Toast";
import { api, FAMILY_ACCESS_LOST_EVENT, VIEWING_PATIENT_KEY } from "../services/api";
import { useAuth } from "./AuthContext";

/*
 * Family accounts (patient app).
 *
 * Holds the signed-in patient's family and which person is being viewed.
 * Switching stores the member's patient ID; the API client then sends it on
 * every /me call and the server checks the family link each time. Nothing
 * here is trusted for privacy — it only drives the screens.
 */
const FamilyContext = createContext(null);

const EMPTY = { me: null, members: [], managedBy: [], maxMembers: 8 };

export function FamilyProvider({ children }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const isPatient = user?.role === "patient";
  const [family, setFamily] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [viewingId, setViewingId] = useState(() => window.localStorage.getItem(VIEWING_PATIENT_KEY) || "");

  const refresh = useCallback(async () => {
    if (!isPatient) return;
    try {
      const response = await api.get("/family");
      setFamily(response.data.data);
    } catch {
      setFamily(EMPTY);
    } finally {
      setLoaded(true);
    }
  }, [isPatient]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const switchTo = useCallback((patientId) => {
    const next = patientId || "";
    if (next) window.localStorage.setItem(VIEWING_PATIENT_KEY, next);
    else window.localStorage.removeItem(VIEWING_PATIENT_KEY);
    setViewingId(next);
  }, []);

  const activeMembers = useMemo(() => family.members.filter((member) => member.status === "active"), [family.members]);
  const viewingMember = viewingId ? activeMembers.find((member) => member.patient?.patientId === viewingId) || null : null;

  // The stored member is no longer in the family (removed, or another login): back to "me".
  useEffect(() => {
    if (loaded && viewingId && !viewingMember) switchTo("");
  }, [loaded, viewingId, viewingMember, switchTo]);

  // The server refused the member mid-session.
  useEffect(() => {
    function onLost() {
      switchTo("");
      toast.error(t("family.accessLost"));
      refresh();
    }
    window.addEventListener(FAMILY_ACCESS_LOST_EVENT, onLost);
    return () => window.removeEventListener(FAMILY_ACCESS_LOST_EVENT, onLost);
  }, [refresh, switchTo, t, toast]);

  const value = useMemo(
    () => ({
      enabled: isPatient,
      family,
      activeMembers,
      viewingMember,
      /** Changes whenever the person being viewed changes; used to reload pages. */
      viewingKey: viewingMember?.patient?.patientId || "me",
      switchTo,
      refresh,
    }),
    [isPatient, family, activeMembers, viewingMember, switchTo, refresh],
  );

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const context = useContext(FamilyContext);
  if (!context) throw new Error("useFamily must be used within FamilyProvider");
  return context;
}
