# Matriz Requisitos – Pruebas — FDE SAP Discovery Intelligence 1.0

| ID | Descripción | Cobertura Automatizada / Verificación |
|---|---|---|
| F01 | Crear, buscar, editar, archivar y reabrir casos; persistencia tras reinicio | `tests/integration/api.test.ts` + E2E Playwright |
| F02 | Caso redondeo: detección XY sin confundir hipótesis con hechos | `tests/unit/discoveryEngine.test.ts` + E2E |
| F03 | Entrevista adaptativa, edición de respuestas y manejo de desconocidos | `tests/unit/discoveryEngine.test.ts` + E2E |
| F04 | Detectar contradicciones y supuestos; evitar preguntas redundantes | `tests/unit/discoveryEngine.test.ts` |
| F05 | Contexto por módulo, release, país y proceso; desconocidos explícitos | `tests/unit/discoveryEngine.test.ts` |
| F06 | Fit-to-Standard con fuentes, estado de verificación y prioridad estándar | `tests/unit/discoveryEngine.test.ts` + UI Paso 4 |
| F07 | Comparación de alternativas con riesgos, impacto, esfuerzo y prerequisitos | `tests/unit/discoveryEngine.test.ts` + UI Paso 5 |
| F08 | Impacto en nómina, EC–ECP, retroactividad y revisión especializada | `tests/unit/discoveryEngine.test.ts` + UI Paso 5 |
| F09 | Readiness reproducible y bloqueos críticos efectivos | `tests/unit/discoveryEngine.test.ts` + `api.test.ts` + E2E |
| F10 | Revisión humana, auditoría e invalidación por cambios materiales | `tests/integration/api.test.ts` + `discoveryEngine.test.ts` |
| F11 | Diagnóstico exportable e identificadores de trazabilidad | `tests/integration/api.test.ts` |
| F12 | Especificación funcional y UAT trazable; bloqueo antes de aprobación | `tests/integration/api.test.ts` + E2E |
| F13 | Exportación Markdown/JSON/CSV y vista imprimible | `tests/integration/api.test.ts` + `App.tsx` (`@media print`) |
| F14 | Caso reporte Z, CECO, duplicados, vacaciones y retroactividad | `tests/unit/discoveryEngine.test.ts` + `demoCases.ts` |
| F15 | Entrada vaga, contradictoria, vacía o inválida; gestión de errores | `tests/unit/discoveryEngine.test.ts` + `api.test.ts` |
| F16 | Modo DEMO identificado, motor determinístico funcional sin credenciales | `tests/unit/aiAdapter.test.ts` + E2E |
| F17 | Adaptador IA: esquema, timeout, error, fallback; contrato probado sin fingir LIVE | `tests/unit/aiAdapter.test.ts` |
| F18 | Persistencia, aislamiento de casos, backup/restauración demo y control de acceso aplicable | `tests/integration/api.test.ts` |
| F19 | UX: navegación funcional en escritorio y móvil; teclado, contraste, estados | `tests/e2e/discovery.spec.ts` (1280x800 y 390x844) |
| F20 | Sin secretos expuestos, inputs validados, revisión de dependencias y seguridad | `npm audit` + `helmet` + Zod + `.env.example` |
| Q01-Q10 | Lint, typecheck, unit, integración, E2E, build, arranque limpio, regresión, revisión, docs | Scripts npm + logs en `fde-delivery/state/evidence/` |
