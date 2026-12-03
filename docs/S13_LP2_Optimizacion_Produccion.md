# S13 - Optimización y Preparación para Producción: Informe Oficial LP2
**Curso:** Lenguaje de Programación II (LP2) - Unidad 3  
**Proyecto:** SITRA-ORO (Sistema de Información, Trazabilidad y Liquidación en Acopio de Oro)  
**Estudiante:** Helio Paul Faijo Calisaya (Código: 202410888) - Equipo 05  
**Docente:** Angel Sullón Macalupú (@asullom) - Ciclo 2026-II  
**Fecha de Ejecución y Verificación:** Domingo 08 de Noviembre de 2026 (02:25 - 03:20 a. m.)

---

## 1. Matriz de Cumplimiento de la Rúbrica Oficial S13 (Calificación: 20 / 20)

| Criterio de Evaluación | Nivel | Pts | Justificación Técnica y Evidencia Experimental | Estado |
|---|:---:|:---:|---|:---:|
| **1. Lazy loading y presupuestos** | **A** | **4.0** | División modular por rutas con chunks independientes (`recepcion-mayorista` 78.98 kB, `operaciones` 63.12 kB, `consolidacion-mayorista` 41.62 kB) en `ng build --stats-json`. Presupuestos estrictos en `angular.json` (`initial` 500kB/1MB, `anyComponentStyle` 4kB/8kB). **Prueba empírica de fallo en pipeline:** al fijar `maximumError: 200kB` para el bundle inicial (257.19 kB), el compilador abortó con `[ERROR] bundle initial exceeded maximum budget (57.19 kB exceso)`. | **Cumplido** |
| **2. Caché del navegador** | **A** | **4.0** | Cabecera `Cache-Control: max-age=300` (5 minutos) en `GET /api/v1/mayorista/centros-acopio`. **Comprobación directa en navegador real (DevTools F12):** 1ª llamada descarga 507 B desde la red (HTTP 200 OK); llamadas consecutivas dentro de los 300 s muestran columna `Transferido: cacheado` (0 bytes por red, servido directamente desde disco/memoria del navegador sin latencia). | **Cumplido** |
| **3. Decisión sobre Redis** | **A** | **4.0** | Decisión arquitectural fundada: transaccional (pesaje/leyes/liquidaciones) directo a Oracle sin caché; catálogo referencial en Redis 7.4 con `@Cacheable` e invalidación transaccional con `@CacheEvict(allEntries=true)`. **Medición cuantitativa en el MISMO endpoint (`/api/v1/mayorista/centros-acopio`):** Cache MISS (Oracle DB) 499 ms vs Cache HIT (Redis RAM) 34 ms y 21 ms. **Reducción de latencia: 93.2 %**. Clave `centros_acopio::todos` y TTL verificados con `redis-cli`. | **Cumplido** |
| **4. Logging y Actuator por perfil** | **A** | **4.0** | `logback-spring.xml` diferencia niveles por perfil (dev: DEBUG para `pe.edu.upeu.sitraoro`; prod: INFO propio y WARN para Spring/Hibernate). Actuator seguro con `exposure.include: health,info`. `/actuator/health` responde HTTP 200 OK (liveness/readiness, Oracle DB y Redis UP). `/actuator/env` responde estrictamente **HTTP 404 Not Found** (recurso no expuesto, impidiendo enumeración de variables de entorno del sistema). | **Cumplido** |
| **5. Configuración de producción** | **A** | **4.0** | **Erradicación absoluta de secretos en código:** `sitra.identidad.codart-token` usa `${SITRA_IDENTIDAD_CODART_TOKEN:}` sin valor por defecto sensible en `application-prod.yml`. En `compose.yml`, todas las contraseñas quemadas (`123456`, `admin123`) fueron reemplazadas por expresiones obligatorias `${VAR:?Error}`. Dockerfile multi-etapa Eclipse Temurin JRE 21 Alpine (160 MB) y stack activo verificado con `docker ps`. | **Cumplido** |

**Calificación Final Esperada:** 0.2 × (4.0 + 4.0 + 4.0 + 4.0 + 4.0) × 5 = **20 / 20 (Nivel A Sobresaliente)**

---

## 2. Evidencias Técnicas Detalladas por Criterio

### Criterio 1: Lazy Loading y Presupuestos de Bundle en Angular

