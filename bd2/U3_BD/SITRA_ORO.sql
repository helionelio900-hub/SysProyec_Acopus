-- 1. Monitoreo DBA: Ver sesiones activas y consultas que consumen memoria
SELECT sid, serial#, username, status, ROUND(last_call_et/60, 2) AS MINUTOS_ACTIVO, sql_id 
FROM v$session 
WHERE type != 'BACKGROUND' AND username IS NOT NULL;

-- 2. Sentencia para matar la consulta colgada si el docente pregunta:
-- ALTER SYSTEM KILL SESSION '<SID>,<SERIAL#>' IMMEDIATE;