-- ============================================================
-- SITRA-ORO | BD2 2026-II | EQUIPO 05
-- DOCENTE: ING. EDER GUTIERREZ QUISPE
-- DEMOSTRACION 4 ASPECTOS - EJECUTAR EN DOCKER_SITRA (SYSTEM/1522)
-- ============================================================

SET SERVEROUTPUT ON SIZE UNLIMITED;

-- ============================================================
-- ASPECTO 1: MODELO RELACIONAL
-- ============================================================

-- [1.1] Las 27 tablas del proyecto con su tablespace y estado de particion
SELECT
    t.table_name,
    t.tablespace_name,
    t.num_rows,
    CASE WHEN p.table_name IS NOT NULL
         THEN 'SI - ' || p.partitioning_type
         ELSE 'No'
    END AS particionada
FROM all_tables t
LEFT JOIN all_part_tables p
    ON p.owner = t.owner
    AND p.table_name = t.table_name
WHERE t.owner = 'BOMERP_APP'
ORDER BY t.table_name;

-- [1.2] Claves foraneas - relaciones entre tablas
SELECT
    a.table_name        AS tabla_hija,
    a.constraint_name   AS fk_nombre,
    c.table_name        AS tabla_padre,
    c.constraint_name   AS pk_padre
FROM all_constraints a
JOIN all_constraints c
    ON c.owner = a.r_owner
    AND c.constraint_name = a.r_constraint_name
WHERE a.owner = 'BOMERP_APP'
AND   a.constraint_type = 'R'
ORDER BY a.table_name;

