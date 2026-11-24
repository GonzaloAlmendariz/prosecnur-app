/**
 * Opciones del bloque elegido en el escenario (contrato de escenas, 1.3): cómo se muestra (como en la página, su
 * cifra principal, tres cifras o burbujas, según el tipo del bloque), qué cifra de una fila de cifras y qué tramo
 * de preguntas de una escala. Solo se ofrece lo que el motor acepta para ese tipo de bloque.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { MousePointer2, X } from "../../../../vendor/lucide-react";
import { rotuloDeItem } from "../bloques/FilaCifras";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { rotulosDelBloque } from "../modelo/bases";
import { TIPOS_MAPA, TIPOS_POR_FORMA_DE_CIFRA, type FormaDeEntrada } from "../modelo/composiciones";
import { bloquesDistintos, cambiarEntrada, ponerPrincipal, quitarBloque } from "../modelo/operacionesDeEscenas";
import { useArmado } from "./armado";

const COMO_EN_LA_PAGINA = "__pagina";
const NOMBRE_DE_FORMA: Readonly<Record<FormaDeEntrada, string>> = { cifra: "Cifra principal", cifras: "Tres cifras", burbujas: "Burbujas" };

export function BloqueElegido({ nombreDe }: { nombreDe: (id: string) => string }) {
  const a = useArmado();
  const eleccion = useRecorridosStore((s) => s.eleccion);
  const x = eleccion && eleccion.paso === a.paso.id && eleccion.tipo === "bloque" ? a.resuelta.entradas.find((y) => y.clave === eleccion.clave) : undefined;
  if (!x || !x.original) return null;
  const { bloque, lado } = x.entrada;
  const tipo = x.original.tipo;
  const formas: FormaDeEntrada[] = [];
  if ((TIPOS_POR_FORMA_DE_CIFRA as readonly string[]).includes(tipo)) formas.push("cifra");
  if (tipo === "fila_cifras") formas.push("cifras");
  if ((TIPOS_MAPA as readonly string[]).includes(tipo)) formas.push("burbujas");
  const items = tipo === "fila_cifras" && x.entrada.forma === "cifra" ? (x.original.consulta?.items ?? []) : [];
  const preguntas = tipo === "escala" ? (x.original.consulta?.variables ?? []) : [];
  const tramo = x.entrada.tramo ?? [0, preguntas.length];
  const distintos = bloquesDistintos(a.escena);
  const enComposicionConPrincipal = distintos.length > 1 && a.escena.composicion !== "pagina" && a.escena.composicion !== "comparacion";
  const esPrincipal = (a.escena.encuadre.principal ?? distintos[0]) === bloque;
  const esUnico = distintos.length < 2 && a.escena.composicion !== "pagina";
  const rotulos = rotulosDelBloque(a.tablero, x.pagina, x.original);
  const cambiar = (cambios: Parameters<typeof cambiarEntrada>[3]) => a.editar((e) => cambiarEntrada(e, bloque, lado, cambios));
  return (
    <div className="tablero-arm-tarjeta is-elegida" data-qa-geometry-member>
      <div className="tablero-arm-tarjeta-cab">
        <MousePointer2 size={15} strokeWidth={1.75} aria-hidden="true" />
        <span className="tablero-arm-tarjeta-tit">
          <b>Gráfico elegido</b>
          <span title={nombreDe(bloque)}>{nombreDe(bloque)}</span>
        </span>
        <PulsoButton variant="icon" size="sm" aria-label="Soltar el gráfico elegido" ayuda="Soltar" onClick={() => useRecorridosStore.getState().elegirEnEscena(null)}>
          <X size={14} aria-hidden="true" />
        </PulsoButton>
      </div>
      {formas.length ? (
        <PulsoField label="Se muestra">
          <PulsoSelect
            size="sm"
            value={x.entrada.forma ?? COMO_EN_LA_PAGINA}
            options={[{ value: COMO_EN_LA_PAGINA, label: "Como en la página" }, ...formas.map((f) => ({ value: f, label: NOMBRE_DE_FORMA[f] }))]}
            onValueChange={(v) => {
              const forma = v === COMO_EN_LA_PAGINA ? null : (v as FormaDeEntrada);
              cambiar({ forma, item: forma === "cifra" && tipo === "fila_cifras" ? (x.original?.consulta?.items[0]?.id ?? null) : null });
            }}
          />
        </PulsoField>
      ) : null}
      {items.length && x.original ? (
        <PulsoField label="Cifra">
          <PulsoSelect
            size="sm"
            value={x.entrada.item ?? items[0].id}
            options={items.map((it) => ({ value: it.id, label: rotuloDeItem(x.original as NonNullable<typeof x.original>, it, null, rotulos) }))}
            onValueChange={(item) => cambiar({ item })}
          />
        </PulsoField>
      ) : null}
      {preguntas.length > 1 ? (
        <PulsoFieldRow geometryGroup="tablero/armado-tramo" className="tablero-arm-par">
          <PulsoField label="Desde la pregunta">
            <PulsoSelect
              size="sm"
              value={String(tramo[0])}
              options={preguntas.slice(0, tramo[1]).map((_, i) => ({ value: String(i), label: String(i + 1) }))}
              onValueChange={(v) => cambiar({ tramo: Number(v) === 0 && tramo[1] === preguntas.length ? null : [Number(v), tramo[1]] })}
            />
          </PulsoField>
          <PulsoField label="Hasta la pregunta">
            <PulsoSelect
              size="sm"
              value={String(tramo[1])}
              options={preguntas.map((_, i) => i + 1).filter((n) => n > tramo[0]).map((n) => ({ value: String(n), label: String(n) }))}
              onValueChange={(v) => cambiar({ tramo: tramo[0] === 0 && Number(v) === preguntas.length ? null : [tramo[0], Number(v)] })}
            />
          </PulsoField>
        </PulsoFieldRow>
      ) : null}
      <div className="tablero-arm-tarjeta-acciones">
        {enComposicionConPrincipal ? (
          <PulsoButton variant="secondary" size="sm" aria-disabled={esPrincipal || undefined} onClick={() => !esPrincipal && a.editar((e) => ponerPrincipal(e, bloque))}>
            {esPrincipal ? "Es el principal" : "Hacer principal"}
          </PulsoButton>
        ) : null}
        <PulsoButton
          variant="secondary"
          size="sm"
          aria-disabled={esUnico || undefined}
          ayuda={esUnico ? "Es el único gráfico de la escena" : undefined}
          onClick={() => {
            if (esUnico) return;
            useRecorridosStore.getState().elegirEnEscena(null);
            a.editar((e) => quitarBloque(e, bloque));
          }}
        >
          Quitar de la escena
        </PulsoButton>
      </div>
    </div>
  );
}
