"""jobs.py: A WAIT HAS A DEADLINE (CB 2026-11-26, member report: "background agents sometimes finish but the lead keeps waiting, I lost ~2 hours").
Cause: the old T4 rule said a lead "does not wake up to wait, poll or look at a log", and detached renders (nohup ... & disown) can never
send a finish signal. So a missed signal or a dead job was never noticed. Now every background job and every helper is REGISTERED with the
time it should take, and ONE cheap line per job says where it stands.

    python tools/jobs.py start  <film dir> <name> --expect <minutes> -- <command ...>   run a long command detached, logged and registered
                                                                                       (the command runs INSIDE <film dir>: give script paths absolute or relative to it)
    python tools/jobs.py begin  <film dir> <name> --expect <minutes> [--log <file>] [--kind helper|job]   register something started another way
                                                                                       (a helper agent, run_stretch.sh registers itself)
    python tools/jobs.py beat   <film dir> <name> ["note"]      a helper's sign of life (also moves its log time)
    python tools/jobs.py done   <film dir> <name> --rc <n> [--result "..."]             the job or helper reports its end
    python tools/jobs.py status <film dir | episodes folder>   ONE line per job; exit 0 = nothing to do, 3 = something needs you NOW
    python tools/jobs.py clear  <film dir> [<name>]             forget finished jobs (or one job)

States: RUNNING (inside its time) | DONE rc=0 | FAILED rc=n | DEAD (its process is gone and it never reported) |
        OVERDUE (past 1.5x its expected time) | SILENT (its log has not grown for 10 minutes; a helper: 20).
THE RULE (CB_RULES "A WAIT HAS A DEADLINE"): run `status` at the start of every turn while anything is registered, and before telling the
user "still running". DEAD, OVERDUE and SILENT are acted on at once: read the last 25 lines of the log, then restart, fix or report.
Never wait on a helper or a job without a line here. Files: <film>/.jobs/<name>.json (+ .log)."""
import os, sys, json, time, subprocess

SILENT_JOB, SILENT_HELPER, OVER = 10, 20, 1.5


def jdir(d):
    d = os.path.abspath(d)
    if os.path.isfile(d): d = os.path.dirname(d)
    return os.path.join(d, ".jobs")


def jpath(d, name): return os.path.join(jdir(d), "".join(c if c.isalnum() or c in "-_." else "_" for c in name) + ".json")


def load(p):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return None


def save(p, j):
    os.makedirs(os.path.dirname(p), exist_ok=True); tmp = p + ".tmp"
    json.dump(j, open(tmp, "w", encoding="utf-8"), indent=1); os.replace(tmp, p)


def alive(pid):
    """True / False, or None when it cannot be known (no pid, a shell pid)."""
    if not pid: return None
    try:
        if os.name == "nt":
            import ctypes
            h = ctypes.windll.kernel32.OpenProcess(0x1000, False, int(pid))   # PROCESS_QUERY_LIMITED_INFORMATION; never os.kill on Windows (it terminates)
            if not h: return False
            code = ctypes.c_ulong(); ctypes.windll.kernel32.GetExitCodeProcess(h, ctypes.byref(code)); ctypes.windll.kernel32.CloseHandle(h)
            return code.value == 259
        os.kill(int(pid), 0); return True
    except Exception: return False


def tail(f, n=1):
    try:
        with open(f, "rb") as fh:
            fh.seek(0, 2); size = fh.tell(); fh.seek(max(0, size - 4000)); L = fh.read().decode("utf-8", "replace").strip().splitlines()
        return [x.strip() for x in L[-n:]]
    except Exception: return []


def state(j, now=None):
    now = now or time.time(); el = (now - j["started"]) / 60; exp = j.get("expect_min") or 0
    if j.get("ended"): return ("DONE" if j.get("rc", 0) == 0 else "FAILED"), el
    a = alive(j.get("pid")) if j.get("pid") else None
    if a is False: return "DEAD", el
    log = j.get("log"); age = (now - os.path.getmtime(log)) / 60 if log and os.path.exists(log) else None
    lim = SILENT_HELPER if j.get("kind") == "helper" else SILENT_JOB
    if exp and el > exp * OVER: return "OVERDUE", el
    if age is not None and age > lim and el > lim: return "SILENT", el
    return "RUNNING", el


