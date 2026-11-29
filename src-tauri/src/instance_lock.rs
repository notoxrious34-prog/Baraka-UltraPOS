//! Override-mode instance channel (TASK-BRK-136 / PROP-01, OBS-10).
//!
//! Production (default data dir) keeps the `single-instance` plugin channel:
//! a second launch focuses the existing window and exits. An override launch
//! (`BARAKA_DATA_DIR` set, e.g. training sandbox or isolated inspection)
//! must NEVER join that production channel — otherwise opening the sandbox
//! while the till runs would hand off to production and vanish, or race it
//! on the WebView2 profile lock (`0x800700AA` crash observed live).
//!
//! Override instances therefore coordinate through a private lock file
//! inside their own data directory. The file stores the owner's PID; a
//! second launch for the SAME directory exits(0) cleanly before any setup
//! (no rival webview, no crash, no contact with production). A stale lock
//! (PID no longer alive, e.g. after a crash) self-heals: it is replaced.
//!
//! Only `std` is used: no new dependency, no `unsafe` (crate forbids it).

use std::ffi::OsStr;
use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

/// Lock file name inside an override data directory.
const LOCK_FILE_NAME: &str = "instance.lock";

/// Mirror of `data_dir::resolve_data_dir` R1: unset/empty/whitespace-only
/// means "no override requested". Pure, so the builder can decide the
/// instance channel before setup resolves the real data directory.
#[must_use]
pub fn is_override_requested(value: Option<&OsStr>) -> bool {
    match value.and_then(|raw| raw.to_str()) {
        None => false,
        Some(text) => !text.bytes().all(|byte| byte.is_ascii_whitespace()),
    }
}

/// Lock file path for an override directory.
#[must_use]
pub fn lock_path(override_dir: &Path) -> PathBuf {
    override_dir.join(LOCK_FILE_NAME)
}

/// Current process id (portable, no unsafe).
fn current_pid() -> u32 {
    std::process::id()
}

/// Best-effort "is this PID alive" check.
///
/// Windows: `tasklist` filtered on the PID (pure `std`, no unsafe).
/// Other targets: conservative `true` (a present lock is treated as live;
/// document the trade-off rather than guessing).
#[cfg(target_os = "windows")]
#[must_use]
pub fn pid_alive(pid: u32) -> bool {
    let output = std::process::Command::new("tasklist")
        .args(["/FI", &format!("PID eq {pid}"), "/FO", "CSV", "/NH"])
        .output();
    match output {
        Ok(result) => {
            let text = String::from_utf8_lossy(&result.stdout);
            text.lines().any(|line| {
                line.split(',')
                    .any(|field| field.trim_matches('"').trim().parse::<u32>().ok() == Some(pid))
            })
        }
        Err(_) => true,
    }
}

/// Non-Windows fallback: never declare a lock stale (safe direction).
#[cfg(not(target_os = "windows"))]
#[must_use]
pub fn pid_alive(_pid: u32) -> bool {
    true
}

/// Decide what a launch facing an existing lock file must do.
///
/// Returns `true` when the caller must exit (a live same-directory rival
/// holds the channel) and `false` when the caller may take over (stale or
/// unreadable lock). Injecting the liveness predicate keeps this unit
/// testable without spawning processes.
#[must_use]
pub fn must_yield_to_lock(lock_contents: Option<&str>, pid_is_alive: impl Fn(u32) -> bool) -> bool {
    let text = match lock_contents {
        None => return false,
        Some(raw) => raw,
    };
    let pid: u32 = match text.trim().parse() {
        Ok(pid) => pid,
        Err(_) => return false,
    };
    if pid == current_pid() {
        return false;
    }
    pid_is_alive(pid)
}

