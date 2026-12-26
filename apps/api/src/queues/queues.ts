import { Logger } from '@nestjs/common';
import { Queue, Worker, type Processor } from 'bullmq';
import type { Env } from '../config/env.js';

/** The adding side of a queue. The jobs wait in Redis until a worker takes them. */
export function createQueue<T>(name: string, env: Env): Queue<T> {
  const queue = new Queue<T>(name, {
    connection: { url: env.REDIS_URL },
    // Finished jobs are deleted. The last failed ones stay, so a problem can be examined.
    defaultJobOptions: { removeOnComplete: true, removeOnFail: 1_000 },
  });
  const logger = new Logger(`Queue ${name}`);

  queue.on('error', (error) => logger.error(error.message));
  return queue;
}

/** The working side of a queue. It starts taking jobs immediately. */
export function createWorker<T>(name: string, env: Env, process: Processor<T>): Worker<T> {
  const worker = new Worker<T>(name, process, {
    // A worker waits for Redis as long as it takes, so BullMQ needs null here.
    connection: { url: env.REDIS_URL, maxRetriesPerRequest: null },
    concurrency: 10,
  });
  const logger = new Logger(`Worker ${name}`);

  worker.on('error', (error) => logger.error(error.message));
  worker.on('failed', (job, error) =>
    logger.warn(`Try ${job?.attemptsMade} of ${job?.opts.attempts} failed: ${error.message}`),
  );
  return worker;
}