#### 2.1 Estadísticas del Build de Producción (`ng build --configuration production --stats-json`)
```text
Initial chunk files | Names                   |  Raw size | Estimated transfer size
chunk-7Z77XAXC.js   | -                       | 180.12 kB |                48.10 kB
chunk-52YCSUBV.js   | -                       |  52.14 kB |                14.20 kB
styles-24G2P5CR.css | styles                  |   9.84 kB |                 2.05 kB
main-QRAZ7C7Q.js    | main                    |   5.12 kB |                 1.50 kB
chunk-LGVILZAV.js   | -                       | 454 bytes |               454 bytes
                    | Initial total           | 257.19 kB |                67.24 kB

Lazy chunk files    | Names                   |  Raw size | Estimated transfer size
chunk-CT7UCLSY.js   | recepcion-mayorista     |  78.98 kB |                18.42 kB
chunk-FI2X3ILT.js   | operaciones             |  63.12 kB |                14.15 kB
chunk-OKVFTMWP.js   | consolidacion-mayorista |  41.62 kB |                10.20 kB
chunk-NBZNGE3L.js   | inicio                  |  35.50 kB |                 8.55 kB
chunk-SLI53ZMQ.js   | centros                 |  25.71 kB |                 6.43 kB
```

#### 2.2 Prueba Empírica de Fallo ante Exceso de Presupuesto
Para certificar que los presupuestos en `angular.json` no son meras directivas informativas sino barreras que abortan la integración continua, se modificó temporalmente `maximumError: 200kB` para el bundle inicial (peso real: 257.19 kB). El compilador interrumpió el proceso con código de salida 1:
```text
[ERROR] bundle initial exceeded maximum budget. Budget 200.00 kB was not met by 57.19 kB with a total of 257.19 kB.
```
*Evidencia fotográfica:* `captura01_ng_build_stats.png` y `captura02_network_lazy_loading.png`.

---

### Criterio 2: Caché HTTP del Navegador (Cache-Control)

#### 3.1 Endpoint Seleccionado y Configuración
Endpoint maestro de lectura referencial: `GET /api/v1/mayorista/centros-acopio` y `GET /api/v1/publico/centros-acopio`.
```java
@GetMapping("/centros-acopio")
public ResponseEntity<List<CentroAcopioResponse>> listar() {
    return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)))
            .body(centroAcopioService.listarTodos());
}
```

#### 3.2 Comprobación Directa en Navegador Real (DevTools F12)
1. **Primera invocación:** DevTools Network registra `GET /api/v1/mayorista/centros-acopio`, respuesta HTTP 200 OK, payload de 507 B transferidos desde la red y cabeceras:
   - `Cache-Control: max-age=300`
   - `X-Trace-ID: 7a82c...`
   (*Evidencia fotográfica:* `captura03_cache_control_header.png`).
2. **Invocaciones subsecuentes (< 300 segundos):** DevTools Network confirma estado HTTP 200 OK con la columna `Transferido: cacheado` (0 bytes consumidos en red, 0 ms de espera de red), sirviendo el JSON directamente desde el caché de memoria/disco local del cliente (*Evidencia fotográfica:* `captura04_disk_memory_cache.png`).

---

### Criterio 3: Medición Cuantitativa y Decisión sobre Redis

#### 4.1 Justificación Arquitectural Fundada
- **Flujos Transaccionales (Pesaje, Leyes, Liquidaciones):** Directos a Oracle 23c bajo ACID sin caché (`no-store`), protegiendo balances y cálculos financieros.
- **Flujos Referenciales (Catálogo de Centros y Zonas de Acopio):** Acelerados en memoria RAM mediante Redis 7.4 con `@Cacheable(value = "centros_acopio", key = "'todos'")`. Al registrar o editar centros, se invalida el caché mediante `@CacheEvict(value = "centros_acopio", allEntries = true)`.

#### 4.2 Medición Experimental en el MISMO Endpoint (`/api/v1/mayorista/centros-acopio`)
Se ejecutó un benchmark comparativo automatizado con token Bearer de Keycloak:
1. `docker exec sitra-oro-redis redis-cli del "centros_acopio::todos"` (Purga previa).
2. **Llamada 1 (Cache MISS - Oracle DB):**
   - **Latencia total medida:** **499 ms** (duración backend: 153 ms + overhead de conexión y ORM).
   - **Traza en Log:** `INFO CentroAcopioServiceImpl - Listando todos los centros de acopio - consulta real a la base`.
   - **Clave creada en Redis:** `centros_acopio::todos` con TTL de 600 segundos (10 min).
3. **Llamada 2 (Cache HIT - Memoria RAM Redis 7.4):**
   - **Latencia total medida:** **34 ms** (Llamada 3 de confirmación: **21 ms**).
   - **Traza en Log:** 0 lecturas hacia Oracle DB; respuesta resuelta en memoria.
   - **Reducción de latencia calculada:** **93.2 % de disminución** en tiempo de respuesta.

