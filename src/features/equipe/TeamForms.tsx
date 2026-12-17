"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ROLES } from "@/lib/roles";
import { inviteStaff, inviteStaffPhone, removeInvite, removePhoneInvite, setStaffRole } from "./actions";

type Boutique = { id: string; name: string };
const NEEDS_BOUTIQUE = ["boutique", "dieteticien", "livreur"];

function RoleFields({ role, setRole, boutiqueId, setBoutiqueId, boutiques, withClient }: {
  role: string; setRole: (r: string) => void; boutiqueId: string; setBoutiqueId: (b: string) => void; boutiques: Boutique[]; withClient: boolean;
}) {
  const t = useTranslations("pro.team");
  const roles = ROLES.filter((r) => withClient || r !== "client");
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block space-y-1">
        <span className="text-xs font-medium">{t("role")}</span>
        <select name="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
          {roles.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
        </select>
      </label>
      {NEEDS_BOUTIQUE.includes(role) && (
        <label className="block space-y-1">
          <span className="text-xs font-medium">{t("boutique")}</span>
          <select name="boutique" className="input" value={boutiqueId} onChange={(e) => setBoutiqueId(e.target.value)}>
            <option value="">—</option>
            {boutiques.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

export function InviteForm({ boutiques }: { boutiques: Boutique[] }) {
  const t = useTranslations("pro.team");
  const [by, setBy] = useState<"phone" | "email">("phone");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("livreur");
  const [boutiqueId, setBoutiqueId] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="card space-y-3 p-4"
      data-testid="invite-form"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const b = NEEDS_BOUTIQUE.includes(role) ? boutiqueId : null;
          const r = by === "phone" ? await inviteStaffPhone(phone, name, role, b) : await inviteStaff(email, role, b, name);
          setMsg(r.ok ? { ok: true, text: t(by === "phone" ? "invitedPhone" : "invited") } : { ok: false, text: t(`errors.${r.error}`) });
          if (r.ok) { setEmail(""); setPhone(""); setName(""); }
        });
      }}
    >
      <h2 className="font-semibold">{t("inviteTitle")}</h2>
      <fieldset className="space-y-1.5">
        <legend className="mb-1 text-xs font-medium">{t("loginBy")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["phone", "email"] as const).map((v) => (
            <label key={v} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${by === v ? "border-primary bg-primary/5" : "border-black/10"}`}>
              <input type="radio" name="by" value={v} checked={by === v} onChange={() => setBy(v)} className="accent-[var(--brand-primary)]" />
              {t(v === "phone" ? "byPhone" : "byEmail")}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-xs text-ink/70">{t(by === "phone" ? "inviteHelpPhone" : "inviteHelp")}</p>
      <label className="block space-y-1">
        <span className="text-xs font-medium">{t("name")}</span>
        <input name="full_name" required maxLength={120} autoComplete="off" className="input" placeholder={t("namePlaceholder")} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {by === "phone" ? (
        <label className="block space-y-1">
          <span className="text-xs font-medium">{t("phone")}</span>
          <input name="phone" type="tel" inputMode="tel" required className="input" placeholder="6XX XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
      ) : (
        <label className="block space-y-1">
          <span className="text-xs font-medium">{t("email")}</span>
          <input name="email" type="email" required className="input" placeholder="prenom@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      )}
      <RoleFields role={role} setRole={setRole} boutiqueId={boutiqueId} setBoutiqueId={setBoutiqueId} boutiques={boutiques} withClient={false} />
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-primary" : "text-sm text-red-700"}>{msg.text}</p>}
      <button className="btn-primary w-full sm:w-auto" disabled={pending} aria-busy={pending}>{t("invite")}</button>
    </form>
  );
}

export function MemberRow({ member, boutiques }: {
  member: { id: string; full_name: string; email: string | null; phone: string | null; role: string; boutique_id: string | null };
  boutiques: Boutique[];
}) {
  const t = useTranslations("pro.team");
  const [role, setRole] = useState(member.role);
  const [boutiqueId, setBoutiqueId] = useState(member.boutique_id ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const changed = role !== member.role || (boutiqueId || null) !== member.boutique_id;
  return (
    <li className="card space-y-2 p-4" data-testid="member">
      <div className="min-w-0">
        <p className="font-semibold break-words">{member.full_name || member.email || member.phone}</p>
        <p className="text-xs text-ink/70 break-all">{[member.email, member.phone].filter(Boolean).join(" · ")}</p>
      </div>
      <RoleFields role={role} setRole={setRole} boutiqueId={boutiqueId} setBoutiqueId={setBoutiqueId} boutiques={boutiques} withClient />
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-primary" : "text-sm text-red-700"}>{msg.text}</p>}
      <button
        className="btn-outline min-h-9 text-xs"
        disabled={!changed || pending}
        onClick={() => start(async () => {
          const r = await setStaffRole(member.id, role, NEEDS_BOUTIQUE.includes(role) ? boutiqueId : null);
          setMsg(r.ok ? { ok: true, text: t("saved") } : { ok: false, text: t(`errors.${r.error}`) });
          if (!r.ok) { setRole(member.role); setBoutiqueId(member.boutique_id ?? ""); }
        })}
      >
        {t("save")}
      </button>
    </li>
  );
}

export function InviteRow({ email, phone, name, roleLabel }: { email?: string; phone?: string; name?: string | null; roleLabel: string }) {
  const t = useTranslations("pro.team");
  const [pending, start] = useTransition();
  return (
    <li className="flex items-center gap-2 py-2" data-testid="invite">
      <div className="min-w-0 flex-1">
        <p className="text-sm break-all">{[name, email ?? phone].filter(Boolean).join(" · ")}</p>
        <p className="text-xs text-ink/70">{roleLabel}</p>
      </div>
      <button className="btn min-h-9 px-3 text-xs text-red-700 underline" disabled={pending} onClick={() => start(async () => { if (phone) await removePhoneInvite(phone); else if (email) await removeInvite(email); })}>
        {t("remove")}
      </button>
    </li>
  );
}
