// Las cifras de la lista, arriba del tablero, con las tarjetas de cifra del kit: el mismo
// dibujo que Seguimiento y las demás campañas (C2, grupo `equal`).

import type { ResumenDeContactos } from "../../../../api/mailContactos";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { tarjetasDeResumen, type TarjetaDeResumen } from "./modeloContactos";

type Props = {
  resumen: ResumenDeContactos;
};

const TONO: Record<TarjetaDeResumen["tono"], CifraEnTarjeta["tono"]> = {
  neutro: undefined,
  acento: undefined,
  aviso: "aviso",
  exito: "listo",
};

export function ResumenContactos({ resumen }: Props) {
  const cifras: CifraEnTarjeta[] = tarjetasDeResumen(resumen).map((t) => ({
    id: t.id,
    rotulo: t.titulo,
    valor: t.valor,
    nota: t.detalle,
    tono: TONO[t.tono],
  }));
  return (
    <section className="rec-contactos-resumen" aria-label="Resumen de la lista">
      <CifrasEnTarjeta cifras={cifras} grupo="material-campo/correo/contactos/resumen" />
    </section>
  );
}
