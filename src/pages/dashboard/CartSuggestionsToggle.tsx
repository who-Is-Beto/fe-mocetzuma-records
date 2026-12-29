import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../app/providers/AuthProvider";
import { createPreferencesService } from "../../app/services/preferencesService";
import { SettingRow } from "../../components/SettingRow";

/** Mi perfil: whether the cart suggests related records before paying. */
export function CartSuggestionsToggle() {
  const { token } = useAuth();
  const service = useMemo(() => createPreferencesService(() => token ?? null), [token]);
  const [on, setOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    service
      .get()
      .then((prefs) => alive && setOn(prefs.cart_suggestions))
      .catch(() => alive && setError("No pudimos cargar esta preferencia."));
    return () => {
      alive = false;
    };
  }, [service]);

  const toggle = async () => {
    setSaving(true);
    setError("");
    try {
      setOn((await service.set({ cart_suggestions: !on })).cart_suggestions);
    } catch {
      setError("No pudimos guardar el cambio. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingRow
      title="Sugerencias antes de pagar"
      description="Te mostramos discos parecidos a los de tu carrito antes de ir al pago."
      on={on}
      saving={saving}
      error={error}
      onToggle={() => void toggle()}
    />
  );
}
