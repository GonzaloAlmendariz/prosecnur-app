// Cada prueba empieza con la fila de lecturas del motor vacía: un pedido simulado que nunca responde ocuparía un lugar
// en las pruebas siguientes del mismo archivo.
import { beforeEach } from "vitest";
import { vaciarCola } from "./api/colaDeLecturas";
import { reloj } from "./lib/formatoFecha";

beforeEach(vaciarCola);

// Las fechas de las pruebas son de 2026 y se escriben sin el año. Con el reloj del equipo cambiarían en enero.
reloj.hoy = () => new Date(2026, 11, 15);
