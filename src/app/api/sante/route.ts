/** Vérification de santé pour Render : répond tout de suite, sans toucher à la base. */
export const dynamic = "force-static";
export function GET() {
  return Response.json({ ok: true });
}
