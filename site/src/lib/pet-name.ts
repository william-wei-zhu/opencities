import type { Key } from "./language";

/** What stands over a pet, such as "ada's duck", so nobody takes its owner's name for its own. */
export const petName = (t: (key: Key, values?: Record<string, string | number>) => string, language: string, kind: string, user: string) => { const pet = t(`pets.${kind}` as Key); return t("pets.label", { user, pet: language === "en" ? pet.toLowerCase() : pet }); };
