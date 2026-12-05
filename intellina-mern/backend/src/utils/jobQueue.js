const logger = require('./logger');

// Tiny in-process FIFO queue. Keeps heavy work (PDF parsing, embeddings, LLM calls)
// off the request path and limits concurrency so memory stays bounded.
class JobQueue {
  constructor(concurrency = 1) {
    this.concurrency = concurrency;
    this.running = 0;
    this.queue = [];
    this.waiters = [];
  }
  add(name, fn) {
    this.queue.push({ name, fn });
    setImmediate(() => this._next());
  }
  _next() {
    while (this.running < this.concurrency && this.queue.length) {
      const job = this.queue.shift();
      this.running += 1;
      Promise.resolve()
        .then(job.fn)
        .catch((e) => logger.error(`Job "${job.name}" failed:`, e))
        .finally(() => {
          this.running -= 1;
          if (!this.running && !this.queue.length) this.waiters.splice(0).forEach((r) => r());
          else this._next();
        });
    }
  }
  idle() {
    if (!this.running && !this.queue.length) return Promise.resolve();
    return new Promise((r) => this.waiters.push(r));
  }
}
module.exports = new JobQueue(1);
module.exports.JobQueue = JobQueue;