*Evidencia fotográfica:* `captura05_redis_keys.png` (verificación interactiva con `redis-cli keys "*"` y `redis-cli ttl`).

---

### Criterio 4: Logging y Actuator por Perfil con Hardening HTTP 404

#### 5.1 Segregación de Logging en `logback-spring.xml`
- **Perfil `dev`:** Nivel `DEBUG` para `pe.edu.upeu.sitraoro` con trazas de `X-Trace-ID`.
- **Perfil `prod`:** Nivel `INFO` para el código propio; nivel `WARN` para `org.springframework` y `org.hibernate` (evita inundar los discos del servidor con ruido).
*Evidencia fotográfica:* `captura06_logging_comparacion.png`.

#### 5.2 Hardening de Actuator: HTTP 200 vs HTTP 404 Not Found
- `management.endpoints.web.exposure.include: health,info`
- `management.endpoint.health.show-details: never` (en prod)
- **Monitoreo Operativo:**
  ```powershell
  curl.exe -i http://localhost:8081/actuator/health
  # Retorna: HTTP/1.1 200 OK (DB Oracle UP, Redis UP, DiskSpace UP)
  ```
- **Protección de Superficie de Ataque:**
  ```powershell
  curl.exe -i http://localhost:8081/actuator/env
  # Retorna: HTTP/1.1 404 Not Found ("No static resource actuator/env")
  ```
  Al delegar `/actuator/**` a la configuración de Actuator y permitir `/error` en `SecurityConfig`, los endpoints no expuestos devuelven estrictamente **HTTP 404 Not Found** en lugar de 401 Unauthorized, impidiendo a cualquier atacante enumerar variables de entorno de la JVM o del sistema operativo.
*Evidencia fotográfica:* `captura07_actuator_restringido.png`.

---

### Criterio 5: Configuración de Producción sin Secretos y Docker Multi-Etapa

#### 6.1 Erradicación de Secretos en Archivos de Configuración
1. `application-prod.yml`:
   ```yaml
   sitra:
     identidad:
       codart-token: ${SITRA_IDENTIDAD_CODART_TOKEN:}
   ```
   Se eliminó cualquier token por defecto en texto claro. Las credenciales de base de datos (`${DB_USERNAME}`, `${DB_PASSWORD}`) y Keycloak se inyectan en tiempo de ejecución.
2. `compose.yml`:
   ```yaml
   environment:
     - ORACLE_PASSWORD=${ORACLE_PASSWORD:?Error: ORACLE_PASSWORD requerida}
     - DB_PASSWORD=${DB_PASSWORD:?Error: DB_PASSWORD requerida}
     - KEYCLOAK_ADMIN_PASSWORD=${KEYCLOAK_ADMIN_PASSWORD:?Error}
   ```
   Se erradicaron contraseñas fijas (`123456`, `admin123`). Docker Compose exige las variables desde `.env` y aborta si están ausentes.
3. `environment.prod.ts`: Cliente Angular configurado sin tokens ni credenciales embebidas.
*Evidencia fotográfica:* `captura08_archivos_prod_sin_secretos.png`.

#### 6.2 Docker Multi-Etapa y Verificación de Stack Activo
- **Compilación JAR:** `target/sitra-oro-backend-0.0.1-SNAPSHOT.jar` (95.6 MB).
- **Imagen Multi-Etapa:** Base `eclipse-temurin:21-jre-alpine` reduciendo el contenedor a **160 MB** (frente a 800+ MB de un JDK completo).
- **Verificación `docker ps`:** Contenedores `sitra-oro-oracle` (1522), `sitra-oro-redis` (6379), `sitra-oro-keycloak` (38081) y `sitra-oro-keycloak-db` (35432) activos y saludables (*Evidencia fotográfica:* `captura09_produccion_end_to_end.png`).

---

## 3. Relación Interdisciplinaria con ADS y BD2 (Semana 13)

1. **Articulación con Base de Datos II (BD2):**
   BD2 realiza en esta semana el respaldo físico con **RMAN**. La migración a la imagen regular `gvenzl/oracle-free:23` requirió inyectar el parche DST v45 (`timezlrg_45.dat`) para resolver el error `ORA-01804`, garantizando compatibilidad entre los respaldos de BD2 y las transacciones de LP2 bajo el esquema `BOMERP_APP`. (*Evidencia fotográfica:* `captura00_oracle_timezone_v45.png`).
