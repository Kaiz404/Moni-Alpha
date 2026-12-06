-- Runs the Langfuse sweep every day at 03:17 UTC. Rescheduling under the same name replaces the job.
select cron.schedule('langfuse-sweep', '17 3 * * *', 'select private.request_langfuse_sweep()');
