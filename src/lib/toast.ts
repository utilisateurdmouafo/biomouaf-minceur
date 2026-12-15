/** Petite confirmation en bas de l'écran (affichée par <Toaster />). */
export function toast(message: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("app:toast", { detail: message }));
}
