import {
  fetchMyHistoryApi,
  fetchPatientsApi,
  FrontendApiError,
  readPages,
} from "./apiClient";
import type { UserRole } from "@/types/database";

export async function patientDirectory(role: UserRole) {
  if (role !== "cliente")
    return readPages((offset) => fetchPatientsApi({ offset, limit: 100 }));
  try {
    return [(await fetchMyHistoryApi({ limit: 1 })).patient];
  } catch (error) {
    if (error instanceof FrontendApiError && error.code === "NOT_FOUND")
      return [];
    throw error;
  }
}
