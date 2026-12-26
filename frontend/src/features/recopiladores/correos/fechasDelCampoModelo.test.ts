import { expect, test } from "vitest";

import type { MailTemplate } from "../../../api/materialMail";
import { conFechaDelCierre, fechasPosteriores } from "./fechasDelCampoModelo";

const item = { block_id: "p1", fecha: "2026-12-18", cierre: "2026-12-11", texto: "viernes 18 de diciembre", propuesta: "viernes 11 de diciembre" };

test("una fecha repetida en dos bloques se muestra una vez", () => {
  expect(fechasPosteriores({ code: "field_dates", items: [item, { ...item, block_id: "p2" }] })).toHaveLength(1);
  expect(fechasPosteriores({ code: "contraction", items: [item] })).toEqual([]);
});

test("cambiarla reemplaza el texto en los bloques, el asunto y los datos de la campaña, y nada más", () => {
  const t = {
    subject: "Hasta el viernes 18 de diciembre", preheader: "", constants: [{ key: "fin", label: "Cierre", value: "viernes 18 de diciembre" }],
    blocks: [{ block_id: "p1", type: "paragraph", text: "Hasta el **viernes 18 de diciembre**, 18 minutos." }],
  } as unknown as MailTemplate;
  const r = conFechaDelCierre(t, item);
  expect(r.subject).toBe("Hasta el viernes 11 de diciembre");
  expect(r.blocks[0]).toMatchObject({ text: "Hasta el **viernes 11 de diciembre**, 18 minutos." });
  expect(r.constants?.[0].value).toBe("viernes 11 de diciembre");
});
