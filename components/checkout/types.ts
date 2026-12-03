export type Customer = { prenom: string; nom: string; email: string; tel: string };
export type Account = "guest" | "account" | null; // choix fait à l'étape Identification
export const EMPTY_CUSTOMER: Customer = { prenom: "", nom: "", email: "", tel: "" };
export const validPhone = (s: string) => /^[+\d][\d\s.()-]{7,19}$/.test(s.trim()) && s.replace(/\D/g, "").length >= 9;
