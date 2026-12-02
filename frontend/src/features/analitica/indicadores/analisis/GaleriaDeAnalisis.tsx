// "Nuevo análisis" (prototipo, `vGaleriaAn`; captura 17-analisis-galeria): los
// tipos de análisis, cada tarjeta entera es el botón. Los que necesitan la
// relación caso a caso entre indicadores (correlaciones) se ven con su causa y
// no se crean: el motor todavía no la publica.
//
// Es un diálogo controlado: la dirección ya tiene ocupado su panel con la vista
// Análisis (`?panel=analisis-indicadores`), y la gramática admite uno.

import { Dialog } from "../../../../components/Dialog";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { Plus } from "../../../../vendor/lucide-react";
import { TIPOS_DE_ANALISIS, type TipoCreable } from "./modeloDeAnalisis";

export function GaleriaDeAnalisis({ abierta, onCerrar, onCrear }: {
  abierta: boolean;
  onCerrar: () => void;
  onCrear: (tipo: TipoCreable) => void;
}) {
  return (
    <Dialog
      open={abierta}
      onOpenChange={(si) => {
        if (!si) onCerrar();
      }}
      size="lg"
      title="Nuevo análisis"
      icon={<Plus size={16} aria-hidden="true" />}
      closeLabel="Cerrar la galería de análisis"
    >
      {/* C1: las tarjetas son pares; comparten marco. */}
      <ul className="ind-tipos" aria-label="Tipos de análisis" data-qa-geometry-group="analitica/analisis-galeria" data-qa-geometry-contract="equal">
        {TIPOS_DE_ANALISIS.map((t) => (
          <TarjetaAccionable key={t.tipo} as="li" className="ind-tipo" deshabilitada={t.falta !== null}>
            <span className="ind-glifo" aria-hidden="true">{t.glifo}</span>
            <span className="ind-tipo-texto">
              {t.falta === null ? (
                <AccionPrincipal className="ind-tipo-nombre" onClick={() => onCrear(t.tipo as TipoCreable)} aria-describedby={`ind-analisis-${t.tipo}`}>
                  {t.nombre}
                </AccionPrincipal>
              ) : (
                <b className="ind-tipo-nombre">{t.nombre}</b>
              )}
              <span id={`ind-analisis-${t.tipo}`}>{t.falta ?? t.descripcion}</span>
            </span>
          </TarjetaAccionable>
        ))}
      </ul>
    </Dialog>
  );
}
