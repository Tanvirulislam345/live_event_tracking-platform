import type { Logger } from '@nestjs/common';

/**
 * Runs the work again and again with a pause in between, so two runs never overlap.
 * Returns a function that stops it and waits for a run that is still going.
 */
export function repeat(
  work: () => Promise<void>,
  pauseMs: number,
  logger: Logger,
): () => Promise<void> {
  let isStopped = false;
  let timer: NodeJS.Timeout;
  let currentRun = Promise.resolve();

  async function run() {
    try {
      await work();
    } catch (error) {
      // The next run tries again.
      logger.error(`Repeated work failed: ${String(error)}`);
    }
    if (!isStopped) scheduleNext();
  }

  function scheduleNext() {
    timer = setTimeout(() => {
      currentRun = run();
    }, pauseMs);
  }

  scheduleNext();

  return async () => {
    isStopped = true;
    clearTimeout(timer);
    await currentRun;
  };
}
