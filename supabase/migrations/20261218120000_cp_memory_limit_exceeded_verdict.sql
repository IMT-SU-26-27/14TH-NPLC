-- Add memory_limit_exceeded to cp_verdict so Judge0 OOM kills and allocation errors
-- are reported clearly instead of runtime_error_nzec.
alter type public.cp_verdict add value if not exists 'memory_limit_exceeded' after 'time_limit_exceeded';