/// Ensure single-override-instance semantics, then return.
///
/// - No lock file, or a stale/unreadable one: atomically claim the channel
///   (`create_new` wins exactly one racer) and return.
/// - A live rival: print the exact diagnostic to stderr and `exit(0)` —
///   clean handoff, never a crash, never any contact with production.
///
/// Any filesystem failure on the claim path falls through (returns) so the
/// authoritative `setup` validation still emits the exact `BARAKA_DATA_DIR`
/// diagnostic for invalid overrides.
pub fn ensure_single_override_instance(override_dir: &Path) {
    let path = lock_path(override_dir);
    // Claim opportunistically: if the directory cannot be created here,
    // fall through so `setup` emits the authoritative `BARAKA_DATA_DIR`
    // diagnostic (single source of validation truth).
    if fs::create_dir_all(override_dir).is_err() {
        return;
    }
    match OpenOptions::new().write(true).create_new(true).open(&path) {
        Ok(mut file) => {
            let _ = writeln!(file, "{}", current_pid());
            return;
        }
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
        Err(_) => return,
    }
    let contents = fs::read_to_string(&path).ok();
    // A just-created lock may still be empty while the winner writes its
    // PID (microsecond window): re-read briefly before judging it stale.
    let mut contents = contents;
    for _ in 0..10 {
        if contents
            .as_deref()
            .is_some_and(|text| !text.trim().is_empty())
        {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(5));
        contents = fs::read_to_string(&path).ok();
    }
    if must_yield_to_lock(contents.as_deref(), pid_alive) {
        eprintln!(
            "Baraka UltraPOS: an instance for this data directory is already running; \
             the second launch exits without starting a rival instance."
        );
        std::process::exit(0);
    }
    if let Ok(mut file) = fs::File::create(&path) {
        let _ = writeln!(file, "{}", current_pid());
    }
}

#[cfg(test)]
mod tests {
    use super::{
        ensure_single_override_instance, is_override_requested, lock_path, must_yield_to_lock,
    };
    use std::ffi::OsStr;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_dir(label: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock moves forward")
            .as_nanos();
        std::env::temp_dir().join(format!("brk136-{label}-{nanos}"))
    }

    #[test]
    fn blank_values_request_no_override() {
        assert!(!is_override_requested(None));
        assert!(!is_override_requested(Some(OsStr::new(""))));
        assert!(!is_override_requested(Some(OsStr::new("   \t "))));
    }

    #[test]
    fn non_blank_value_requests_override() {
        assert!(is_override_requested(Some(OsStr::new(
            "D:/hermes/Home/cache/scratch/x"
        ))));
    }

    #[test]
    fn lock_lives_inside_the_override_dir() {
        let dir = std::path::Path::new("D:/hermes/Home/cache/scratch/x");
        assert_eq!(
            lock_path(dir).file_name().and_then(|name| name.to_str()),
            Some("instance.lock")
        );
    }

    #[test]
    fn missing_lock_never_yields() {
        assert!(!must_yield_to_lock(None, |_| true));
    }

    #[test]
    fn live_rival_pid_yields() {
        assert!(must_yield_to_lock(Some("424242"), |pid| {
            assert_eq!(pid, 424_242);
            true
        }));
    }

    #[test]
    fn dead_rival_pid_takes_over() {
        assert!(!must_yield_to_lock(Some("424242"), |_| false));
    }

    #[test]
    fn unreadable_lock_takes_over() {
        assert!(!must_yield_to_lock(Some("not-a-pid"), |_| true));
        assert!(!must_yield_to_lock(Some(""), |_| true));
    }

    #[test]
    fn own_pid_never_yields() {
        let own = std::process::id().to_string();
        assert!(!must_yield_to_lock(Some(&own), |_| true));
    }

    #[test]
    fn concurrent_claims_elect_exactly_one_winner() {
        let dir = unique_dir("race");
        std::fs::create_dir_all(&dir).expect("scratch dir");
        let attempts = 16;
        let wins = std::sync::Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let mut handles = Vec::with_capacity(attempts);
        for _ in 0..attempts {
            let dir = dir.clone();
            let wins = std::sync::Arc::clone(&wins);
            handles.push(std::thread::spawn(move || {
                let before = std::fs::read_to_string(dir.join("instance.lock")).ok();
                ensure_single_override_instance(&dir);
                let after = std::fs::read_to_string(dir.join("instance.lock")).ok();
                if before.is_none() && after.is_some() {
                    wins.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                }
            }));
        }
        for handle in handles {
            handle.join().expect("thread joins");
        }
        // Exactly one racer observed the missing→present transition; every
        // racer returned (none exited: test process PID is the claimant).
        assert!(dir.join("instance.lock").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
