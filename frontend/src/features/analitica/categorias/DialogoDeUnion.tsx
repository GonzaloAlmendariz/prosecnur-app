// "Unir opciones" (Analítica › Categorías): un paso sobre la lista elegida. Se eligen dos
// opciones o más de las que no están en otra unión y se le pone nombre. Es un diálogo
// controlado del panel "Agrupar opciones": no tiene sentido enlazarlo fuera de la lista.

import { useEffect, useState } from "react";

import type { DataReviewOption } from "../../../api/analitica";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { formatoConteo } from "../../../lib/formatoNumero";
import { textoPlano } from "../../../lib/textoPlano";
import { Combine } from "../../../vendor/lucide-react";
import { enumerar, problemaDeUnion } from "./modeloDeUniones";
import type { UnionesDeLista } from "../../../api/analiticaUniones";

export function DialogoDeUnion({ abierto, listName, libres, opciones, declaracion, onCerrar, onUnir }: {
  abierto: boolean;
  listName: string;
  /** Los códigos que puede tomar la unión, en el orden de la lista. */
  libres: readonly string[];
  opciones: readonly DataReviewOption[];
  declaracion: UnionesDeLista;
  onCerrar: () => void;
  onUnir: (etiqueta: string, codigos: string[]) => void;
}) {
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [nombre, setNombre] = useState("");
  const [nombreTocado, setNombreTocado] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    setElegidos([]);
    setNombre("");
    setNombreTocado(false);
  }, [abierto]);

  const porCodigo = new Map(opciones.map((o) => [o.code, o]));
  const etiqueta = (c: string) => textoPlano(porCodigo.get(c)?.label ?? "") || c;
  // Mientras no se escriba un nombre, se propone el de las opciones elegidas.
  const propuesto = enumerar(libres.filter((c) => elegidos.includes(c)).map(etiqueta));
  const nombreFinal = nombreTocado ? nombre : propuesto;
  const problema = problemaDeUnion(nombreFinal, elegidos, declaracion);

  function alternar(code: string, si: boolean) {
    setElegidos((xs) => (si ? [...xs, code] : xs.filter((x) => x !== code)));
  }

  const unir = () => onUnir(nombreFinal.trim(), libres.filter((c) => elegidos.includes(c)));

  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => { if (!siguiente) onCerrar(); }}
      size="sm"
      cambiosSinGuardar={{ cantidad: elegidos.length + (nombreTocado ? 1 : 0), guardar: unir, etiqueta: "Unir", puedeGuardar: problema === null }}
      icon={<Combine size={16} aria-hidden="true" />}
      title="Unir opciones"
      subtitle={`Lista ${listName}. Vale para todas sus preguntas.`}
      closeLabel="Cerrar unir opciones"
      footerHint={problema ?? `Queda una sola opción: "${nombreFinal.trim()}"`}
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={onCerrar}>Cancelar</PulsoButton>
          <PulsoButton
            variant="primary"
            disabled={problema !== null}
            onClick={unir}
          >
            Unir
          </PulsoButton>
        </>
      )}
    >
      <PulsoFieldRow className="categorias-dialogo-union" geometryGroup="analitica/categorias-unir-opciones">
        <PulsoField label="Opciones" labelDetail={elegidos.length ? `${elegidos.length} elegidas` : undefined} group>
          <div className="categorias-dialogo-opciones" role="group" aria-label="Opciones que se unen">
            {libres.map((code) => (
              <ChipSeleccion
                key={code}
                etiqueta={etiqueta(code)}
                activo={elegidos.includes(code)}
                onAlternar={(si) => alternar(code, si)}
                cifra={typeof porCodigo.get(code)?.count === "number" ? formatoConteo(porCodigo.get(code)?.count ?? 0) : undefined}
                envuelve
              />
            ))}
          </div>
        </PulsoField>
        <PulsoField label="Nombre de la opción unida" hint="Es el rótulo que sale en tablas, gráficos y el tablero.">
          <PulsoInput
            value={nombreFinal}
            placeholder="Por ejemplo, Transporte público"
            maxLength={80}
            onChange={(e) => { setNombreTocado(true); setNombre(e.target.value); }}
          />
        </PulsoField>
      </PulsoFieldRow>
    </Dialog>
  );
}
