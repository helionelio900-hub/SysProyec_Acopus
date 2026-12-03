-- =============================================================================
-- DEMOSTRACION EN VIVO: 4 PUNTOS DE EVALUACION BD2 EN DOCKER (Oracle 23ai)
-- CONEXION: DOCKER_SITRA (Usuario: system, Puerto: 1522, Servicio: FREEPDB1)
-- =============================================================================

SET SERVEROUTPUT ON SIZE UNLIMITED;

PROMPT =============================================================================
PROMPT [PUNTO 1] MODELO RELACIONAL (27 TABLAS DE LP2 EN DOCKER)
PROMPT =============================================================================
SELECT table_name, tablespace_name 
FROM all_tables 
WHERE owner = 'BOMERP_APP' 
ORDER BY table_name;

PROMPT =============================================================================
PROMPT [PUNTO 2] PROCEDIMIENTOS Y FUNCIONES PL/SQL (COMPILADOS Y PROBADOS)
PROMPT =============================================================================
SELECT object_name, object_type, status 
FROM all_objects 
WHERE owner = 'BOMERP_APP' AND object_type IN ('FUNCTION', 'PROCEDURE');

DECLARE
    v_valor_calculado NUMBER;
    v_id_liq          NUMBER;
    v_total_pagar     NUMBER;
BEGIN
    v_valor_calculado := BOMERP_APP.FN_CALCULAR_VALOR_ORO(100, 5, 850, 290);
    DBMS_OUTPUT.PUT_LINE('>> [OK] FN_CALCULAR_VALOR_ORO: S/. ' || v_valor_calculado);

    BOMERP_APP.SP_REGISTRAR_LIQUIDACION_G1(
        p_nombre_acopiador => 'ACOPIADOR DOCKER DEMO',
        p_id_centro_acopio => 21,
        p_tipo_oro         => 'ROJO',
        p_peso_fundido     => 50,
        o_id_liquidacion   => v_id_liq,
        o_total_pagar      => v_total_pagar
    );
    DBMS_OUTPUT.PUT_LINE('>> [OK] SP_REGISTRAR_LIQUIDACION_G1: Liquidacion #' || v_id_liq || ' por S/. ' || v_total_pagar);
END;
/

PROMPT =============================================================================
PROMPT [PUNTO 3] OPTIMIZACION FISICA (TABLESPACES, DATAFILES Y 5 PARTICIONES)
PROMPT =============================================================================
SELECT tablespace_name, file_name, ROUND(bytes/1024/1024, 2) AS tamano_mb 
FROM dba_data_files 
WHERE tablespace_name IN ('TS_SITRA', 'TS_SITRA_IDX');

SELECT table_name, partitioning_type, subpartitioning_type 
FROM dba_part_tables 
WHERE owner = 'BOMERP_APP';

PROMPT =============================================================================
PROMPT [PUNTO 4] CONTINUIDAD DEL NEGOCIO (BACKUP DATA PUMP GENERADO)
PROMPT =============================================================================






SELECT r.ID_RECEPCION,
       c.NOMBRE,
       r.FECHA,
       r.ROJO_PESO_SIN_FUNDIR_G  AS "ORO ROJO (g)",
       r.VERDE_PESO_SIN_FUNDIR_G AS "ORO VERDE (g)",
       r.TOTAL,
       r.MONEDA_PAGO
FROM MAYORISTA_RECEPCIONES r
JOIN CENTROS_ACOPIO c ON c.ID_CENTRO_ACOPIO = r.ID_CENTRO_ACOPIO
WHERE r.ID_RECEPCION = 81;