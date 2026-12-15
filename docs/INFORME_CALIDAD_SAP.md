# Informe de Calidad Funcional SAP — FDE SAP Discovery Intelligence 2.0

## 1. Defecto Semántico Resuelto
- **Caso**: *"Necesitamos desarrollar un programa Z y un CC-nómina custom para pagar un bono extraordinario por única vez"* (Objetivo: *Liquidar un bono extraordinario en el próximo ciclo*).
- **Causa raíz en v1.0**: `detectDomainPattern` priorizaba `programa z` dentro de `z_report`, y `z_report` asumía por defecto un problema de *"saldos de ausentismo/vacaciones"*.
- **Solución v2.0 (`src/server/engine/discoveryEngine.ts`)**:
  - Clasificador multi-señal (`classifyRequirement`) con normalización sin acentos y ponderación por dominio funcional (`wage_type`, `rounding`, `duplicates`, `vacations`, `ceco`, `retroactivity`, `z_report`, `out_of_domain`).
  - `cc-nómina` + `bono` clasifica inequívocamente como **`wage_type`**, generando entrevista T512W/IT0015/impuestos y alternativas Fit-to-Standard (OH11/PU30/PA70), sin ninguna referencia espuria a vacaciones.
  - Diferenciación explícita de `fact`, `hypothesis`, `inference`, `pending_info`, `contradiction`, `assumption`, `risk`.
  - **Readiness v2.0.0**: Nunca devuelve `100%` si `X` es solo una hipótesis sin confirmar, si existen bloqueos críticos o si la solicitud es `out_of_domain`.

## 2. Cobertura del Laboratorio de Inteligencia SAP
- `tests/unit/sapIntelligence50.test.ts`: **50/50 PASS**.
- Incluye: EC, ECP, SAP Payroll, Time Tracking, Time Off, replicaciones CECO, horas extras, vacaciones, bonos extraordinarios, retroactividad, desarrollos Z, reportes, ambiguos, contradictorios, multi-módulo, variaciones lingüísticas (ES/EN/PT), errores ortográficos, fuera de dominio SAP y **pruebas metamórficas**.
