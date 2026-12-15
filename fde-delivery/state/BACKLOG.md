# Backlog y Matriz de Trazabilidad — FDE SAP Discovery Intelligence 1.0

| ID | Requisito / Check | Componente Responsable | Estado |
|---|---|---|---|
| F01 | Crear, buscar, editar, archivar y reabrir casos; persistencia tras reinicio | API `/api/cases` + SQLite + Workspace UI | PENDING |
| F02 | Caso redondeo: detección XY sin confundir hipótesis con hechos | Motor XY determinístico + UI Análisis XY | PENDING |
| F03 | Entrevista adaptativa, edición de respuestas y manejo de desconocidos | Motor entrevista + UI Paso 2 | PENDING |
| F04 | Detectar contradicciones y supuestos; evitar preguntas redundantes | Motor contradicciones + UI Hallazgos | PENDING |
| F05 | Contexto por módulo, release, país y proceso; desconocidos explícitos | Modelo contexto SAP + UI Paso 3 | PENDING |
| F06 | Fit-to-Standard con fuentes, estado de verificación y prioridad estándar | Catálogo KB versionado + UI Paso 4 | PENDING |
| F07 | Comparación de alternativas con riesgos, impacto, esfuerzo y prerequisitos | Generador de alternativas + UI Paso 5 | PENDING |
| F08 | Impacto en nómina, EC–ECP, retroactividad y revisión especializada | Motor de impacto + UI Impacto | PENDING |
| F09 | Readiness reproducible y bloqueos críticos efectivos | Motor Readiness v1.0 + UI Semáforo/Bloqueos | PENDING |
| F10 | Revisión humana, auditoría e invalidación por cambios materiales | Workflow revisión + `material_hash` + Auditoría | PENDING |
| F11 | Diagnóstico exportable e identificadores de trazabilidad | Generador diagnóstico + IDs `REQ/Q/FND/ALT/EVD/UAT` | PENDING |
| F12 | Especificación funcional y UAT trazable; bloqueo antes de aprobación | Gate en API + UI Paso 6 | PENDING |
| F13 | Exportación Markdown/JSON/CSV y vista imprimible | Endpoints export + UI Print CSS | PENDING |
| F14 | Caso reporte Z, CECO, duplicados, vacaciones y retroactividad | Seeds Demo + Reglas de dominio SAP | PENDING |
| F15 | Entrada vaga, contradictoria, vacía o inválida; gestión de errores | Validación Zod + Reglas entrada vaga/inválida | PENDING |
| F16 | Modo DEMO identificado, motor determinístico funcional sin credenciales | `DemoDeterministicProvider` + Banner DEMO | PENDING |
| F17 | Adaptador IA: esquema, timeout, error, fallback; contrato probado sin fingir LIVE | `AIProviderAdapter` + Tests timeout/error/schema | PENDING |
| F18 | Persistencia, aislamiento de casos, backup/restauración demo y control de acceso aplicable | SQLite + `/api/demo/restore` + `/api/backup` | PENDING |
| F19 | UX: navegación funcional en escritorio y móvil; teclado, contraste, estados | React UI responsive + a11y + Playwright | PENDING |
| F20 | Sin secretos expuestos, inputs validados, revisión de dependencias y seguridad | Sanitización, CSP/headers, `npm audit`, sin secretos | PENDING |
| Q01-Q10 | Lint, typecheck, unit, integración, E2E, build, arranque limpio, regresión, revisión, docs | Scripts npm + Vitest + Playwright + Docs | PENDING |
