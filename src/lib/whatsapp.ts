/** Lien WhatsApp en un clic : https://wa.me/237…?text=… */
export function waLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
