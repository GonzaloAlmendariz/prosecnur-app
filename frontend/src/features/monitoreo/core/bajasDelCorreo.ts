import { useEffect, useMemo, useState } from "react";
import { apiMonitoreoMailchimpBajas, type BajaDelCorreo } from "../../../api/monitoreoMailchimp";

/** La nota que lleva en las llamadas quien salió del correo; vacía para los demás. */
export type NotaDeBaja = (codigo: string) => string;

const NOTAS: Readonly<Record<BajaDelCorreo["motivo"], string>> = {
  pidio_no_recibir: "Pidió no recibir correos",
  no_participa: "No quiere participar",
};

/** El código como lo compara el motor: mayúsculas, sin guiones ni espacios. */
const normal = (codigo: string) => codigo.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function buscadorDeBajas(bajas: readonly BajaDelCorreo[]): NotaDeBaja {
  const notas = new Map(bajas.map((b) => [normal(b.codigo), NOTAS[b.motivo]]));
  return (codigo) => notas.get(normal(codigo)) ?? "";
}

/** La nota como sigue en una línea del mensaje: ", pidió no recibir correos". */
export const notaEnLinea = (nota: string) => (nota ? nota.charAt(0).toLowerCase() + nota.slice(1) : "");

/** La nota de la persona de un caso. Sin campañas de correo en el estudio, nadie la lleva. */
export function useBajasDelCorreo(): NotaDeBaja {
  const [bajas, setBajas] = useState<readonly BajaDelCorreo[]>([]);
  useEffect(() => {
    let vivo = true;
    apiMonitoreoMailchimpBajas().then((b) => { if (vivo) setBajas(b); }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  return useMemo(() => buscadorDeBajas(bajas), [bajas]);
}
