import { API_BASE_URL } from "../config/api";
import { http } from "../lib/httpClient";

export type Preferences = {
  /** "Antes de pagar" suggestions in the cart. */
  cart_suggestions: boolean;
};

/** The logged-in user's preferences (part of /auth/me/). */
export function createPreferencesService(getToken: () => string | null) {
  const url = `${API_BASE_URL}/auth/me/`;
  return {
    get: () => http<Preferences>(url, { token: getToken() }),
    set: (changes: Preferences) => http<Preferences>(url, { method: "PATCH", token: getToken(), body: changes })
  };
}
