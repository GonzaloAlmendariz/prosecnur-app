import { useEffect, useMemo, useState } from "react";
import { apiMonitoreoMailchimpBajas } from "../../../api/monitoreoMailchimp";

/** La nota que lleva en las llamadas quien se dio de baja del correo. */
export const ROTULO_DE_BAJA = "Pidió no recibir correos";

/** El código como lo compara el motor: mayúsculas, sin guiones ni espacios. */
const normal = (codigo: string) => codigo.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function buscadorDeBajas(codigos: readonly string[]): (codigo: string) => boolean {
  const conBaja = new Set(codigos.map(normal));
  return (codigo) => conBaja.has(normal(codigo));
}

/** Dice si la persona de un caso se dio de baja del correo. Sin Mailchimp en el estudio, nadie. */
export function useBajasDelCorreo(): (codigo: string) => boolean {
  const [codigos, setCodigos] = useState<readonly string[]>([]);
  useEffect(() => {
    let vivo = true;
    apiMonitoreoMailchimpBajas().then((c) => { if (vivo) setCodigos(c); }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  return useMemo(() => buscadorDeBajas(codigos), [codigos]);
}