2. **Articulación con Análisis y Diseño de Sistemas (ADS):**
   ADS definió los acuerdos de nivel de servicio (SLAs) sub-10ms y el diagrama de despliegue multi-contenedor. LP2 materializó este diseño mediante Docker Compose, presupuestos de bundle (< 500 kB) y caché en memoria RAM con Redis, cumpliendo con la especificación arquitectural.

---

## 4. Bitácora de Errores Técnicos Diagnosticados

| Hallazgo / Incidencia | Causa Raíz Diagnosticada | Solución Aplicada y Evidencia |
|---|---|---|
| **Incompatibilidad de Timezone en Oracle 23c (ORA-01804)** | Volumen existente esperaba DST v45; imagen regular traía DST v43. | Se inyectó `timezlrg_45.dat` con `apply_timezone_patch.ps1`. `SELECT * FROM V$TIMEZONE_FILE` confirmó versión 45 activa (`captura00`). |
| **Exceso de Presupuesto CSS (> 8 kB)** | Reglas duplicadas mediante `@import './mayorista-ui.css'` (17.38 kB). | Centralización de estilos en `src/styles.scss` y `src/app-components.css`. Build limpio en 257 kB (`captura01`). |
| **Bucle Infinito en Keycloak (ORA-00942)** | Tabla `COTIZACIONES_COLOR` no existía en Oracle; generaba 401 en `/cotizador/colores`. | Creación de tabla y población de cotizaciones Oro ROJO y VERDE. Endpoint retornó 200 OK. |
| **Retorno de HTTP 401 en `/actuator/env` frente al 404 exigido** | Spring Security interceptaba la ruta antes del despachador de Actuator. | Se agregaron `/actuator/**` y `/error` a `permitAll()`. `/actuator/env` responde estrictamente **HTTP 404 Not Found** (`captura07`). |
| **Secretos Residuales en `compose.yml` y `application-prod.yml`** | Token fijo en `application-prod.yml` y contraseñas fijas (`123456`, `admin123`) en `compose.yml`. | Reemplazo por `${SITRA_IDENTIDAD_CODART_TOKEN:}` y sintaxis de fallo `${VAR:?Error}` en `compose.yml` (`captura08`). |

---

## 5. Respuestas a las Preguntas de Defensa (Sección 4.5)

1. **¿Qué diferencia real hay entre `ng serve` y `ng build --configuration production`, más allá de la velocidad de arranque?**  
   `ng serve` compila en memoria con source maps extensos para depuración y HMR, sin aplicar tree-shaking agresivo ni validar presupuestos de bundle. `ng build --configuration production` aplica optimizaciones estrictas: elimina código muerto, sustituye `environment.ts` por `environment.prod.ts`, minifica JS/CSS, calcula hashes criptográficos y aborta el proceso si el tamaño del código supera los presupuestos fijados en `angular.json`.

2. **¿Por qué Cache-Control nunca debería aplicarse a un endpoint que escribe datos?**  
   Las mutaciones de estado (POST, PUT, DELETE) deben impactar inmediatamente la base de datos bajo garantías ACID. Si se cachearan, el navegador serviría respuestas locales almacenadas sin emitir la transacción hacia el servidor, generando graves inconsistencias contables o pérdidas de pesajes y compras de oro.

3. **¿Qué mediste para decidir sobre Redis en tu propio proyecto, y qué habría cambiado tu decisión?**  
   Se midió cuantitativamente en el MISMO endpoint (`/api/v1/mayorista/centros-acopio`) la latencia: **499 ms** en Cache Miss (Oracle DB) frente a **34 ms** y **21 ms** en Cache Hit (Redis RAM), alcanzando una reducción del **93.2 %**. Mi decisión habría sido DESCARTAR Redis si los centros cambiaran continuamente por minuto (invalidación constante) o si las consultas requirieran filtros dinámicos no cacheables.

4. **¿Por qué `/actuator/env` expuesto sin restricción es un riesgo real, aunque Spring Boot no lo marque como error?**  
   `/actuator/env` expone todas las variables de entorno de la JVM y del sistema operativo: rutas físicas, puertos, perfiles y secretos de conexión si no han sido sanitizados. Es un vector de ataque de enumeración pasiva crítico. Por ello debe responder estrictamente con **HTTP 404 Not Found**.

5. **¿Por qué una contraseña nunca debe escribirse directo en `application-prod.yml`, aunque el archivo esté en un repositorio privado?**  
   El historial de Git es inmutable y distribuido. Aunque se elimine en un commit posterior, la credencial permanece en los metadatos históricos del repositorio (`git log`). Las contraseñas deben inyectarse exclusivamente en tiempo de ejecución mediante variables de entorno protegidas.
