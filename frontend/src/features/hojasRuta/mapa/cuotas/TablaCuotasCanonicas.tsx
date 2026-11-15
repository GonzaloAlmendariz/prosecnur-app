import { useState } from "react";

import type { FichaCuota, UnidadCuota, VistaCuotas } from "../../../../api/cuotasDimensiones";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { formatoConteo, SIN_CIFRA } from "../../../../lib/formatoNumero";
import { columnasDeCeldas, cuotaEn, fraseEstrato, fraseMetas, nombreDestino, nombreUnidad } from "./vistaCuotas";
import { AvisosCuotas } from "./CuotasPorUnidad";

type Lectura = "cuotas" | "fichas";
const LECTURAS = [["cuotas", "Cuotas"], ["fichas", "Fichas"]] as const;

/**
 * El cajón de Muestra en modo cuotas (ADR 0147): lo que hoy saldría en el envío, leído con el lector canónico. Una
 * fila por unidad (zona o sede) y una columna por celda, con el rótulo del catálogo; si el campo va en fichas, la
 * segunda lectura lista cada ficha con su rango de encuestas, sus metas, su estrato y su área.
 */
export function TablaCuotasCanonicas({ vista }: { vista: VistaCuotas }) {
  const [lectura, setLectura] = useState<Lectura>("cuotas");
  const celdas = columnasDeCeldas(vista);
  const conFichas = vista.fichas.length > 0;
  const columnas: PulsoTableColumna<UnidadCuota>[] = [
    { id: "unidad", encabezado: vista.unidades.some((u) => u.tipo === "sede") ? "Zona o sede" : "Zona", ancho: 170, celda: (u) => nombreUnidad(u), valor: (u) => nombreUnidad(u) },
    // El total va junto a la zona: en el cajón angosto las celdas pueden quedar a la derecha, el total no.
    { id: "total", encabezado: "Total", ancho: 84, tipo: "cifra", celda: (u) => <b>{formatoConteo(u.n)}</b>, valor: (u) => u.n },
    ...celdas.map((c) => ({ id: `c-${c.id}`, encabezado: c.rotulo, ancho: Math.max(84, Math.min(124, c.rotulo.length * 7 + 14)), tipo: "cifra" as const, celda: (u: UnidadCuota) => { const n = cuotaEn(u, c.id); return n == null ? <span className="hr-cuota-cero">{SIN_CIFRA}</span> : formatoConteo(n); }, valor: (u: UnidadCuota) => cuotaEn(u, c.id) })),
  ];
  const columnasFichas: PulsoTableColumna<FichaCuota>[] = [
    { id: "ump", encabezado: "Ficha", ancho: 64, tipo: "cifra", celda: (f) => formatoConteo(f.ump), valor: (f) => f.ump },
    { id: "destino", encabezado: "Distrito o área", ancho: 170, celda: (f) => nombreDestino(vista, f.zona_o_area), valor: (f) => nombreDestino(vista, f.zona_o_area) },
    { id: "rango", encabezado: "Encuestas", ancho: 110, celda: (f) => `${formatoConteo(f.rango_encuestas.desde)} a ${formatoConteo(f.rango_encuestas.hasta)}`, valor: (f) => f.rango_encuestas.desde },
    { id: "metas", encabezado: "Metas", ancho: 200, celda: (f) => fraseMetas(vista, f) },
    { id: "estrato", encabezado: "Estrato", ancho: 140, celda: (f) => fraseEstrato(vista, f) || SIN_CIFRA },
    { id: "area", encabezado: "Área", ancho: 190, celda: (f) => (f.area_asignada.length ? `${f.area_asignada.length} centros poblados, hasta ${formatoConteo(f.tope_por_punto)} por centro` : SIN_CIFRA) },
  ];
  return (
    <div className="hr-cuv-cajon">
      {conFichas ? (
        <GlidingRadioGroup value={lectura} options={LECTURAS} getOptionValue={(o) => o[0]} onValueChange={setLectura} className="hr-muestra-opciones hr-cajon-lectura" aria-label="Lectura">
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
      ) : null}
      <AvisosCuotas vista={vista} />
      {lectura === "fichas" && conFichas ? (
        <PulsoTable ariaLabel="Fichas" densidad="compacta" columnas={columnasFichas} filas={vista.fichas} idDeFila={(f) => String(f.ump)} vacio="Sin fichas declaradas." />
      ) : (
        <PulsoTable ariaLabel="Cuotas por zona" densidad="compacta" columnas={columnas} filas={vista.unidades} idDeFila={(u) => `${u.tipo}-${u.id}`} vacio="Sin zonas con cuota: confirma los distritos en Territorio y fija el N en Muestra." />
      )}
    </div>
  );
}