def status(root):
    root = os.path.abspath(root); dirs = []
    if os.path.isdir(os.path.join(root, ".jobs")): dirs.append(root)
    else:
        for n in sorted(os.listdir(root)) if os.path.isdir(root) else []:
            if os.path.isdir(os.path.join(root, n, ".jobs")): dirs.append(os.path.join(root, n))
    act = 0; n = 0
    for d in dirs:
        for f in sorted(os.listdir(os.path.join(d, ".jobs"))):
            if not f.endswith(".json"): continue
            j = load(os.path.join(d, ".jobs", f))
            if not j: continue
            n += 1; st, el = state(j); log = j.get("log"); last = (tail(log) or [""])[0][:110] if log else ""
            age = "%d min ago" % ((time.time() - os.path.getmtime(log)) / 60) if log and os.path.exists(log) else "no log"
            if st in ("DONE", "FAILED"):
                print("%-8s %s/%s  rc=%s after %d min  %s" % (st, os.path.basename(d), j["name"], j.get("rc"), (j["ended"] - j["started"]) / 60, j.get("result") or last))
                if st == "FAILED" and not j.get("seen"): act += 1
            elif st == "RUNNING":
                print("RUNNING  %s/%s  %d of about %s min, log %s: %s" % (os.path.basename(d), j["name"], el, j.get("expect_min") or "?", age, last))
            else:
                act += 1
                what = {"DEAD": "its process is gone and it never reported: read the log, then start it again",
                        "OVERDUE": "past 1.5x its expected %s min: read the log NOW (tail -25), it may be finished, stuck or dead" % j.get("expect_min"),
                        "SILENT": "nothing written for a long time: read the log NOW (tail -25); a finished helper may simply not have reported"}[st]
                print("%-8s %s/%s  %d min, log %s: %s\n         ACT NOW: %s%s" % (st, os.path.basename(d), j["name"], el, age, last, what, ("  [" + log + "]") if log else ""))
    for d in (dirs or ([root] if os.path.exists(os.path.join(root, "BRIEF.json")) else [])):   # 2026-11-27: the End-to-end TIME budget rides on the same line set
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import brief as _br
            ln = _br.clock_line(_br.load(d, must=False) or {})
            if ln: print("%s: %s" % (os.path.basename(d), ln)); act += 1 if any(w in ln for w in ("LATE", "WRAP UP", "TIME UP")) else 0
        except Exception: pass
    if not n: print("no registered jobs")
    elif not act: print("jobs: nothing needs you")
    return 3 if act else 0


def main():
    A = sys.argv[1:]
    if len(A) < 2 or A[0] not in ("start", "begin", "beat", "done", "status", "clear", "_run"): print(__doc__); return 2
    cmd, d = A[0], os.path.abspath(A[1])
    opt = lambda k, dv=None: A[A.index(k) + 1] if k in A and A.index(k) + 1 < len(A) else dv
    if cmd == "status": return status(d)
    if cmd == "clear":
        jd = jdir(d)
        for f in (os.listdir(jd) if os.path.isdir(jd) else []):
            if not f.endswith(".json"): continue
            j = load(os.path.join(jd, f))
            if j and ((len(A) > 2 and j["name"] == A[2]) or (len(A) == 2 and j.get("ended"))): os.remove(os.path.join(jd, f))
        return 0
    name = A[2]; p = jpath(d, name)
    if cmd == "begin":
        log = opt("--log"); log = os.path.abspath(log) if log else p[:-5] + ".log"
        if not os.path.exists(log): os.makedirs(os.path.dirname(log), exist_ok=True); open(log, "a").close()
        save(p, {"name": name, "kind": opt("--kind", "job"), "started": time.time(), "expect_min": float(opt("--expect", 0) or 0), "log": log, "pid": None})
        print("registered %s (about %s min). Check it with: python tools/jobs.py status \"%s\"" % (name, opt("--expect", "?"), os.path.dirname(jdir(d)))); return 0
    if cmd == "beat":
        j = load(p)
        if not j: print("no such job: " + name); return 2
        with open(j["log"], "a", encoding="utf-8") as fh: fh.write(time.strftime("%H:%M ") + (A[3] if len(A) > 3 else "alive") + "\n")
        return 0
    if cmd == "done":
        j = load(p) or {"name": name, "started": time.time(), "kind": "job"}
        j.update(ended=time.time(), rc=int(opt("--rc", 0)), result=opt("--result")); save(p, j); return 0
    if cmd == "start":
        if "--" not in A: print("start needs: -- <command>"); return 2
        run = A[A.index("--") + 1:]; log = p[:-5] + ".log"; os.makedirs(jdir(d), exist_ok=True)
        save(p, {"name": name, "kind": "job", "started": time.time(), "expect_min": float(opt("--expect", 0) or 0), "log": log, "pid": None, "cmd": run})
        kw = dict(stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd=os.path.dirname(jdir(d)))
        if os.name == "nt": kw["creationflags"] = 0x00000008 | 0x00000200   # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
        else: kw["start_new_session"] = True
        subprocess.Popen([sys.executable, os.path.abspath(__file__), "_run", d, name], **kw)
        print("started %s detached (about %s min), log %s\nCheck it with: python tools/jobs.py status \"%s\"" % (name, opt("--expect", "?"), log, os.path.dirname(jdir(d)))); return 0
    if cmd == "_run":   # the detached wrapper: runs the command, keeps the log, ALWAYS writes the end
        j = load(p); j["pid"] = os.getpid(); save(p, j); rc = 1
        try:
            with open(j["log"], "ab") as fh:
                rc = subprocess.call(j["cmd"], stdout=fh, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, cwd=os.path.dirname(jdir(d)))
        except Exception as e:
            with open(j["log"], "a", encoding="utf-8") as fh: fh.write("\njobs.py could not run the command: %r\n" % (e,))
        j = load(p) or j; j.update(ended=time.time(), rc=rc, result=(tail(j["log"]) or [""])[0][:200]); save(p, j); return rc


if __name__ == "__main__": sys.exit(main())
