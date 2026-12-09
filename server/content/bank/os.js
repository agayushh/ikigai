// More os questions. Same shape as the core files; see server/content/README.md.
export default [
  // ───────────────────────── MCQ ─────────────────────────
  {
    id: 'os-fork-return',
    topic: 'os', type: 'mcq', difficulty: 1,
    title: 'What fork() returns',
    prompt: 'A C program calls `pid_t p = fork();` and it succeeds. What does `p` hold?',
    choices: [
      'The child PID in the parent, and 0 in the child',
      'The parent PID in the child, and 0 in the parent',
      'The child PID in both processes after the copy',
      '0 in both processes, they tell apart by getpid()',
    ],
    answer: 0,
    explanation: '`fork()` duplicates the calling process (copy-on-write memory, same open files). Both continue from the same line; the return value is the only way to tell them apart: the parent gets the child\'s PID (so it can `wait()` for it), the child gets 0. On failure the parent gets -1.',
    better: 'Spawning a program is almost always `fork()` then `exec()` in the child (`posix_spawn` does both in one call). Reading tip: `if (fork() == 0) { ...child... }` is the standard idiom. In Node you never call fork yourself: `child_process.spawn` does it for you.',
  },
  {
    id: 'os-zombie-process',
    topic: 'os', type: 'mcq', difficulty: 1,
    title: 'Pile of defunct processes',
    prompt: '`ps aux` shows hundreds of entries in state `Z` (`<defunct>`) whose parent is your long-running service. What are they and what is the fix?',
    choices: [
      'Exited children whose parent never called wait(); fix the parent to reap',
      'Hung processes holding memory; send each one `kill -9` to free it',
      'Swapped-out processes waiting for RAM; add memory to the host',
      'Orphans adopted by init that never exit; reboot the host to clear them',
    ],
    answer: 0,
    explanation: 'When a process exits, the kernel keeps a tiny entry (PID + exit status) until the parent reads it with `wait()`/`waitpid()`. A zombie uses no memory or CPU, but it holds a PID slot; thousands of them can exhaust the PID table. You cannot kill a zombie, it is already dead.',
    better: 'Fix the parent: call `waitpid` (or handle `SIGCHLD`), or use a runtime that reaps for you. Killing the parent makes init (PID 1) adopt and reap them, which is why a missing init in a container leaks zombies. Triage: `ps -eo pid,ppid,stat,cmd | awk \'$3 ~ /Z/\'` shows who the guilty parent (PPID) is.',
  },
  {
    id: 'os-sigterm-sigkill',
    topic: 'os', type: 'mcq', difficulty: 1,
    title: 'Why TERM first, KILL later',
    prompt: 'Kubernetes and Docker send SIGTERM, wait a grace period (30s / 10s), then send SIGKILL. Why that order?',
    choices: [
      'SIGTERM can be caught for cleanup; SIGKILL cannot be caught or ignored',
      'SIGKILL is slow because it waits for threads; SIGTERM stops immediately',
      'SIGTERM works on any process; SIGKILL only on the ones started by root',
      'SIGKILL runs the shutdown handler twice; SIGTERM only runs it once',
    ],
    answer: 0,
    explanation: 'SIGTERM is a polite request: your handler can stop accepting connections, finish in-flight requests, flush buffers and exit 0. SIGKILL (and SIGSTOP) are enforced by the kernel and never reach your code, so nothing is flushed and no `finally` runs.',
    better: 'In Node: `process.on("SIGTERM", async () => { server.close(); await db.end(); process.exit(0); })`, and keep it shorter than the grace period. Never make `kill -9` your first move on a database or anything with a write-ahead log: you force it through crash recovery.',
  },
  {
    id: 'os-exit-137',
    topic: 'os', type: 'mcq', difficulty: 1,
    title: 'Pod restarts with exit code 137',
    prompt: 'A pod keeps restarting and `kubectl describe` shows `Exit Code: 137`. What does that number tell you?',
    choices: [
      '128 + 9: killed by SIGKILL, often the OOM killer hitting the memory limit',
      '128 + 15: a clean SIGTERM exit after the shutdown handler ran',
      'An app-defined code, usually meaning the health check failed',
      '128 + 11: a segmentation fault in native code, so look for a bad pointer',
    ],
    answer: 0,
    explanation: 'Shells and runtimes report death-by-signal as `128 + signal number`. 137 = 128 + 9 (SIGKILL), 143 = 128 + 15 (SIGTERM), 139 = 128 + 11 (SIGSEGV), 130 = 128 + 2 (SIGINT). In containers SIGKILL usually comes from the cgroup OOM killer, or from the runtime after the SIGTERM grace period ran out.',
    better: 'Next step: `kubectl describe pod` and look for `Reason: OOMKilled`. If it is OOM, compare RSS to the limit (`kubectl top pod`), and set Node\'s heap below the container limit (`--max-old-space-size`) since V8 heap is not the only memory. If there is no OOMKilled, suspect a slow shutdown that outlived the grace period.',
  },
  {
    id: 'os-cpu-vs-io-bound',
    topic: 'os', type: 'mcq', difficulty: 1,
    title: 'Scaling a service that mostly waits',
    prompt: 'Profiling shows an API using 5% CPU; 95% of each request is waiting on Postgres and a third-party HTTP call. What is most likely to raise throughput?',
    choices: [
      'More in-flight concurrency: async I/O, bigger pools, batching calls',
      'Bigger instances with more cores and a higher clock speed',
      'Moving every request handler into its own worker thread',
      'Rewriting the hot loops in a faster language like Rust',
    ],
    answer: 0,
    explanation: 'An I/O-bound service is limited by how many requests it can have waiting at once, not by CPU. Anything that increases overlap (non-blocking I/O, connection pool sized for the DB, parallel independent calls with `Promise.all`, fewer round trips) helps. CPU upgrades speed up the 5% only.',
    better: 'Diagnose first: if CPU is near 100% on one core while others idle, you are CPU-bound (single-threaded Node): add processes or worker threads. If CPU is low and latency high, you are waiting: look at pool sizes, N+1 queries and downstream timeouts. `top` + `vmstat 1` tells you which in ten seconds.',
  },
  {
    id: 'os-rss-vs-vsz',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'VSZ 12 GB, RSS 300 MB',
    prompt: '`ps -o vsz,rss -p <pid>` shows VSZ of 12 GB and RSS of 300 MB for a Node process on a 4 GB box. Is it a memory problem?',
    choices: [
      'Not by itself: VSZ is reserved address space, RSS is pages really in RAM',
      'Yes: VSZ is what the OOM killer compares against the container limit',
      'Yes: RSS is only the JS heap, so the true usage is the 12 GB',
      'No: VSZ is the swap usage, and swapped pages cost nothing',
    ],
    answer: 0,
    explanation: 'Virtual memory is lazily backed. A process can reserve (mmap) huge ranges, map shared libraries and files, and only pays physical RAM for pages it actually touches. **RSS** (resident set size) is what counts towards RAM pressure and cgroup memory limits (together with page cache charged to the cgroup). VSZ is mostly noise.',
    better: 'Watch RSS over time: a steady climb means a leak (native or heap); a flat RSS with huge VSZ is normal for runtimes like the JVM, Go and V8. For shared pages use PSS (`smem`, `/proc/<pid>/smaps_rollup`) since RSS double-counts shared libraries across processes.',
  },
  {
    id: 'os-page-cache-free',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'free shows 200 MB free',
    prompt: '`free -m` on a 16 GB server shows `free` = 200 MB but `available` = 9000 MB, and the app is healthy. Should you worry?',
    choices: [
      'No: most memory is reclaimable page cache; available estimates what apps can get',
      'Yes: only 200 MB is usable, so the next allocation triggers the OOM killer',
      'Yes: a leak is filling RAM, which shows up as the used-versus-free gap',
      'No: the missing memory is already in swap and will come back on demand',
    ],
    answer: 0,
    explanation: 'Linux uses otherwise idle RAM as **page cache** for file data (that is why re-reading a file is fast). It is dropped instantly when an app needs memory. So "free" is nearly always small on a healthy box; **available** (free + reclaimable cache) is the number that predicts trouble.',
    better: 'Alert on `MemAvailable` (in `/proc/meminfo`), not on free memory, and on swap-in/out rates (`vmstat` `si`/`so`). Never "free the cache" with `drop_caches` in production to look better: you just make the next reads hit the disk.',
  },
  {
    id: 'os-thrashing',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'Slow, idle CPU, busy disk',
    prompt: 'Latency has exploded on a host. `top` shows CPU mostly idle with high `wa`, and `vmstat 1` shows large, constant `si` and `so`. What is happening?',
    choices: [
      'Thrashing: the working set exceeds RAM, so pages bounce to and from swap',
      'CPU saturation: threads queue for a core, so raise the thread pool size',
      'The disk is full: delete old logs so new writes can succeed again',
      'File descriptor exhaustion: raise `ulimit -n` so sockets can be opened',
    ],
    answer: 0,
    explanation: '`si`/`so` are pages swapped in/out per second. When the actively used memory (working set) does not fit, the kernel evicts pages that are needed again almost immediately, so processes spend their time waiting for the disk (iowait) instead of running. Adding threads makes it worse.',
    better: 'Fix by shrinking the working set (smaller caches, lower concurrency, fix the leak) or adding RAM; for containers set a memory limit so the OOM killer picks a victim instead of the whole host crawling. Reading `vmstat`: `r` runnable, `b` blocked, `si/so` swap, `wa` IO wait. Sustained non-zero `si/so` is the red flag.',
  },
  {
    id: 'os-epoll-why',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'Why epoll beats a thread per socket',
    prompt: 'nginx or Node can hold 50,000 mostly idle connections in one thread, while thread-per-connection servers struggle at a few thousand. Why?',
    choices: [
      'epoll waits on many sockets at once and reports only the ready ones',
      'The kernel gives each socket its own CPU core when it is registered',
      'epoll copies the request bytes to user space ahead of the TCP stack',
      'Idle sockets are closed by the kernel and reopened when data arrives',
    ],
    answer: 0,
    explanation: 'With blocking I/O you need one thread per connection, each costing a stack (often MBs of virtual memory), scheduler load and context switches, even while idle. `epoll_wait` (kqueue on BSD/macOS, IOCP on Windows) lets one thread sleep until any of thousands of non-blocking sockets is ready, so idle connections cost almost nothing.',
    better: 'This is what the Node event loop sits on (via libuv). `io_uring` goes further: you submit batches of operations through shared ring buffers and collect completions, cutting syscalls; it also works for file I/O, which epoll cannot do. The catch with any event loop: one slow synchronous callback stalls every connection.',
  },
  {
    id: 'os-hard-vs-soft-link',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'Deleting the original file',
    prompt: 'You run `ln a.txt hard` and `ln -s a.txt soft`, then `rm a.txt`. What happens when you read each link?',
    choices: [
      '`hard` still reads fine; `soft` is dangling and fails with ENOENT',
      '`soft` still reads fine; `hard` fails because the inode was freed',
      'Both still read fine, as each one keeps its own copy of the data',
      'Both fail, because deleting a name removes the inode for all links',
    ],
    answer: 0,
    explanation: 'A file is an **inode** (data + metadata); a directory entry (name) points to it, and `rm` just removes one name and decrements the link count. A hard link is another name for the same inode, so data lives until the count hits 0 (and no process has it open). A symlink stores a *path string*, which now points to nothing.',
    better: 'Use symlinks for deploy switches (`current -> releases/2024-05-01`, swapped atomically with `ln -sfn` + `mv -T`); hard links cannot cross filesystems or point at directories. Also why you can delete a log file that a process still has open and disk space is not freed: the inode lives until the last descriptor closes (`lsof +L1` finds them).',
  },
  {
    id: 'os-journaling',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'What journaling really gives you',
    prompt: 'A server loses power mid-write on an ext4 volume (default mount options). What does the journal guarantee afterwards?',
    choices: [
      'Filesystem structure is consistent after replay; unsynced file data may be lost',
      'Every write() that returned is on disk, so applications never need fsync',
      'Files are restored to the state of the last nightly backup snapshot',
      'Partial writes are rolled back so each file is complete or untouched',
    ],
    answer: 0,
    explanation: 'The journal logs metadata changes (and in data=ordered mode orders data before metadata) so that fsck is not needed and the directory tree and allocation maps are not corrupted. It does **not** make your application\'s writes durable or atomic: data still in the page cache is gone, and a file can contain only part of your write.',
    better: 'Durability is your job: write to a temp file, `fsync` it, `rename` over the target, then `fsync` the directory. Databases do this with a write-ahead log and fsync per commit (`synchronous_commit`). Mental model: journaling protects the filesystem, fsync protects your data.',
  },
  {
    id: 'os-load-average',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'Load average 12 on 4 cores, CPU idle',
    prompt: '`uptime` reports load average 12.0 on a 4-core machine, yet `top` shows CPU at 10% busy. Is that plausible?',
    choices: [
      'Yes: Linux also counts tasks stuck in uninterruptible I/O wait (D state)',
      'No: load average is CPU utilisation times cores, so it must be near 0.4',
      'Yes: it includes the memory taken by page cache, which inflates the number',
      'No: that combination means `top` is wrong and should be restarted',
    ],
    answer: 0,
    explanation: 'Load average is the exponentially averaged count of tasks that are runnable **or** in uninterruptible sleep (usually waiting on disk or NFS). A stalled disk or network filesystem can pile up dozens of `D` tasks while the CPUs sit idle.',
    better: 'Compare with core count, then split the cause: `vmstat 1` (`r` = runnable, `b` = blocked), `iostat -x 1` for disk wait, `ps -eo pid,stat,wchan:32,cmd | awk \'$2 ~ /D/\'` to see what the D-state tasks wait on. High load + high CPU = need compute; high load + low CPU = need to look at I/O.',
  },
  {
    id: 'os-sigpipe',
    topic: 'os', type: 'mcq', difficulty: 2,
    title: 'Producer dies with exit code 141',
    prompt: 'In a shell script, `./generate | head -n 1` makes `generate` end with exit code 141 once `head` has printed a line. Why?',
    choices: [
      'Writing to a pipe with no reader raises SIGPIPE (128 + 13), which kills it',
      '`head` sends SIGTERM (128 + 13) to the writer after reading its first line',
      'The pipe buffer filled up, so the kernel killed the writer for flooding',
      'The writer ran out of descriptors (EMFILE) once the pipe was half closed',
    ],
    answer: 0,
    explanation: 'When all read ends of a pipe/socket are closed, a `write()` to it makes the kernel send **SIGPIPE** to the writer; the default action terminates it. That is the correct, desired way for `yes | head` to stop: a closed consumer stops the producer. Exit 141 = 128 + 13.',
    better: 'In a server this matters for sockets: a client that disconnects mid-response would kill your process, so runtimes ignore SIGPIPE and surface `EPIPE` as an error (Node emits an error on the socket; always attach an `error` handler). `set -o pipefail` in bash scripts makes 141 propagate, so decide whether you want that.',
  },
  {
    id: 'os-page-fault-kinds',
    topic: 'os', type: 'mcq', difficulty: 3,
    title: 'Minor vs major page faults',
    prompt: 'A process shows lots of page faults in `ps -o min_flt,maj_flt`. Which kind is the expensive one, and why?',
    choices: [
      'Major: the page must be read from disk or swap before the access can finish',
      'Minor: the kernel has to flush the entire page to disk before mapping it',
      'Both cost the same, since each one is a single trap plus a counter update',
      'Major: the faulting process is killed by SIGSEGV and must be restarted',
    ],
    answer: 0,
    explanation: 'A **minor** fault is resolved without I/O: the page is already in RAM (page cache, shared, or a fresh zeroed page needing a mapping), costing microseconds. A **major** fault needs a disk read (file-backed page not cached, or swapped out): milliseconds, and the thread blocks. Faults on valid addresses are normal; SIGSEGV is for invalid ones.',
    better: 'Startup of a big mmap-ed file or binary shows a burst of major faults, then they stop once cached. A steady stream of major faults on a running service means memory pressure or cold data; check with `perf stat -e major-faults` or `/usr/bin/time -v`. Pre-fault hot data (`MAP_POPULATE`, `madvise(WILLNEED)`) if latency matters.',
  },
  {
    id: 'os-mmap-when',
    topic: 'os', type: 'mcq', difficulty: 3,
    title: 'When mmap is the right tool',
    prompt: 'You need to look up records at random offsets inside a 20 GB read-mostly index file on a 16 GB machine. Why is `mmap` attractive over `read()`?',
    choices: [
      'Pages load lazily on access and are shared with the page cache, with no copy',
      'It makes writes from many processes atomic without any locking at all',
      'It loads the whole file into RAM at once, so later lookups never fault',
      'It bypasses the kernel, so each access skips the cost of a system call',
    ],
    answer: 0,
    explanation: 'With `mmap` the file\'s pages appear in your address space; touching an address faults in just that page from the page cache, so only the hot parts occupy RAM, the kernel evicts cold ones, and you skip a buffer copy into user space. Code reads it like an array. It does not load everything, and it does not provide atomicity.',
    better: 'Trade-offs: page faults on I/O are invisible blocking points (a major fault stalls your thread, bad in an event loop), errors arrive as SIGBUS if the file shrinks, and sequential scans are often as fast with `read()` + readahead. LMDB and many search indexes use mmap well; Node has no built-in mmap, so a native addon or reading ranges with `fs.read` is the usual route.',
  },
  {
    id: 'os-priority-inversion',
    topic: 'os', type: 'mcq', difficulty: 3,
    title: 'High priority task never runs',
    prompt: 'A low-priority task L holds a mutex that high-priority task H needs. A medium-priority task M is CPU-bound and keeps preempting L. H effectively waits on M. What is this, and the standard fix?',
    choices: [
      'Priority inversion; fix with priority inheritance on the mutex',
      'Deadlock; fix by acquiring all mutexes in one global order',
      'Livelock; fix by adding random backoff before each retry',
      'Convoy effect; fix by raising M to the same priority as H',
    ],
    answer: 0,
    explanation: 'H is blocked by L (fine, briefly), but L cannot run because M outranks it, so the *effective* priority of H drops below M. This famously reset the Mars Pathfinder lander. **Priority inheritance** temporarily boosts L to H\'s priority while it holds the lock, so L finishes and releases quickly.',
    better: 'In Linux real-time code use `PTHREAD_PRIO_INHERIT` mutexes (futex PI). In everyday backend work the same shape appears as a low-priority batch job holding a DB row lock needed by a user request: keep lock-holding sections short, and do not hold locks across I/O or network calls.',
  },
  {
    id: 'os-cpu-throttling',
    topic: 'os', type: 'mcq', difficulty: 3,
    title: 'Latency spikes under a 500m CPU limit',
    prompt: 'A container has a CPU limit of `500m` and averages 30% of one core, yet p99 latency spikes. `cpu.stat` shows `nr_throttled` climbing. What is the cause?',
    choices: [
      'CFS quota: bursts use up 50ms of CPU time per 100ms period, then it pauses',
      'The limit is advisory, so noisy neighbours steal CPU time during peaks',
      'The memory limit was hit, so the kernel swapped the container\'s pages',
      'Context switches only happen once a container is below one full core',
    ],
    answer: 0,
    explanation: 'A CPU limit becomes `cpu.max` (quota/period, e.g. 50ms per 100ms). A multi-threaded process can burn the whole quota in a few ms across several cores, and then **all** its threads are frozen until the next period. Average usage looks low, but requests arriving in the stall wait up to ~50ms.',
    better: 'Options: raise or drop the limit and keep only a **request** (requests give proportional shares, no hard cap), lower thread/GC parallelism to match the limit (e.g. `GOMAXPROCS`, `UV_THREADPOOL_SIZE`), and alert on `container_cpu_cfs_throttled_periods_total`. Look at throttling, not average CPU.',
  },
  {
    id: 'os-setuid-bit',
    topic: 'os', type: 'mcq', difficulty: 3,
    title: 'The s in -rwsr-xr-x',
    prompt: '`ls -l /usr/bin/passwd` prints `-rwsr-xr-x 1 root root`. What does the `s` mean?',
    choices: [
      'The program runs with its owner\'s (root) privileges, whoever starts it',
      'Only root may execute the program, as the group has no execute right',
      'The kernel keeps its pages cached in RAM after the process has exited',
      'Only the file\'s owner can rename or delete it inside a shared directory',
    ],
    answer: 0,
    explanation: 'The **setuid** bit makes the process\'s effective UID the file owner\'s, so `passwd` can edit `/etc/shadow` for ordinary users. It is powerful and dangerous: a bug in a setuid binary is a privilege escalation. (The last distractor describes the sticky bit `t`, as in `/tmp`.)',
    better: 'Audit with `find / -perm -4000 -type f 2>/dev/null`. In containers, drop it: run as a non-root `USER`, use `--cap-drop=ALL`, and mount with `nosuid` / `no-new-privileges`. Modern designs prefer narrow capabilities (e.g. `CAP_NET_BIND_SERVICE`) over full setuid root.',
  },

  // ───────────────────────── DIFF ─────────────────────────
  {
    id: 'os-diff-readfilesync',
    topic: 'os', type: 'diff', difficulty: 1,
    title: 'PR: "load the template per request"',
    prompt: 'After this PR, p99 latency on every endpoint of the Node service rises during traffic bursts, not just this one. Why?',
    diff: `--- a/src/routes/invoice.js
+++ b/src/routes/invoice.js
@@ -1,8 +1,9 @@
 import fs from 'node:fs';
 
-const template = await fs.promises.readFile('invoice.html', 'utf8');
-
 app.get('/invoice/:id', async (req, res) => {
+  const template = fs.readFileSync('invoice.html', 'utf8');
   const inv = await db.invoice.find(req.params.id);
   res.send(render(template, inv));
 });`,
    choices: [
      'The sync read blocks the single event-loop thread while the disk is read',
      'Reading a file on each request leaks a file descriptor every time',
      'The kernel flushes the page cache whenever a file is read again',
      '`readFileSync` forks a child process, and each fork copies memory',
    ],
    answer: 0,
    explanation: '`readFileSync` is a blocking syscall made on the one thread that runs all JS. While the read waits (a cold page cache means a disk read), no other request is served. Under bursts the stalls queue up, hitting unrelated endpoints too. It also repeats work that was done once at startup before.',
    better: 'The original was right: read static assets **once at startup** (top-level await is fine) or cache them. If it must be dynamic, use `fs.promises.readFile`, which runs on the libuv thread pool. Scan-reading signal: any `*Sync` call inside a request handler is a red flag.',
  },
  {
    id: 'os-diff-dockerfile-cmd',
    topic: 'os', type: 'diff', difficulty: 2,
    title: 'PR: "simplify the Dockerfile start command"',
    prompt: 'After this PR, `docker stop` and rolling deploys take exactly 10 seconds per container, and the app logs no shutdown message. Why?',
    diff: `--- a/Dockerfile
+++ b/Dockerfile
@@ -8,4 +8,4 @@ COPY . .
 RUN npm ci --omit=dev
 USER node
 EXPOSE 3000
-CMD ["node", "server.js"]
+CMD node server.js`,
    choices: [
      'Shell form runs node under `sh -c`; SIGTERM misses it, so SIGKILL ends it',
      'Shell form ignores `ENV` values declared earlier in the Dockerfile',
      'Shell form runs node as root and drops the earlier `USER node` line',
      'Shell form invalidates the layer cache for every later build step',
    ],
    answer: 0,
    explanation: 'Exec form (`["node", ...]`) makes node PID 1, so it receives SIGTERM directly. Shell form becomes `/bin/sh -c "node server.js"`: the shell is PID 1 and (depending on the shell) does not forward signals, so node never runs its handler. Docker waits the 10s grace period, then SIGKILLs: exit code 137, dropped in-flight requests.',
    better: 'Use exec form, and put an init in front when the app spawns children: `docker run --init` or `ENTRYPOINT ["tini", "--"]`. Beware `CMD ["npm", "start"]` too: npm is PID 1 and may not forward SIGTERM; run `node` directly. Scan-reading signal: a CMD/ENTRYPOINT line without brackets.',
  },
  {
    id: 'os-diff-atomic-rename',
    topic: 'os', type: 'diff', difficulty: 2,
    title: 'PR: "avoid corrupt config on crash"',
    prompt: 'The PR author says writing to a temp file and renaming makes config saves safe. What does the `rename` actually buy?',
    diff: `--- a/src/config-store.js
+++ b/src/config-store.js
@@ -5,5 +5,6 @@ const CONFIG = '/var/lib/app/config.json';
 
 export function saveConfig(cfg) {
-  fs.writeFileSync(CONFIG, JSON.stringify(cfg));
+  fs.writeFileSync(CONFIG + '.tmp', JSON.stringify(cfg));
+  fs.renameSync(CONFIG + '.tmp', CONFIG);
 }`,
    choices: [
      'Atomic swap on one filesystem: readers see the old or new file, never half',
      'Faster saves, since renaming a file avoids copying its bytes to disk',
      'The data is durable after power loss without needing any fsync call',
      'Two concurrent writers can save at once and their changes get merged',
    ],
    answer: 0,
    explanation: '`rename(2)` within one filesystem atomically replaces the directory entry: a reader (or a crash) sees either the complete old file or the complete new one, never a truncated mix like `writeFileSync` (which truncates first) can leave. It does not make the data durable, and two writers sharing one `.tmp` name still clobber each other.',
    better: 'The full safe-write recipe: write temp file in the **same directory** (rename across filesystems fails with EXDEV) with a unique name, `fsync` the temp file, `rename`, then `fsync` the directory. Libraries like `write-file-atomic` do this. Scan-reading signal: truncate-then-write of a file others read.',
  },
  {
    id: 'os-diff-go-no-wait',
    topic: 'os', type: 'diff', difficulty: 2,
    title: 'PR: "generate thumbnails in the background"',
    prompt: 'This Go service runs for weeks. A month after the PR, `ps` shows thousands of `<defunct>` children, and eventually `fork: retry: Resource temporarily unavailable`. What does the PR break?',
    diff: `--- a/thumbs.go
+++ b/thumbs.go
@@ -1,5 +1,11 @@
 package main
 
 import "os/exec"
 
+func makeThumb(path string) {
+	cmd := exec.Command("convert", path, "-resize", "200x", path+".thumb.jpg")
+	cmd.Start()
+}`,
    choices: [
      'Children are never reaped: no Wait(), so each finished one stays a zombie',
      'The child inherits the parent\'s heap, so memory grows with every call',
      'Start() blocks until the child exits, which serialises all the requests',
      '`convert` keeps running after exit because Go detaches it from the parent',
    ],
    answer: 0,
    explanation: '`Start()` forks and returns immediately. Until someone calls `cmd.Wait()` (which does `wait4`), each exited child remains a zombie holding a PID and its pipes; eventually the PID limit (`pids.max`, `kernel.pid_max`) is hit and `fork` fails. The error from `Start()` is also ignored.',
    better: 'Fix: `go func() { if err := cmd.Run(); err != nil { log.Println(err) } }()` (Run = Start + Wait), and bound concurrency with a semaphore/worker pool so a burst cannot spawn 10,000 `convert` processes. Node\'s `child_process` reaps for you via libuv; C, Go and Python subprocess users must wait. Scan-reading signal: `Start()`/`Popen`/`fork` without a matching wait.',
  },
  {
    id: 'os-diff-missing-fsync',
    topic: 'os', type: 'diff', difficulty: 3,
    title: 'PR: "speed up the write-ahead log"',
    prompt: 'The PR cut commit latency from 4ms to 0.1ms. The service acknowledges a write to the client after `append()` returns. What is the risk?',
    diff: `--- a/src/wal.js
+++ b/src/wal.js
@@ -12,7 +12,6 @@ export function append(record) {
   const line = JSON.stringify(record) + '\\n';
   fs.writeSync(fd, line);
-  fs.fsyncSync(fd);
   return lsn++;
 }`,
    choices: [
      'Acknowledged writes can vanish on power loss, as they sit only in page cache',
      'Acknowledged writes vanish if the Node process alone crashes or is killed',
      'The file grows without bound because the kernel can no longer truncate it',
      'Other readers may see a half-written line because writeSync is not atomic',
    ],
    answer: 0,
    explanation: '`write()` only copies data into the kernel page cache; the disk write happens later. A process crash is safe (the kernel still holds the data), but a kernel panic or power loss before writeback loses acknowledged commits. `fsync` is the call that blocks until the device confirms, and that cost (4ms) is the price of durability. Speed here was bought by silently dropping the guarantee.',
    better: 'Keep `fsync` but amortise it: **group commit** (batch many pending appends into one fsync), or `fdatasync` (skips non-essential metadata). Postgres does this with `synchronous_commit`; turning it off is an explicit, documented trade-off. Scan-reading signal: deleted `fsync`/`flush` lines in storage code, and "faster" claims with no durability discussion.',
  },
  {
    id: 'os-diff-lock-order',
    topic: 'os', type: 'diff', difficulty: 3,
    title: 'PR: "tidy up the lock acquisition"',
    prompt: 'Tests pass and staging is fine, but production freezes now and then under load. `closeAccount` (unchanged) locks the ledger first, then the account. What did this PR introduce?',
    diff: `--- a/src/payments.js
+++ b/src/payments.js
@@ -20,9 +20,9 @@ export async function refund(accountId, amount) {
-  const ledgerLock = await ledger.lock();
-  const acctLock = await accounts.lock(accountId);
+  const acctLock = await accounts.lock(accountId);
+  const ledgerLock = await ledger.lock();
   try {
     await accounts.credit(accountId, amount);
     await ledger.record(accountId, -amount);`,
    choices: [
      'Opposite lock orders in two paths: a circular wait, so a rare deadlock',
      'Lock starvation: refunds now always wait behind every account closure',
      'A race condition, since the credit is no longer inside both locks',
      'Priority inversion: the ledger lock is now taken by the slower path',
    ],
    answer: 0,
    explanation: '`refund` now takes account then ledger, while `closeAccount` takes ledger then account. If each grabs its first lock at the same moment, each waits forever for the one the other holds: **circular wait**. It needs a precise interleaving, so it passes tests and shows up only under load, as freezes.',
    better: 'Pick one global order (e.g. ledger before account) and document it next to the lock definitions; or add lock timeouts and retries. Better still, avoid holding two locks: one DB transaction with `SELECT ... FOR UPDATE` in a fixed order. Scan-reading signal: a diff that merely **reorders** lock/await lines deserves a full stop.',
  },

  // ───────────────────────── OUTPUT ─────────────────────────
  {
    id: 'os-out-fork-loop',
    topic: 'os', type: 'output', difficulty: 1,
    title: 'Forks in a loop',
    prompt: 'Assume every `fork()` succeeds. How many times is `hi` printed in total? (stdout is a terminal, so it is line-buffered.) Answer with a number.',
    lang: 'c',
    code: `#include <stdio.h>
#include <unistd.h>

int main(void) {
    for (int i = 0; i < 3; i++) {
        fork();
    }
    printf("hi\\n");
    return 0;
}`,
    answer: '8',
    accept: ['8', 'eight'],
    explanation: 'Every `fork()` doubles the number of processes, and all of them (parent and children) continue the loop. After 3 iterations there are 2^3 = 8 processes, and each one reaches the `printf` once. With N forks in a row (or loop), you get 2^N processes.',
    better: 'The tree: iteration 1 makes 2 processes, iteration 2 makes 4, iteration 3 makes 8. A fork-in-a-loop without `if (pid == 0) break;` or `_exit` is a classic fork bomb. If stdout were a pipe or file it is fully buffered, but here the `printf` happens after the forks, so the count is the same.',
  },
  {
    id: 'os-out-chmod-754',
    topic: 'os', type: 'output', difficulty: 1,
    title: 'chmod 754 in letters',
    prompt: 'After `touch run.sh && chmod 754 run.sh`, what are the nine permission characters that `ls -l run.sh` shows (without the leading file-type character)?',
    lang: 'bash',
    code: `touch run.sh
chmod 754 run.sh
ls -l run.sh    # -?????????  1 me me ...`,
    answer: 'rwxr-xr--',
    accept: ['rwxr-xr--', '-rwxr-xr--'],
    explanation: 'Each octal digit is read/write/execute = 4/2/1 for owner, group, others. 7 = 4+2+1 = `rwx`; 5 = 4+1 = `r-x`; 4 = `r--`. So owner can do everything, group can read and execute, others can only read.',
    better: 'Memorise the common ones: 644 (`rw-r--r--`, normal file), 755 (`rwxr-xr-x`, program or directory), 600 (`rw-------`, secrets, SSH keys), 700 (private dir). For directories, `x` means "may enter/traverse", not "execute". Avoid `chmod 777` as a fix: find the real owner mismatch instead.',
  },
  {
    id: 'os-out-umask',
    topic: 'os', type: 'output', difficulty: 2,
    title: 'umask 027',
    prompt: 'A new regular file is created by `touch` (which requests mode 666) under this umask. What nine permission characters does it get?',
    lang: 'bash',
    code: `umask 027
touch notes.txt
ls -l notes.txt    # -?????????  1 me me ...`,
    answer: 'rw-r-----',
    accept: ['rw-r-----', '-rw-r-----', '640'],
    explanation: 'The umask **removes** bits from the requested mode: `666 & ~027`. 027 clears write for group (2) and everything for others (7): owner 6 = `rw-`, group 6 minus 2 = 4 = `r--`, others 6 minus 6 = 0 = `---`. Result `rw-r-----` (640). New directories request 777, so they would get 750.',
    better: 'Files never get execute bits from umask because programs request 666, not 777. Set umask 077 for secrets-handling processes and 022 for typical servers. In Docker the umask comes from the process, not the image; use explicit `chmod` or `COPY --chmod=` instead of trusting defaults.',
  },
  {
    id: 'os-out-exit-300',
    topic: 'os', type: 'output', difficulty: 2,
    title: 'exit 300',
    prompt: 'What number does the last line print? (Linux, bash.)',
    lang: 'bash',
    code: `bash -c 'exit 300'
echo $?`,
    answer: '44',
    explanation: 'The exit status is passed through `wait()` as only **8 bits**, so it is `300 mod 256 = 44`. This is also why `128 + signal` works as a convention (values 129 to 255), and why custom exit codes should stay in 1 to 125 (126/127 mean "cannot execute" / "not found").',
    better: 'Treat exit codes as small integers: 0 success, 1 generic failure, 2 usage error, 126/127 shell lookup problems, 128+N killed by signal N. In Node, `process.exit(300)` gives 44 too; do not encode counts or HTTP statuses in exit codes.',
  },

  // ───────────────────────── CODE ─────────────────────────
  {
    id: 'os-code-octal-symbolic',
    topic: 'os', type: 'code', difficulty: 1, lang: 'js',
    title: 'chmod octal to rwx and back',
    prompt: 'Implement `octalToSymbolic(mode: string)` (e.g. `"754"` gives `"rwxr-xr--"`) and `symbolicToOctal(sym: string)` (e.g. `"rw-r-----"` gives `"640"`). Ignore setuid/setgid/sticky; input is always 3 octal digits or 9 valid characters.',
    starter: `function octalToSymbolic(mode) {
  // your code
}

function symbolicToOctal(sym) {
  // your code
}`,
    tests: [
      { label: '754 to symbolic', expr: `octalToSymbolic('754')`, expected: 'rwxr-xr--' },
      { label: '000 and 777', expr: `[octalToSymbolic('000'), octalToSymbolic('777')]`, expected: ['---------', 'rwxrwxrwx'] },
      { label: 'rw-r----- to 640', expr: `symbolicToOctal('rw-r-----')`, expected: '640' },
      { label: 'rwxr-xr-x to 755', expr: `symbolicToOctal('rwxr-xr-x')`, expected: '755' },
      { label: 'round trip', expr: `['600', '644', '711'].map((m) => symbolicToOctal(octalToSymbolic(m)))`, expected: ['600', '644', '711'] },
    ],
    solution: `function octalToSymbolic(mode) {
  return [...mode]
    .map((d) => {
      const n = Number(d);
      return (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-');
    })
    .join('');
}

function symbolicToOctal(sym) {
  let out = '';
  for (let i = 0; i < 9; i += 3) {
    const t = sym.slice(i, i + 3);
    out += (t[0] === 'r' ? 4 : 0) + (t[1] === 'w' ? 2 : 0) + (t[2] === 'x' ? 1 : 0);
  }
  return out;
}`,
    explanation: 'Each octal digit packs three flags: read = 4, write = 2, execute = 1. Convert with bit tests (`n & 4`), and back by summing the flags of each triplet (owner, group, other).',
    better: 'Keep permissions as numbers and use bitmasks (`mode & 0o200` = owner can write); `fs.statSync(p).mode & 0o777` gives the permission bits, and `.toString(8)` prints them. Reading tip: a leading `0o` in JS (or `0` in C) means octal, so `0644` vs `644` is a real bug source.',
  },
  {
    id: 'os-code-exit-decode',
    topic: 'os', type: 'code', difficulty: 1, lang: 'js',
    title: 'Decode a process exit code',
    prompt: 'Write `decodeExit(code)` returning a string: `0` is `"ok"`, `127` is `"command not found"`, `126` is `"not executable"`, codes `128+n` give the signal name for n in {1: SIGHUP, 2: SIGINT, 6: SIGABRT, 9: SIGKILL, 11: SIGSEGV, 13: SIGPIPE, 15: SIGTERM} (e.g. `137` gives `"SIGKILL"`), and anything else (including unknown signals) gives `"error"`.',
    starter: `function decodeExit(code) {
  // your code
}`,
    tests: [
      { label: 'success', expr: `decodeExit(0)`, expected: 'ok' },
      { label: '137 and 143', expr: `[decodeExit(137), decodeExit(143)]`, expected: ['SIGKILL', 'SIGTERM'] },
      { label: '130 / 139 / 141', expr: `[decodeExit(130), decodeExit(139), decodeExit(141)]`, expected: ['SIGINT', 'SIGSEGV', 'SIGPIPE'] },
      { label: 'shell codes', expr: `[decodeExit(127), decodeExit(126)]`, expected: ['command not found', 'not executable'] },
      { label: 'plain failure, unknown signal', expr: `[decodeExit(1), decodeExit(2), decodeExit(128 + 30)]`, expected: ['error', 'error', 'error'] },
    ],
    solution: `const SIGNALS = { 1: 'SIGHUP', 2: 'SIGINT', 6: 'SIGABRT', 9: 'SIGKILL', 11: 'SIGSEGV', 13: 'SIGPIPE', 15: 'SIGTERM' };

function decodeExit(code) {
  if (code === 0) return 'ok';
  if (code === 127) return 'command not found';
  if (code === 126) return 'not executable';
  if (code > 128 && SIGNALS[code - 128]) return SIGNALS[code - 128];
  return 'error';
}`,
    explanation: 'A process killed by signal N is reported by shells and container runtimes as `128 + N`. Special codes 126/127 come from the shell failing to exec the command. A lookup table plus ordered checks is all it takes.',
    better: 'In Node, a child exit gives `(code, signal)` separately: `child.on("exit", (code, signal) => ...)`; `code` is null if a signal killed it, so branch on `signal` first. Put this decoder in your alert/log pipeline: "exit 137" is far more useful as "SIGKILL (OOM?)".',
  },
  {
    id: 'os-code-round-robin',
    topic: 'os', type: 'code', difficulty: 2, lang: 'js',
    title: 'Round-robin scheduler',
    prompt: 'Implement `roundRobin(procs, quantum)`. `procs` is an array of `{name, burst}` that all arrive at time 0, in queue order. Each turn a process runs for `min(quantum, remaining)`; if unfinished it goes to the back of the queue. Return the names in the order they **complete**.',
    starter: `function roundRobin(procs, quantum) {
  // your code
}`,
    tests: [
      { label: 'classic example', expr: `roundRobin([{name:'A',burst:5},{name:'B',burst:3},{name:'C',burst:1}], 2)`, expected: ['C', 'B', 'A'] },
      { label: 'big quantum becomes FIFO', expr: `roundRobin([{name:'A',burst:5},{name:'B',burst:3},{name:'C',burst:1}], 100)`, expected: ['A', 'B', 'C'] },
      { label: 'quantum 1 favours short jobs', expr: `roundRobin([{name:'A',burst:3},{name:'B',burst:1},{name:'C',burst:2}], 1)`, expected: ['B', 'C', 'A'] },
      { label: 'single and empty', expr: `[roundRobin([{name:'X',burst:7}], 3), roundRobin([], 3)]`, expected: [['X'], []] },
      { label: 'does not mutate input', expr: `(() => { const p = [{name:'A',burst:4}]; roundRobin(p, 1); return p[0].burst; })()`, expected: 4 },
    ],
    solution: `function roundRobin(procs, quantum) {
  const queue = procs.map((p) => ({ name: p.name, left: p.burst }));
  const done = [];
  while (queue.length) {
    const p = queue.shift();
    p.left -= Math.min(quantum, p.left);
    if (p.left === 0) done.push(p.name);
    else queue.push(p);
  }
  return done;
}`,
    explanation: 'A queue of runnable tasks; take the head, run it for one time slice, then either record completion or put it at the back. Copying the input first avoids mutating the caller\'s data. With quantum = Infinity this degenerates to FIFO; with a tiny quantum short jobs finish early but you pay more context switches.',
    better: 'Real schedulers (Linux CFS/EEVDF) are not plain round-robin, but the trade-off is the same: a small quantum gives responsiveness and more context-switch overhead, a large one gives throughput and worse latency. Using `shift()` is O(n); fine here, but a ring buffer is better for big queues.',
  },
  {
    id: 'os-code-lru-faults',
    topic: 'os', type: 'code', difficulty: 2, lang: 'js',
    title: 'LRU page replacement: count faults',
    prompt: 'Implement `lruFaults(refs, frames)`: given a page reference string and a number of physical frames, simulate **LRU** replacement (evict the least recently used page) and return the number of page faults.',
    starter: `function lruFaults(refs, frames) {
  // your code
}`,
    tests: [
      { label: 'textbook sequence, 3 frames', expr: `lruFaults([7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1], 3)`, expected: 12 },
      { label: 'all hits after warm-up', expr: `lruFaults([1,1,1,1], 2)`, expected: 1 },
      { label: 'recency matters', expr: `lruFaults([1,2,1,3,1,2], 2)`, expected: 4 },
      { label: 'one frame faults every change', expr: `lruFaults([1,2,1,2], 1)`, expected: 4 },
      { label: 'empty', expr: `lruFaults([], 3)`, expected: 0 },
    ],
    solution: `function lruFaults(refs, frames) {
  const mem = new Map(); // insertion order = recency order
  let faults = 0;
  for (const page of refs) {
    if (mem.has(page)) {
      mem.delete(page);
    } else {
      faults++;
      if (mem.size >= frames) mem.delete(mem.keys().next().value);
    }
    mem.set(page, true);
  }
  return faults;
}`,
    explanation: 'A JS `Map` iterates in insertion order, so deleting and re-inserting a page on every access keeps the least recently used at the front. A miss is a fault; if memory is full, evict the first key. This is also the standard O(1) LRU cache trick.',
    better: 'Real kernels cannot afford exact LRU on every memory access, so they approximate it (reference bits, the CLOCK algorithm, Linux active/inactive lists). The same Map trick builds an in-process LRU cache; reach for it before pulling in a dependency.',
  },
  {
    id: 'os-code-fifo-belady',
    topic: 'os', type: 'code', difficulty: 2, lang: 'js',
    title: 'FIFO page replacement and Belady\'s anomaly',
    prompt: 'Implement `fifoFaults(refs, frames)`: simulate **FIFO** page replacement (evict the page that has been resident longest, regardless of how often it is used) and return the number of page faults. Hits do not change the order.',
    starter: `function fifoFaults(refs, frames) {
  // your code
}`,
    tests: [
      { label: 'textbook sequence, 3 frames', expr: `fifoFaults([7,0,1,2,0,3,0,4,2,3,0,3,2,1,2,0,1,7,0,1], 3)`, expected: 15 },
      { label: 'Belady: 3 frames', expr: `fifoFaults([1,2,3,4,1,2,5,1,2,3,4,5], 3)`, expected: 9 },
      { label: 'Belady: 4 frames is worse', expr: `fifoFaults([1,2,3,4,1,2,5,1,2,3,4,5], 4)`, expected: 10 },
      { label: 'hits do not refresh', expr: `fifoFaults([1,2,1,3,1], 2)`, expected: 4 },
      { label: 'empty', expr: `fifoFaults([], 2)`, expected: 0 },
    ],
    solution: `function fifoFaults(refs, frames) {
  const queue = [];
  let faults = 0;
  for (const page of refs) {
    if (queue.includes(page)) continue;
    faults++;
    if (queue.length >= frames) queue.shift();
    queue.push(page);
  }
  return faults;
}`,
    explanation: 'A queue of resident pages: on a miss count a fault, evict the head if full, push the new page. Hits leave the queue alone, which is exactly why FIFO can evict a page that is used constantly. Belady\'s anomaly: with this string, 4 frames cause *more* faults (10) than 3 frames (9). LRU never does that.',
    better: 'Moral: "oldest" is a bad proxy for "least useful"; recency (LRU) or frequency policies track real access patterns. The same lesson applies to cache eviction in Redis (`allkeys-lru`/`lfu`) and CDN caches. Reading tip: when a policy ignores hits, ask what it will wrongly evict.',
  },
  {
    id: 'os-code-wait-for-cycle',
    topic: 'os', type: 'code', difficulty: 3, lang: 'js',
    title: 'Find deadlocked processes',
    prompt: 'A wait-for graph has an edge `[a, b]` when process `a` is waiting for a resource held by `b`. Implement `deadlocked(edges)` returning the **sorted** array of every node that lies on a cycle (those are deadlocked). Nodes that merely wait on a deadlocked node are not on a cycle. Return `[]` when there is no deadlock.',
    starter: `function deadlocked(edges) {
  // your code
}`,
    tests: [
      { label: 'two-node cycle', expr: `deadlocked([['A','B'],['B','A']])`, expected: ['A', 'B'] },
      { label: 'no cycle (chain)', expr: `deadlocked([['A','B'],['B','C']])`, expected: [] },
      { label: 'cycle plus waiter outside it', expr: `deadlocked([['A','B'],['B','C'],['C','B'],['D','A']])`, expected: ['B', 'C'] },
      { label: 'self wait', expr: `deadlocked([['X','X']])`, expected: ['X'] },
      { label: 'two separate cycles', expr: `deadlocked([['P','Q'],['Q','P'],['R','S'],['S','T'],['T','R']])`, expected: ['P', 'Q', 'R', 'S', 'T'] },
      { label: 'empty', expr: `deadlocked([])`, expected: [] },
    ],
    solution: `function deadlocked(edges) {
  const next = new Map();
  for (const [a, b] of edges) {
    if (!next.has(a)) next.set(a, []);
    next.get(a).push(b);
  }
  const onCycle = (start) => {
    const seen = new Set();
    const stack = [...(next.get(start) || [])];
    while (stack.length) {
      const n = stack.pop();
      if (n === start) return true;
      if (seen.has(n)) continue;
      seen.add(n);
      stack.push(...(next.get(n) || []));
    }
    return false;
  };
  return [...next.keys()].filter(onCycle).sort();
}`,
    explanation: 'A node is deadlocked exactly if it can reach itself by following wait-for edges. For each node, walk the graph from its successors; if the walk returns to the start, it is on a cycle. A visited set keeps the walk linear per node. Nodes that only lead *into* a cycle are blocked but not part of it.',
    better: 'Databases run this detection for you (Postgres checks after `deadlock_timeout`, picks a victim and raises `40P01`; InnoDB does it immediately). One DFS with colours finds a cycle in O(V+E) overall; the per-node walk here is simpler to read. Prevention (consistent lock order) beats detection.',
  },
  {
    id: 'os-code-semaphore',
    topic: 'os', type: 'code', difficulty: 3, lang: 'js',
    title: 'Counting semaphore with async acquire',
    prompt: 'Implement `class Semaphore` with `constructor(n)`, `acquire()` returning a Promise that resolves when a permit is available, and `release()`. At most `n` holders at once; waiting acquirers must be served in **FIFO** order. (This is the standard way to cap concurrent DB calls or child processes.)',
    starter: `class Semaphore {
  constructor(n) {
    this.n = n;
  }
  async acquire() {
    // your code
  }
  release() {
    // your code
  }
}`,
    tests: [
      {
        label: 'never more than 2 at once',
        expr: `(async () => {
          const s = new Semaphore(2);
          let active = 0, max = 0;
          const task = async () => { await s.acquire(); active++; max = Math.max(max, active); await sleep(20); active--; s.release(); };
          await Promise.all([task(), task(), task(), task(), task()]);
          return max;
        })()`,
        expected: 2,
      },
      {
        label: 'waiters served in FIFO order',
        expr: `(async () => {
          const s = new Semaphore(1);
          const order = [];
          await s.acquire();
          const p = [1, 2, 3].map(async (i) => { await s.acquire(); order.push(i); s.release(); });
          await sleep(5);
          s.release();
          await Promise.all(p);
          return order;
        })()`,
        expected: [1, 2, 3],
      },
      {
        label: 'blocks when permits exhausted',
        expr: `(async () => {
          const s = new Semaphore(1);
          await s.acquire();
          let got = false;
          s.acquire().then(() => { got = true; });
          await sleep(10);
          const before = got;
          s.release();
          await sleep(10);
          return [before, got];
        })()`,
        expected: [false, true],
      },
      {
        label: 'permits are reusable',
        expr: `(async () => {
          const s = new Semaphore(1);
          for (let i = 0; i < 3; i++) { await s.acquire(); s.release(); }
          return 'ok';
        })()`,
        expected: 'ok',
      },
    ],
    solution: `class Semaphore {
  constructor(n) {
    this.n = n;
    this.waiters = [];
  }
  async acquire() {
    if (this.n > 0) {
      this.n--;
      return;
    }
    await new Promise((resolve) => this.waiters.push(resolve));
  }
  release() {
    const next = this.waiters.shift();
    if (next) next(); // hand the permit straight to the oldest waiter
    else this.n++;
  }
}`,
    explanation: 'Keep a permit counter and a FIFO list of resolvers. `acquire` takes a permit if one is free, otherwise parks a promise. `release` hands the permit directly to the oldest waiter (the counter stays unchanged) or, if nobody waits, increments the counter. Handing off directly avoids a newcomer sneaking in ahead of a waiter.',
    better: 'Always release in `finally`: `await s.acquire(); try { ... } finally { s.release(); }`, otherwise one thrown error leaks a permit forever and the service slowly stalls. A semaphore with n = 1 is a mutex. In production use `p-limit` or `p-queue` rather than rolling your own, but know what they do.',
  },

  // ───────────────────────── EXPLAIN ─────────────────────────
  {
    id: 'os-explain-container',
    topic: 'os', type: 'explain', difficulty: 2,
    title: 'What a container really is',
    prompt: 'Explain what a Linux container is under the hood. Is it a lightweight VM? What do namespaces and cgroups each do?',
    keyPoints: [
      'A container is a normal Linux process (tree) on the host kernel, not a VM: no separate kernel',
      'Namespaces limit what it can see: PID, mount (own root filesystem), network, UTS, IPC, user',
      'cgroups limit what it can use: CPU, memory, I/O, number of PIDs, with accounting',
      'The image is just a layered root filesystem (overlayfs) that the process sees as /',
      'Consequence: shared kernel means weaker isolation than a VM, and kernel features and syscalls are shared',
    ],
    modelAnswer: 'A container is not a small VM; it is an ordinary process (and its children) started on the host kernel with two kernel features applied. Namespaces change what the process can see: its own PID numbering (it thinks it is PID 1), its own mount table and root filesystem from the image layers, its own network stack and hostname, its own user mappings. cgroups change what it can consume: they cap and account for CPU, memory (hence the OOM kill), disk I/O and process count. Docker and Kubernetes mostly wrap these primitives, plus a layered image format. Because the kernel is shared, containers start in milliseconds and cost little, but isolation is weaker than a hypervisor: a kernel exploit affects the host, which is why people drop capabilities, run non-root and add seccomp profiles.',
    better: 'Prove it to yourself: run a container, then `ps aux` on the host and you will see its process; `ls -l /proc/<pid>/ns` shows its namespaces, and `/sys/fs/cgroup/...` holds its limits. That is also why exit 137 (cgroup OOM) and CPU throttling are kernel behaviours, not "Docker" behaviours.',
  },
  {
    id: 'os-explain-syscall-cost',
    topic: 'os', type: 'explain', difficulty: 1,
    title: 'User mode, kernel mode, and syscall cost',
    prompt: 'What is the difference between user mode and kernel mode, what is a system call, and why does a program making millions of tiny `write()` calls run slowly?',
    keyPoints: [
      'User code cannot touch hardware or other processes\' memory; the kernel runs privileged and mediates all access',
      'A system call is the controlled way in: trap to the kernel, do the work, return to user mode',
      'Each syscall has fixed overhead (mode switch, argument checks, cache and TLB effects), roughly hundreds of ns to microseconds',
      'Tiny writes pay that overhead per call, so cost is dominated by call count, not bytes',
      'Fix: buffer and batch (buffered streams, writev, fewer larger writes) and trace with strace -c',
    ],
    modelAnswer: 'The CPU runs code in at least two privilege levels. User mode (your application) cannot access devices or other processes\' memory directly; kernel mode can. To do anything real (read a file, send a packet, allocate pages) the program makes a system call: a controlled trap into the kernel, which validates arguments, does the work, and returns. Crossing that boundary has a fixed cost (mode switches, mitigations, cache and TLB disturbance), so a program writing one byte at a time with a million `write()` calls spends most of its time crossing, not copying. The remedy is to batch: buffered writers (stdio, `BufferedWriter`, Node streams with a sensible highWaterMark), `writev`, or building a string and writing once. `strace -c` summarises which syscalls dominate.',
    better: 'Reading tip: a `write`/`fs.appendFile`/`console.log` inside a hot loop is a syscall per iteration (console.log to a file or pipe does a write each time). Collect lines and flush in chunks, or use a buffered logger like pino with a destination stream.',
  },
  {
    id: 'os-explain-pid1',
    topic: 'os', type: 'explain', difficulty: 2,
    title: 'Why PID 1 in a container is special',
    prompt: 'Your Node app runs as PID 1 in a container. Explain what is special about PID 1, what can go wrong, and how `tini` or `docker run --init` helps.',
    keyPoints: [
      'The kernel gives PID 1 no default signal handlers: SIGTERM/SIGINT are ignored unless the process installs a handler',
      'So `docker stop` can hang for the grace period and end in SIGKILL (exit 137) if the app has no handler or sits behind a shell',
      'PID 1 also adopts orphaned processes and must reap zombies with wait(); app runtimes usually do not',
      'tini (init) runs as PID 1, forwards signals to the app, and reaps zombies',
      'Use exec form CMD/ENTRYPOINT and still handle SIGTERM in the app for graceful shutdown',
    ],
    modelAnswer: 'PID 1 is the init process of a PID namespace, and the kernel treats it specially: signals with default actions are not delivered to it unless it registers a handler, so a Node app that never calls `process.on("SIGTERM")` will simply ignore `docker stop` until the grace period ends and SIGKILL arrives (exit 137). If the CMD is in shell form, the shell is PID 1 and may not forward the signal at all. PID 1 is also the reaper: when any process\' parent dies, the orphan is re-parented to it, and finished children must be `wait()`ed or they linger as zombies; most apps do not do that. A tiny init such as `tini` (`docker run --init`, or `ENTRYPOINT ["/sbin/tini","--"]`) becomes PID 1, forwards signals to your app and reaps zombies, so the app can run as an ordinary process. You still need an app-level SIGTERM handler for graceful shutdown.',
    better: 'Checklist for a Dockerfile review: exec-form `CMD ["node","server.js"]`, `--init` or tini if you spawn subprocesses (headless Chrome, ffmpeg), a SIGTERM handler that drains and exits, and a Kubernetes `terminationGracePeriodSeconds` longer than the drain time.',
  },
  {
    id: 'os-explain-oom',
    topic: 'os', type: 'explain', difficulty: 3,
    title: 'Virtual memory and the OOM killer',
    prompt: 'Explain how virtual memory lets a process "use" more memory than the machine has, what happens when RAM really runs out, and how the OOM killer is involved (host vs container).',
    keyPoints: [
      'Each process has its own virtual address space; the MMU/page tables map pages to physical frames on demand (paging)',
      'malloc/mmap reserve address space; physical pages are assigned on first touch (page fault), so overcommit is possible',
      'Under pressure the kernel drops page cache first, then swaps anonymous pages; heavy swapping means thrashing',
      'If nothing can be reclaimed, the OOM killer picks a process by badness score and sends SIGKILL (no cleanup, exit 137)',
      'In containers the cgroup memory limit triggers a per-cgroup OOM kill even if the host has free RAM',
    ],
    modelAnswer: 'Every process sees a private virtual address space. Page tables translate virtual pages to physical frames, and the kernel fills them in lazily: allocating memory mostly reserves addresses, and a physical frame is assigned only on the first touch via a page fault. That allows overcommit, as the sum of reservations can exceed RAM. When memory gets tight the kernel first discards clean page cache, then swaps out anonymous pages; if the working set exceeds RAM it thrashes (constant swap in and out, idle CPU, awful latency). If it cannot reclaim enough, the OOM killer scores processes (mostly by memory use, adjustable via `oom_score_adj`) and sends SIGKILL to a victim: no handlers, no cleanup, exit code 137. In a container the memory cgroup enforces its own limit, so a container can be OOM-killed while the host has plenty of free memory.',
    better: 'Practical: set memory limits slightly above the steady-state RSS plus headroom, cap runtime memory below the limit (`--max-old-space-size`, `GOMEMLIMIT`), watch RSS and `container_memory_working_set_bytes`, and check `dmesg | grep -i oom` or `OOMKilled` after any 137.',
  },
  {
    id: 'os-explain-slow-box',
    topic: 'os', type: 'explain', difficulty: 3,
    title: 'Triage a slow server with OS tools',
    prompt: 'Production is slow and you have a shell. Walk through how you would use `top`/`htop`, `vmstat`, `ps`, `lsof` and `strace` to decide whether the problem is CPU, memory, disk I/O, or something else.',
    keyPoints: [
      'top/htop and load average: CPU split (us, sy, wa, st), load versus core count, which process is hot',
      'vmstat 1: r (runnable) versus b (blocked), si/so for swapping, wa for I/O wait',
      'Memory: RSS per process in ps, MemAvailable not "free", OOM kills in dmesg',
      'lsof / ls /proc/<pid>/fd: descriptor leaks and what a process has open (sockets, deleted files)',
      'strace -p / strace -c: see what syscalls a process is stuck in (read on a socket, futex, fsync)',
    ],
    modelAnswer: 'I start with `uptime`/`top` to compare load average with core count and look at the CPU split: high `us` with one thread pegged means CPU-bound code; high `sy` means syscall or kernel overhead; high `wa` means waiting on disk; high `st` means a noisy hypervisor. `vmstat 1` confirms it: `r` greater than cores means CPU saturation, `b` means blocked on I/O, non-zero `si/so` means swapping. For memory I check RSS in `ps`/`top` and `MemAvailable` (not "free"), and `dmesg` for OOM kills. For a specific process I count descriptors with `ls /proc/<pid>/fd | wc -l` or `lsof -p`, to find leaked sockets or deleted-but-open files. If it is hung while CPU is idle, `strace -p <pid>` (or `-c` for a summary) shows which syscall it is blocked in: a `read` on a socket points to a slow dependency, `futex` to lock contention, `fsync` to the disk.',
    better: 'Use a fixed order so you do not guess: saturation (load, run queue), then memory (swap), then disk (iostat), then network, then the process itself (strace). Many problems are the downstream service, not the host: add timeouts and metrics so you see it without a shell.',
  },
  {
    id: 'os-explain-race-sync',
    topic: 'os', type: 'explain', difficulty: 2,
    title: 'Race conditions and the sync primitives',
    prompt: 'What is a race condition? Explain when you would pick a mutex, a semaphore, a condition variable, or an atomic, and give one non-threaded example where Node can still have a race.',
    keyPoints: [
      'Race condition: correctness depends on the timing or interleaving of operations on shared state (e.g. read-modify-write)',
      'Mutex: only one thread in a critical section; Semaphore: allow up to N holders (e.g. connection or concurrency limit)',
      'Condition variable: wait until a predicate becomes true (producer/consumer), always used with a mutex and re-check in a loop',
      'Atomics (CAS, fetch-add): lock-free operation on a single value, good for counters and flags, not for multi-field invariants',
      'Node: even single-threaded, an await between read and write (check-then-act) lets other requests interleave',
    ],
    modelAnswer: 'A race condition is a bug where the result depends on how operations from different threads or tasks interleave, typically a read-modify-write on shared state: two workers both read balance 100, both add 10, and both write 110. A mutex fixes it by letting one thread at a time into the critical section. A semaphore generalises that to N permits, which is the right tool for limiting concurrency (at most 10 DB calls). A condition variable lets a thread sleep until some predicate becomes true, such as "queue not empty"; it is always paired with a mutex and the predicate is re-checked in a loop because of spurious wakeups. Atomic operations (compare-and-swap, fetch-add) make a single value update indivisible without locks, ideal for counters, but they cannot protect an invariant spanning several fields. Node is not immune: `const n = await get(); await set(n + 1)` has an await between read and write, so two requests interleave and one update is lost.',
    better: 'For the Node case use the database to do the atomic step: `UPDATE accounts SET balance = balance + 10 WHERE id = $1` or `SELECT ... FOR UPDATE`, optimistic version checks, or Redis `INCR`. Scan-reading signal: read, `await`, then write back based on the old value.',
  },
];
