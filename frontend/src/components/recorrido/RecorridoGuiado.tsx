/**
 * El recorrido guiado de una pantalla: un resalte que viaja de una zona a otra y un globo con su texto. Se abre a pedido,
 * con "Ver cómo funciona"; no ejecuta acciones ni cambia datos. Sobre Radix, que retiene el foco, cierra con Escape y lo
 * devuelve al botón que lo abrió. Las flechas del teclado avanzan y retroceden.
 */
import * as RadixDialog from "@radix-ui/react-dialog";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { PROSECNUR_MODULES, moduleChromeVars, type ProsecnurModuleSlug } from "../../lib/modules";
import { X } from "../../vendor/lucide-react";
import { PulsoButton } from "../PulsoButton";
import { elementoDelPaso, lugarDelGlobo, pasosALaVista, resalteDe, type Caja, type PasoDeRecorrido } from "./modeloRecorrido";
import "./recorrido.css";

type Props = {
  modulo: ProsecnurModuleSlug;
  pasos: readonly PasoDeRecorrido[];
  open: boolean;
  onClose: () => void;
};

export function RecorridoGuiado({ modulo, pasos, open, onClose }: Props) {
  const origen = useRef<HTMLElement | null>(null);
  const meta = PROSECNUR_MODULES.find((m) => m.slug === modulo);
  return (
    <RadixDialog.Root open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="pulso-guiado-fondo" />
        <RadixDialog.Content
          className="pulso-guiado"
          data-module={modulo}
          style={meta ? moduleChromeVars(meta) : undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            origen.current = document.activeElement as HTMLElement | null;
            (e.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-siguiente]")?.focus();
          }}
          // Sin `Dialog.Trigger`, Radix no sabe a dónde devolver el foco.
          onCloseAutoFocus={(e) => { e.preventDefault(); origen.current?.focus(); }}
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <Pasos pasos={pasos} onClose={onClose} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

function Pasos({ pasos, onClose }: Pick<Props, "pasos" | "onClose">) {
  const [lista] = useState(() => pasosALaVista(pasos));
  const [i, setI] = useState(0);
  const [foco, setFoco] = useState<Caja | null>(null);
  const [lugar, setLugar] = useState({ left: 0, top: 0 });
  const globo = useRef<HTMLElement | null>(null);
  const paso = lista[i];

  const ubicar = useCallback(() => {
    const el = paso ? elementoDelPaso(paso) : null;
    if (!el || !globo.current) return;
    const ventana = { width: window.innerWidth, height: window.innerHeight };
    const f = resalteDe(el.getBoundingClientRect(), ventana);
    setFoco(f);
    setLugar(lugarDelGlobo(f, { width: globo.current.offsetWidth, height: globo.current.offsetHeight }, ventana));
  }, [paso]);

  useLayoutEffect(() => {
    if (paso) elementoDelPaso(paso)?.scrollIntoView?.({ block: "nearest" });
    ubicar();
    window.addEventListener("resize", ubicar);
    return () => window.removeEventListener("resize", ubicar);
  }, [paso, ubicar]);

  if (!paso) return <RadixDialog.Title className="pulso-sr-only">Sin pasos</RadixDialog.Title>;
  const ultimo = i === lista.length - 1;
  const ir = (n: number) => {
    if (n >= lista.length) onClose();
    else setI(Math.max(0, n));
  };

  return (
    <div
      className="pulso-guiado-escena"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" && !ultimo) ir(i + 1);
        if (e.key === "ArrowLeft") ir(i - 1);
      }}
    >
      {foco ? <div className="pulso-guiado-foco" style={{ width: foco.width, height: foco.height, transform: `translate(${foco.left}px, ${foco.top}px)` }} aria-hidden="true" /> : null}
      <section ref={globo} className="pulso-guiado-globo" style={lugar}>
        <div aria-live="polite">
          <RadixDialog.Title className="pulso-guiado-titulo">{paso.titulo}</RadixDialog.Title>
          <RadixDialog.Description className="pulso-guiado-texto">{paso.texto}</RadixDialog.Description>
        </div>
        <footer>
          <span>Paso {i + 1} de {lista.length}</span>
          {i ? <PulsoButton variant="secondary" size="sm" onClick={() => ir(i - 1)}>Anterior</PulsoButton> : null}
          <PulsoButton variant="primary" size="sm" data-siguiente="" onClick={() => ir(i + 1)}>{ultimo ? "Terminar" : "Siguiente"}</PulsoButton>
        </footer>
        <button type="button" className="pulso-guiado-cerrar" aria-label="Cerrar el recorrido" onClick={onClose}><X size={16} aria-hidden="true" /></button>
      </section>
    </div>
  );
}