-- [1.3] Lote recibido HOY - dato real registrado en vivo (Lote #81)
SELECT
    r.ID_RECEPCION,
    c.NOMBRE                        AS centro_acopio,
    TO_CHAR(r.FECHA,'DD/MM/YYYY')   AS fecha,
    r.ROJO_PESO_SIN_FUNDIR_G        AS oro_rojo_g,
    r.VERDE_PESO_SIN_FUNDIR_G       AS oro_verde_g,
    r.TOTAL                         AS total_pen,
    r.MONEDA_PAGO
FROM BOMERP_APP.MAYORISTA_RECEPCIONES r
JOIN BOMERP_APP.CENTROS_ACOPIO c
    ON c.ID_CENTRO_ACOPIO = r.ID_CENTRO_ACOPIO
WHERE r.ID_RECEPCION = 81;

-- [1.4] Volumen de datos por tabla (tablas con registros)
SELECT table_name, num_rows AS filas
FROM all_tables
WHERE owner = 'BOMERP_APP'
AND   num_rows > 0
ORDER BY num_rows DESC;


-- ============================================================
-- ASPECTO 2: PROCEDIMIENTOS ALMACENADOS Y FUNCIONES
-- ============================================================

-- [2.1] Inventario de objetos PL/SQL compilados en BOMERP_APP
SELECT
    object_name,
    object_type,
    status,
    TO_CHAR(last_ddl_time,'DD/MM/YYYY HH24:MI') AS compilado
FROM all_objects
WHERE owner = 'BOMERP_APP'
AND   object_type IN ('FUNCTION','PROCEDURE','TRIGGER','PACKAGE')
ORDER BY object_type, object_name;

-- [2.2] Objetos PL/SQL compilados en esquema SITRA
SELECT
    object_name,
    object_type,
    status,
    TO_CHAR(last_ddl_time,'DD/MM/YYYY HH24:MI') AS compilado
FROM all_objects
WHERE owner = 'SITRA'
AND   object_type IN ('FUNCTION','PROCEDURE','TRIGGER','PACKAGE')
ORDER BY object_type, object_name;

-- [2.3] DEMO FUNCION FN_CALCULAR_VALOR_ORO
-- Calcula el valor monetario neto de un peso de oro dado su ley y precio
-- Parametros: 100g | merma 5% | ley 850 milesimas | precio S/290 por gramo
DECLARE
    v_resultado NUMBER;
BEGIN
    v_resultado := BOMERP_APP.FN_CALCULAR_VALOR_ORO(100, 5, 850, 290);
    DBMS_OUTPUT.PUT_LINE('FN_CALCULAR_VALOR_ORO => S/. ' || TO_CHAR(v_resultado,'999,999.99'));
END;
/

-- [2.4] DEMO FUNCION FN_TOTAL_LIQUIDADO_ACOPIADOR
-- Calcula el total liquidado acumulado por un acopiador en el sistema
DECLARE
    v_total  NUMBER;
    v_id_centro NUMBER;
BEGIN
    SELECT MIN(ID_CENTRO_ACOPIO) INTO v_id_centro FROM BOMERP_APP.CENTROS_ACOPIO;
    v_total := BOMERP_APP.FN_TOTAL_LIQUIDADO_ACOPIADOR(v_id_centro);
    DBMS_OUTPUT.PUT_LINE('FN_TOTAL_LIQUIDADO_ACOPIADOR (centro '||v_id_centro||') => S/. ' || TO_CHAR(NVL(v_total,0),'999,999.99'));
END;
/

-- [2.5] Codigo fuente de FN_CALCULAR_VALOR_ORO (para sustentacion)
SELECT text
FROM all_source
WHERE owner = 'BOMERP_APP'
AND   name  = 'FN_CALCULAR_VALOR_ORO'
AND   type  = 'FUNCTION'
ORDER BY line;

-- [2.6] Codigo fuente de SP_REGISTRAR_LIQUIDACION_G1 (para sustentacion)
SELECT text
FROM all_source
WHERE owner = 'BOMERP_APP'
AND   name  = 'SP_REGISTRAR_LIQUIDACION_G1'
AND   type  = 'PROCEDURE'
ORDER BY line;


-- ============================================================
-- ASPECTO 3: GESTION FISICA Y OPTIMIZACION
-- Tablespace dedicado TS_SITRA, usuario SITRA, particionamiento
-- ============================================================

-- [3.1] Datafiles propios del proyecto (NO usa tablespace USERS)
SELECT
    tablespace_name,
    file_name,
    ROUND(bytes / 1048576, 2)     AS tamanio_mb,
    ROUND(maxbytes / 1048576, 2)  AS maximo_mb,
    autoextensible
FROM dba_data_files
WHERE tablespace_name IN ('TS_SITRA','TS_SITRA_IDX','USERS')
ORDER BY tablespace_name, file_name;

-- [3.2] Usuario SITRA con tablespace dedicado (no USERS)
SELECT
    username,
    default_tablespace,
    temporary_tablespace,
    account_status,
    TO_CHAR(created,'DD/MM/YYYY') AS creado
FROM dba_users
WHERE username IN ('SITRA','BOMERP_APP')
ORDER BY username;

-- [3.3] Tablas asignadas al tablespace TS_SITRA
SELECT table_name, tablespace_name, num_rows
FROM all_tables
WHERE owner = 'SITRA'
AND   tablespace_name = 'TS_SITRA'
ORDER BY table_name;

-- [3.4] Tablas particionadas: tipos RANGE / LIST / HASH
SELECT
    table_name,
    partitioning_type       AS tipo_particion,
    partition_count         AS n_particiones,
    subpartitioning_type    AS sub_tipo
FROM all_part_tables
WHERE owner = 'BOMERP_APP'
ORDER BY partitioning_type, table_name;

-- [3.5] Distribucion fisica de particiones por tabla
SELECT
    table_name,
    partition_name,
    tablespace_name,
    high_value,
    num_rows
FROM all_tab_partitions
WHERE table_owner = 'BOMERP_APP'
ORDER BY table_name, partition_position;

-- [3.6] Indices en tablespace dedicado TS_SITRA_IDX
SELECT
    index_name,
    table_name,
    index_type,
    tablespace_name,
    status
FROM all_indexes
WHERE owner = 'BOMERP_APP'
AND   tablespace_name = 'TS_SITRA_IDX'
ORDER BY table_name, index_name;

-- [3.7] Uso de espacio por tablespace
SELECT
    df.tablespace_name,
    ROUND(SUM(df.bytes) / 1048576, 2)                             AS total_mb,
    ROUND(NVL(SUM(fs.bytes),0) / 1048576, 2)                      AS libre_mb,
    ROUND((SUM(df.bytes) - NVL(SUM(fs.bytes),0)) / 1048576, 2)   AS usado_mb,
    ROUND((1 - NVL(SUM(fs.bytes),0) / SUM(df.bytes)) * 100, 1)   AS pct_usado
FROM dba_data_files df
LEFT JOIN dba_free_space fs
    ON fs.tablespace_name = df.tablespace_name
WHERE df.tablespace_name IN ('TS_SITRA','TS_SITRA_IDX','USERS','SYSTEM','SYSAUX')
GROUP BY df.tablespace_name
ORDER BY pct_usado DESC;


-- ============================================================
-- ASPECTO 4: CONTINUIDAD DE NEGOCIO, BACKUPS Y EXPORT/IMPORT
-- ============================================================

-- [4.1] Directorio de Data Pump configurado para backups
SELECT directory_name, directory_path
FROM dba_directories
WHERE directory_name IN ('DIR_SITRA_BACKUP','DATA_PUMP_DIR')
ORDER BY directory_name;

-- [4.2] Privilegios de lectura/escritura sobre directorio backup
SELECT grantee, table_name AS directorio, privilege
FROM dba_tab_privs
WHERE table_name = 'DIR_SITRA_BACKUP'
ORDER BY grantee;

-- [4.3] Sesiones activas (monitoreo DBA en tiempo real)
SELECT
    s.sid,
    s.serial#,
    s.username,
    s.status,
    s.machine,
    ROUND(s.last_call_et / 60, 1)      AS min_activo,
    SUBSTR(q.sql_text, 1, 55)          AS sql_en_ejecucion
FROM v$session s
LEFT JOIN v$sql q ON s.sql_id = q.sql_id
WHERE s.type    != 'BACKGROUND'
AND   s.username IS NOT NULL
ORDER BY s.last_call_et DESC;

-- [4.4] Auditoria de operaciones criticas (ultimas 10 acciones)
SELECT
    a.ID,
    a.ENTIDAD          AS tabla_afectada,
    a.ACCION           AS operacion,
    a.ACTOR            AS usuario,
    TO_CHAR(a.FECHA,'DD/MM/YYYY HH24:MI:SS') AS fecha,
    SUBSTR(a.DETALLE, 1, 55)                 AS detalle
FROM BOMERP_APP.AUDITORIA a
ORDER BY a.FECHA DESC
FETCH FIRST 10 ROWS ONLY;

-- [4.5] DEMO PROCEDIMIENTO SP_PURGAR_AUDITORIA_RETENCION
-- Aplica la politica de retencion de 90 dias sobre la tabla AUDITORIA
DECLARE
    v_purgadas NUMBER;
BEGIN
    BOMERP_APP.SP_PURGAR_AUDITORIA_RETENCION(90, v_purgadas);
    DBMS_OUTPUT.PUT_LINE('Politica 90 dias aplicada. Registros purgados: ' || v_purgadas);
END;
/

/*
-- ============================================================
-- COMANDOS SHELL - EJECUTAR EN POWERSHELL (NO dentro de SQL Developer)
-- ============================================================

-- EXPORTACION FULL DEL ESQUEMA SITRA (backup nocturno 23:00)
expdp SITRA/123456@localhost:1522/FREEPDB1 ^
  DIRECTORY=DIR_SITRA_BACKUP ^
  DUMPFILE=SITRA_BACKUP_FULL_%U.dmp ^
  LOGFILE=SITRA_BACKUP_FULL.log ^
  SCHEMAS=SITRA ^
  COMPRESSION=ALL ^
  CONTENT=ALL

-- RESTAURACION EN SERVIDOR ALTERNO (contingencia / auditoria)
impdp SYSTEM/123456@localhost:1522/FREEPDB1 ^
  DIRECTORY=DIR_SITRA_BACKUP ^
  DUMPFILE=SITRA_BACKUP_FULL_%U.dmp ^
  LOGFILE=SITRA_RESTORE.log ^
  REMAP_SCHEMA=SITRA:SITRA_REPLICA ^
  REMAP_TABLESPACE=TS_SITRA:TS_SITRA_REPLICA ^
  TABLE_EXISTS_ACTION=REPLACE

-- VALIDACION POST-RESTAURACION EN SERVIDOR ALTERNO
SELECT 'MAYORISTA_RECEPCIONES' t, COUNT(*) n FROM SITRA_REPLICA.MAYORISTA_RECEPCIONES UNION ALL
SELECT 'LIQUIDACIONES_G1',        COUNT(*)   FROM SITRA_REPLICA.LIQUIDACIONES_G1       UNION ALL
SELECT 'COMPRAS_G2',              COUNT(*)   FROM SITRA_REPLICA.COMPRAS_G2              UNION ALL
SELECT 'AUDITORIA',               COUNT(*)   FROM SITRA_REPLICA.AUDITORIA               UNION ALL
SELECT 'LOTES_EXPORTACION',       COUNT(*)   FROM SITRA_REPLICA.LOTES_EXPORTACION;

-- POLITICA RESUMIDA:
-- Backup FULL diario:   ventana nocturna 23:00-01:00 hrs
-- Backup INCR cada 4h:  horario operativo 08:00-20:00 hrs
-- Retencion disco:      30 dias (backups diarios)
-- Retencion externo:    90 dias NAS/S3 | 1 anio cold storage
-- RTO objetivo:         < 2 horas
-- RPO objetivo:         < 4 horas
*/
