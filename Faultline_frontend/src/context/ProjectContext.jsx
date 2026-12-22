import { useCallback, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { ProjectContext } from "./project-context";

const STORAGE_KEY = "fl_active_project";

function readStoredProject() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Keeps the selected cluster available to telemetry pages. Authorization remains API-owned. */
export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [selection, setSelected] = useState(readStoredProject);
  const activeProject = user && selection?.clusterId && (
    selection.userId === user.id ||
    (!selection.userId && user.projectIds?.includes(selection.clusterId))
  ) ? selection : null;
  const setActiveProject = useCallback((project) => {
    if (!userId) return;
    const next = { ...project, userId };
    setSelected(next);
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* optional persistence */ }
  }, [userId]);
  const clearActiveProject = useCallback(() => {
    setSelected(null);
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* optional persistence */ }
  }, []);
  const value = useMemo(() => ({ activeProject, setActiveProject, clearActiveProject }), [activeProject, setActiveProject, clearActiveProject]);
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}
