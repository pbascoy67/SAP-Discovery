# Uso del contrato de entrega

El agente crea `state/` durante la ejecución. No existen resultados preaprobados. `RESULTS.json` debe reflejar pruebas ejecutadas realmente. Cada check de ACCEPTANCE.json se incluye una sola vez; los checks adicionales también deben aprobarse. Ejemplo de estructura (no constituye evidencia):

```json
{
  "version": "1.0.0",
  "tested_revision": "identificador de commit o snapshot del código probado",
  "local_start_command": "comando real de arranque",
  "verified_local_url": "http://localhost:3000",
  "critical_open": 0,
  "high_open": 0,
  "mandatory_skipped": 0,
  "failed_tests": 0,
  "passed_tests": 0,
  "checks": [
    {"id": "F01", "status": "PENDING", "command": "procedimiento reproducible", "evidence": []}
  ]
}
```

Guardar logs, capturas y resultados sanitizados dentro de `state/evidence/`. Las rutas de evidencia son relativas a `state/`, p. ej. `evidence/e2e.log`. Registrar comandos de ejecución o procedimiento reproducible para revisiones manuales. Comparar el código final con el snapshot realmente probado, no reutilizar evidencias obsoletas. El verificador Python 3.9+ comprueba cobertura de IDs, estados, existencia de archivos y campos mínimos; no ejecuta tests, no verifica la autenticidad de evidencias ni certifica SAP. Una suite real y revisión siguen siendo obligatorias. Ante error devuelve código 1.

El modo DEMO independiente es parte del alcance obligatorio; el acceso LIVE a proveedores de IA, SAP y otras aplicaciones FDE es opcional y debe señalarse como no verificado si no está disponible.
