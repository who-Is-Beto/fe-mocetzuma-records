import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../app/providers/AuthProvider";
import { SettingRow } from "../SettingRow";
import { createPresaleService } from "../../app/services/presaleService";

/** Mi perfil: switch for the new-presale emails (verified accounts skip the confirmation email). */
export function PresaleAlertsToggle() {
  const { token, user } = useAuth();
  const service = useMemo(() => createPresaleService({ getToken: () => token ?? null }), [token]);
  const [on, setOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let alive = true;
    service
      .subscription()
      .then((res) => alive && setOn(res.subscribed))
      .catch(() => alive && setOn(false));
    return () => {
      alive = false;
    };
  }, [service, token]);

  const toggle = async () => {
    if (on === null) return;
    setSaving(true);
    setError("");
    try {
      setOn((await service.setSubscription(!on)).subscribed);
    } catch {
      setError("No pudimos guardar el cambio. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingRow
      title="Avísame de nuevas preventas"
      description={on ? `Te escribimos a ${user?.email ?? "tu correo"} cuando abrimos una.` : "Un correo por preventa, con precio y fecha límite."}
      on={on}
      saving={saving}
      error={error}
      onToggle={() => void toggle()}
    />
  );
}
