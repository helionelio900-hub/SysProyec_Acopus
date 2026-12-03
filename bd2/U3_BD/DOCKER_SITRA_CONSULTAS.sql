PROMPT =============================================================================
PROMPT 1. DIRECTORIO FISICO DE BACKUPS DATA PUMP EN DOCKER
PROMPT =============================================================================
SELECT directory_name, directory_path 
FROM dba_directories 
WHERE directory_name = 'DATA_PUMP_DIR';

PROMPT =============================================================================
PROMPT 2. MONITOREO DE SESIONES ACTIVAS EN TIEMPO REAL (V$SESSION)
PROMPT =============================================================================
SELECT 
    sid, 
    serial#, 
    username, 
    status, 
    program,
    logon_time
FROM v$session 
WHERE username IS NOT NULL AND type != 'BACKGROUND'
ORDER BY status, sid;

PROMPT =============================================================================
PROMPT 3. COMANDO DE CONTINGENCIA PARA MATAR SESION BLOQUEADA (SI FUERA NECESARIO)
PROMPT =============================================================================
-- Ejemplo para liberar una sesion colgada: ALTER SYSTEM KILL SESSION 'sid,serial#' IMMEDIATE;
SELECT 'ALTER SYSTEM KILL SESSION ''' || sid || ',' || serial# || ''' IMMEDIATE;' AS script_kill_contingencia
FROM v$session 
WHERE username = 'BOMERP_APP' AND status = 'INACTIVE';