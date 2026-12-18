//! Book transfer over the local network (Wi-Fi), shared with Notia Mobile.
//!
//! Pure `std` (no Tauri types) so it can be tested on its own. The token is 32 lowercase hex characters, new for every session.
//!
//!   sender    GET  /<token>/info        -> {"v":1,"name":"Title.pdf","size":123}
//!             GET  /<token>/book        -> the file; header X-Notia-Name = percent-encoded file name
//!   receiver  POST /<token>/book-inbox  -> body = the file; header X-Notia-Name = percent-encoded file name
//!                                          200 {"ok":true} | 400 damaged or incomplete | 411/413/415 refused
//!
//! Only one session (one server) is active at a time: starting a new one stops the previous one.

use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::{
    atomic::{AtomicU64, Ordering},
    Arc,
};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// What can be offered to another device (the phone's library also holds Word, comics, text and HTML).
pub const SEND_EXT: &[&str] = &["pdf", "epub", "mobi", "azw", "azw3", "prc", "cbz", "docx", "txt", "html", "htm"];
/// What the desktop reader opens. Everything received is checked against this list.
pub const OPEN_EXT: &[&str] = &["pdf", "epub", "mobi", "azw"];
pub const MAX_BOOK: u64 = 150 * 1024 * 1024;

// Error codes returned to the interface, which turns them into a sentence in the user's language.
pub const E_LINK: &str = "E_LINK"; // not a Notia link
pub const E_LAN: &str = "E_LAN"; // address is not on a local network
pub const E_GONE: &str = "E_GONE"; // the other device no longer shares (HTTP 404)
pub const E_TYPE: &str = "E_TYPE"; // file type the desktop cannot open
pub const E_BIG: &str = "E_BIG"; // too large
pub const E_BAD: &str = "E_BAD"; // damaged / incomplete / not a real book

static GEN: AtomicU64 = AtomicU64::new(0);
static PART: AtomicU64 = AtomicU64::new(0);

/// Stops the active server (if any).
pub fn stop() {
    GEN.fetch_add(1, Ordering::SeqCst);
}

// ---------------------------------------------------------------- small helpers

pub fn valid_token(t: &str) -> bool {
    t.len() == 32 && t.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

pub fn ext_of(name: &str) -> String {
    match name.rsplit_once('.') {
        Some((_, e)) => e.to_ascii_lowercase(),
        None => String::new(),
    }
}

pub fn pct_encode(s: &str) -> String {
    let mut o = String::with_capacity(s.len() * 3);
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) {
            o.push(b as char);
        } else {
            o.push_str(&format!("%{:02X}", b));
        }
    }
    o
}

pub fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let (Some(h), Some(l)) = ((b[i + 1] as char).to_digit(16), (b[i + 2] as char).to_digit(16)) {
                out.push((h * 16 + l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// A file name that is safe to create on Windows: no path, no forbidden characters, no reserved device names, at most ~120 characters.
pub fn safe_name(raw: &str) -> String {
    let base = raw.rsplit(|c| c == '/' || c == '\\').next().unwrap_or("");
    let cleaned: String = base
        .chars()
        .map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { '_' } else { c })
        .collect();
    let cleaned = cleaned.trim().trim_matches('.').trim().to_string();
    if cleaned.is_empty() {
        return "book".into();
    }
    let (stem, ext) = match cleaned.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() && e.chars().count() <= 8 => (s.trim_end().to_string(), format!(".{}", e)),
        _ => (cleaned.clone(), String::new()),
    };
    let room = 120usize.saturating_sub(ext.chars().count()).max(1);
    let mut stem: String = stem.chars().take(room).collect();
    let up = stem.to_ascii_uppercase();
    let reserved = ["CON", "PRN", "AUX", "NUL"].contains(&up.as_str())
        || ((up.starts_with("COM") || up.starts_with("LPT")) && up.len() == 4 && up.as_bytes()[3].is_ascii_digit());
    if reserved {
        stem.insert(0, '_');
    }
    format!("{}{}", stem, ext)
}

fn json_str(s: &str) -> String {
    let mut o = String::from("\"");
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
            c => o.push(c),
        }
    }
    o.push('"');
    o
}

fn find(h: &[u8], n: &[u8]) -> Option<usize> {
    h.windows(n.len()).position(|w| w == n)
}

/// Reads up to the blank line that ends an HTTP head. Returns the head and any body bytes that came with it.
fn read_head(s: &mut TcpStream) -> Option<(String, Vec<u8>)> {
    let mut buf: Vec<u8> = Vec::new();
    let mut tmp = [0u8; 4096];
    loop {
        if let Some(p) = find(&buf, b"\r\n\r\n") {
            let rest = buf.split_off(p + 4);
            buf.truncate(p);
            return Some((String::from_utf8_lossy(&buf).into_owned(), rest));
        }
        if buf.len() > 16 * 1024 {
            return None;
        }
        match s.read(&mut tmp) {
            Ok(0) | Err(_) => return None,
            Ok(n) => buf.extend_from_slice(&tmp[..n]),
        }
    }
}

fn header<'a>(head: &'a str, name: &str) -> Option<&'a str> {
    head.lines().skip(1).find_map(|l| {
        let (k, v) = l.split_once(':')?;
        if k.trim().eq_ignore_ascii_case(name) {
            Some(v.trim())
        } else {
            None
        }
    })
}

fn reply(s: &mut TcpStream, status: u16, reason: &str, body: &str) {
    let h = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        status,
        reason,
        body.len()
    );
    let _ = s.write_all(h.as_bytes());
    let _ = s.write_all(body.as_bytes());
    let _ = s.flush();
}

fn looks_valid(ext: &str, h: &[u8]) -> bool {
    match ext {
        "pdf" => find(h, b"%PDF").is_some(),
        "epub" | "docx" | "cbz" => h.len() > 4 && &h[..2] == b"PK",
        "mobi" | "azw" | "azw3" | "prc" => h.len() > 68 && (&h[60..68] == b"BOOKMOBI" || &h[60..68] == b"TEXtREAd"),
        _ => true,
    }
}

fn same_content(a: &Path, b: &Path) -> io::Result<bool> {
    if fs::metadata(a)?.len() != fs::metadata(b)?.len() {
        return Ok(false);
    }
    let (mut fa, mut fb) = (File::open(a)?, File::open(b)?);
    let (mut ba, mut bb) = (vec![0u8; 64 * 1024], vec![0u8; 64 * 1024]);
    loop {
        let n = fa.read(&mut ba)?;
        if n == 0 {
            return Ok(true);
        }
        fb.read_exact(&mut bb[..n])?;
        if ba[..n] != bb[..n] {
            return Ok(false);
        }
    }
}

/// Moves a finished download into the library folder. The same book received twice is stored once;
/// a different file with the same name becomes "Name (1).ext".
fn place(dir: &Path, part: &Path, name: &str) -> io::Result<PathBuf> {
    let target = dir.join(name);
    if !target.exists() {
        fs::rename(part, &target)?;
        return Ok(target);
    }
    if same_content(&target, part)? {
        let _ = fs::remove_file(part);
        return Ok(target);
    }
    let (stem, ext) = match name.rsplit_once('.') {
        Some((s, e)) => (s.to_string(), format!(".{}", e)),
        None => (name.to_string(), String::new()),
    };
    for i in 1..1000 {
        let cand = dir.join(format!("{} ({}){}", stem, i, ext));
        if !cand.exists() {
            fs::rename(part, &cand)?;
            return Ok(cand);
        }
        if same_content(&cand, part)? {
            let _ = fs::remove_file(part);
            return Ok(cand);
        }
    }
    Err(io::Error::new(io::ErrorKind::Other, "too many files with this name"))
}

/// Writes `len` bytes (the first ones already in `rest`, the others read from `s`) to a temporary file in `dir`.
fn receive_body(s: &mut TcpStream, rest: Vec<u8>, len: u64, dir: &Path, ext: &str) -> Result<PathBuf, String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let part = dir.join(format!(".notia-{}-{}.part", nanos, PART.fetch_add(1, Ordering::SeqCst)));
    let result = (|| -> Result<(), String> {
        let mut f = File::create(&part).map_err(|e| e.to_string())?;
        let mut got: u64 = 0;
        let first = &rest[..rest.len().min(len as usize)];
        f.write_all(first).map_err(|e| e.to_string())?;
        got += first.len() as u64;
        let mut buf = vec![0u8; 64 * 1024];
        while got < len {
            let want = ((len - got) as usize).min(buf.len());
            let n = s.read(&mut buf[..want]).map_err(|e| format!("E_NET:{e}"))?;
            if n == 0 {
                return Err(format!("E_NET:the other device stopped before the end ({} of {} bytes)", got, len));
            }
            f.write_all(&buf[..n]).map_err(|e| e.to_string())?;
            got += n as u64;
        }
        f.flush().map_err(|e| e.to_string())?;
        Ok(())
    })();
    if let Err(e) = result {
        let _ = fs::remove_file(&part);
        return Err(e);
    }
    let mut head = vec![0u8; 1100];
    let n = File::open(&part).and_then(|mut f| f.read(&mut head)).unwrap_or(0);
    head.truncate(n);
    if !looks_valid(ext, &head) {
        let _ = fs::remove_file(&part);
        return Err(E_BAD.into());
    }
    Ok(part)
}

/// Accept loop on its own thread; every connection gets a thread. Ends when `stop()` is called or a newer session starts.
fn run<F: Fn(TcpStream) + Send + Sync + 'static>(listener: TcpListener, my: u64, f: F) {
    let f = Arc::new(f);
    thread::spawn(move || {
        while GEN.load(Ordering::SeqCst) == my {
            match listener.accept() {
                Ok((s, _)) => {
                    let f = f.clone();
                    thread::spawn(move || {
                        let _ = s.set_nonblocking(false);
                        f(s)
                    });
                }
                Err(_) => thread::sleep(Duration::from_millis(100)),
            }
        }
    });
}

fn bind() -> Result<(TcpListener, u16), String> {
    let l = TcpListener::bind("0.0.0.0:0").map_err(|e| e.to_string())?;
    l.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = l.local_addr().map_err(|e| e.to_string())?.port();
    Ok((l, port))
}

fn request_line(head: &str) -> (String, String) {
    let mut it = head.lines().next().unwrap_or("").split_whitespace();
    let m = it.next().unwrap_or("").to_string();
    let p = it.next().unwrap_or("").split('?').next().unwrap_or("").to_string();
    (m, p)
}

// ---------------------------------------------------------------- sender

struct OfferJob {
    path: PathBuf,
    name: String,
    token: String,
    on_served: Arc<dyn Fn(String) + Send + Sync>,
}

/// Starts serving one file. Returns (port, file name shown to the receiver, size).
pub fn start_offer(path: &Path, token: &str, on_served: Arc<dyn Fn(String) + Send + Sync>) -> Result<(u16, String, u64), String> {
    if !valid_token(token) {
        return Err("Invalid one-time sharing token".into());
    }
    let fname = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    if !SEND_EXT.contains(&ext_of(&fname).as_str()) {
        return Err("File type not allowed".into());
    }
    let meta = fs::metadata(path).map_err(|e| e.to_string())?;
    if !meta.is_file() {
        return Err("Not a file".into());
    }
    if meta.len() == 0 {
        return Err("This file is empty".into());
    }
    if meta.len() > MAX_BOOK {
        return Err("This file is too large (150 MB maximum)".into());
    }
    let name = safe_name(&fname);
    let (listener, port) = bind()?;
    let my = GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let job = Arc::new(OfferJob { path: path.to_path_buf(), name: name.clone(), token: token.to_string(), on_served });
    run(listener, my, move |s| serve_offer(s, &job));
    Ok((port, name, meta.len()))
}

fn serve_offer(mut s: TcpStream, job: &OfferJob) {
    let _ = s.set_read_timeout(Some(Duration::from_secs(10)));
    let _ = s.set_write_timeout(Some(Duration::from_secs(30)));
    let Some((head, _)) = read_head(&mut s) else { return };
    let (method, path) = request_line(&head);
    if method != "GET" {
        return reply(&mut s, 405, "Method Not Allowed", "{\"ok\":false}");
    }
    let Some(what) = path.strip_prefix(&format!("/{}/", job.token)) else {
        return reply(&mut s, 404, "Not Found", "{\"ok\":false}");
    };
    let Ok(mut f) = File::open(&job.path) else {
        return reply(&mut s, 404, "Not Found", "{\"ok\":false,\"error\":\"missing\"}");
    };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    match what {
        "info" => reply(&mut s, 200, "OK", &format!("{{\"v\":1,\"name\":{},\"size\":{}}}", json_str(&job.name), len)),
        "book" => {
            let ascii: String = job.name.chars().map(|c| if c.is_ascii() && c != '"' && c != '\\' && !c.is_control() { c } else { '_' }).collect();
            let h = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {}\r\nContent-Disposition: attachment; filename=\"{}\"; filename*=UTF-8''{}\r\nX-Notia-Name: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",
                len,
                ascii,
                pct_encode(&job.name),
                pct_encode(&job.name)
            );
            if s.write_all(h.as_bytes()).is_err() {
                return;
            }
            let sent = io::copy(&mut (&mut f).take(len), &mut s);
            let _ = s.flush();
            if matches!(sent, Ok(n) if n == len) {
                (job.on_served)(job.name.clone());
            }
        }
        _ => reply(&mut s, 404, "Not Found", "{\"ok\":false}"),
    }
}

// ---------------------------------------------------------------- receiver (phone -> this computer)

struct InboxJob {
    dir: PathBuf,
    token: String,
    on_received: Arc<dyn Fn(PathBuf, String) + Send + Sync>,
}

/// Waits for a book POSTed to /<token>/book-inbox and stores it in `dir`. Returns the port.
pub fn start_inbox(dir: &Path, token: &str, on_received: Arc<dyn Fn(PathBuf, String) + Send + Sync>) -> Result<u16, String> {
    if !valid_token(token) {
        return Err("Invalid one-time sharing token".into());
    }
    let (listener, port) = bind()?;
    let my = GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let job = Arc::new(InboxJob { dir: dir.to_path_buf(), token: token.to_string(), on_received });
    run(listener, my, move |s| serve_inbox(s, &job));
    Ok(port)
}

/// Answers a refused upload, then lets the sender finish sending (bounded: 10 s, at most MAX_BOOK bytes) before the socket closes.
/// Closing with unread data resets the connection, and the sender would never see the answer (it would report "unreachable").
fn refuse(s: &mut TcpStream, status: u16, reason: &str, body: &str, announced: Option<u64>, already: usize) {
    reply(s, status, reason, body);
    let Some(len) = announced else { return };
    let _ = s.set_read_timeout(Some(Duration::from_secs(3)));
    let deadline = std::time::Instant::now() + Duration::from_secs(10);
    let mut left = len.saturating_sub(already as u64).min(MAX_BOOK);
    let mut buf = vec![0u8; 64 * 1024];
    while left > 0 && std::time::Instant::now() < deadline {
        let want = (left as usize).min(buf.len());
        match s.read(&mut buf[..want]) {
            Ok(0) | Err(_) => break,
            Ok(n) => left -= n as u64,
        }
    }
}

fn serve_inbox(mut s: TcpStream, job: &InboxJob) {
    let _ = s.set_read_timeout(Some(Duration::from_secs(15)));
    let _ = s.set_write_timeout(Some(Duration::from_secs(15)));
    let Some((head, rest)) = read_head(&mut s) else { return };
    let (method, path) = request_line(&head);
    let announced = header(&head, "content-length").and_then(|v| v.parse::<u64>().ok());
    if method != "POST" || path != format!("/{}/book-inbox", job.token) {
        return refuse(&mut s, 404, "Not Found", "{\"ok\":false}", announced, rest.len());
    }
    let name = safe_name(&pct_decode(header(&head, "x-notia-name").unwrap_or("")));
    let ext = ext_of(&name);
    if !OPEN_EXT.contains(&ext.as_str()) {
        return refuse(&mut s, 415, "Unsupported Media Type", "{\"ok\":false,\"error\":\"type\"}", announced, rest.len());
    }
    let Some(len) = announced else {
        return reply(&mut s, 411, "Length Required", "{\"ok\":false}");
    };
    if len == 0 {
        return reply(&mut s, 400, "Bad Request", "{\"ok\":false}");
    }
    if len > MAX_BOOK {
        return refuse(&mut s, 413, "Payload Too Large", "{\"ok\":false,\"error\":\"big\"}", announced, rest.len());
    }
    if header(&head, "expect").map(|v| v.eq_ignore_ascii_case("100-continue")).unwrap_or(false) {
        let _ = s.write_all(b"HTTP/1.1 100 Continue\r\n\r\n");
    }
    let part = match receive_body(&mut s, rest, len, &job.dir, &ext) {
        Ok(p) => p,
        Err(_) => return reply(&mut s, 400, "Bad Request", "{\"ok\":false,\"error\":\"damaged\"}"),
    };
    match place(&job.dir, &part, &name) {
        Ok(final_path) => {
            reply(&mut s, 200, "OK", "{\"ok\":true}");
            (job.on_received)(final_path, name);
        }
        Err(_) => {
            let _ = fs::remove_file(&part);
            reply(&mut s, 500, "Internal Server Error", "{\"ok\":false}");
        }
    }
}

// ---------------------------------------------------------------- client (this computer pulls a book from another device)

struct Target {
    ip: Ipv4Addr,
    port: u16,
    token: String,
}

/// Addresses on a local network only: private ranges, link-local and the 100.64/10 range used by some hotspots and VPN meshes.
/// (Loopback is accepted in debug builds, for tests.)
fn lan_ok(ip: Ipv4Addr) -> bool {
    let o = ip.octets();
    ip.is_private() || ip.is_link_local() || (o[0] == 100 && (64..=127).contains(&o[1])) || (cfg!(debug_assertions) && ip.is_loopback())
}

fn parse_target(url: &str) -> Result<Target, String> {
    let rest = url.trim().strip_prefix("http://").ok_or_else(|| E_LINK.to_string())?;
    let (hostport, path) = rest.split_once('/').ok_or_else(|| E_LINK.to_string())?;
    let (host, port) = match hostport.rsplit_once(':') {
        Some((h, p)) => (h, p.parse::<u16>().map_err(|_| E_LINK.to_string())?),
        None => (hostport, 80),
    };
    let ip: Ipv4Addr = host.parse().map_err(|_| E_LINK.to_string())?;
    if !lan_ok(ip) {
        return Err(E_LAN.into());
    }
    let mut seg = path.split('/').filter(|x| !x.is_empty());
    let token = seg.next().ok_or_else(|| E_LINK.to_string())?;
    if !valid_token(token) {
        return Err(E_LINK.into());
    }
    match seg.next() {
        Some("book") | Some("info") | None => {}
        _ => return Err(E_LINK.into()),
    }
    Ok(Target { ip, port, token: token.to_string() })
}

fn get(t: &Target, what: &str, read_timeout: Duration) -> Result<(String, TcpStream, Vec<u8>), String> {
    let addr = SocketAddr::new(IpAddr::V4(t.ip), t.port);
    let mut s = TcpStream::connect_timeout(&addr, Duration::from_secs(8)).map_err(|e| format!("E_NET:{e}"))?;
    let _ = s.set_read_timeout(Some(read_timeout));
    let _ = s.set_write_timeout(Some(Duration::from_secs(8)));
    let req = format!(
        "GET /{}/{} HTTP/1.1\r\nHost: {}:{}\r\nUser-Agent: NotiaDesktop\r\nAccept: */*\r\nConnection: close\r\n\r\n",
        t.token, what, t.ip, t.port
    );
    s.write_all(req.as_bytes()).map_err(|e| format!("E_NET:{e}"))?;
    let (head, rest) = read_head(&mut s).ok_or_else(|| "E_NET:no answer".to_string())?;
    let status: u16 = head.lines().next().and_then(|l| l.split_whitespace().nth(1)).and_then(|c| c.parse().ok()).unwrap_or(0);
    match status {
        200 => Ok((head, s, rest)),
        404 => Err(E_GONE.into()),
        n => Err(format!("E_HTTP:{n}")),
    }
}

/// Asks the other device what it offers. Returns its JSON answer: {"v":1,"name":"...","size":N}.
pub fn probe(url: &str) -> Result<String, String> {
    let t = parse_target(url)?;
    let (head, mut s, mut body) = get(&t, "info", Duration::from_secs(10))?;
    let want = header(&head, "content-length").and_then(|v| v.parse::<usize>().ok()).unwrap_or(0);
    if want == 0 || want > 64 * 1024 {
        return Err(E_BAD.into());
    }
    let mut tmp = [0u8; 4096];
    while body.len() < want {
        let n = s.read(&mut tmp).map_err(|e| format!("E_NET:{e}"))?;
        if n == 0 {
            break;
        }
        body.extend_from_slice(&tmp[..n]);
    }
    body.truncate(want);
    String::from_utf8(body).map_err(|_| E_BAD.to_string())
}

/// Downloads the offered book into `dir`. Returns (path, file name).
pub fn fetch(url: &str, dir: &Path) -> Result<(PathBuf, String), String> {
    let t = parse_target(url)?;
    let (head, mut s, rest) = get(&t, "book", Duration::from_secs(30))?;
    let len = header(&head, "content-length").and_then(|v| v.parse::<u64>().ok()).ok_or_else(|| E_BAD.to_string())?;
    if len == 0 {
        return Err(E_BAD.into());
    }
    if len > MAX_BOOK {
        return Err(E_BIG.into());
    }
    let raw = header(&head, "x-notia-name")
        .map(pct_decode)
        .or_else(|| {
            let cd = header(&head, "content-disposition")?;
            let i = cd.find("filename*=UTF-8''")?;
            Some(pct_decode(cd[i + 17..].split(';').next().unwrap_or("").trim()))
        })
        .unwrap_or_default();
    let name = safe_name(&raw);
    let ext = ext_of(&name);
    if !OPEN_EXT.contains(&ext.as_str()) {
        return Err(E_TYPE.into());
    }
    let part = receive_body(&mut s, rest, len, dir, &ext)?;
    let path = place(dir, &part, &name).map_err(|e| {
        let _ = fs::remove_file(&part);
        e.to_string()
    })?;
    Ok((path, name))
}

/// Deletes a received file, but only inside the library folder (used when the person cancels after a book arrived).
pub fn discard(dir: &Path, path: &Path) -> Result<(), String> {
    let d = dir.canonicalize().map_err(|e| e.to_string())?;
    let p = path.canonicalize().map_err(|e| e.to_string())?;
    if !p.starts_with(&d) || !p.is_file() {
        return Err("Not allowed".into());
    }
    fs::remove_file(p).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;
    use std::sync::Mutex;

    fn tmp(tag: &str) -> PathBuf {
        let n = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let p = std::env::temp_dir().join(format!("notia-bx-{}-{}-{}", tag, std::process::id(), n));
        fs::create_dir_all(&p).unwrap();
        p
    }

    fn pdf(size: usize) -> Vec<u8> {
        let mut v = b"%PDF-1.4\n".to_vec();
        let mut x: u32 = 12345;
        while v.len() < size {
            x = x.wrapping_mul(1664525).wrapping_add(1013904223);
            v.push((x >> 24) as u8);
        }
        v
    }

    fn post(port: u16, token: &str, name: &str, body: &[u8], declared: Option<usize>) -> u16 {
        let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
        let req = format!(
            "POST /{}/book-inbox HTTP/1.1\r\nHost: x\r\nX-Notia-Name: {}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            token,
            pct_encode(name),
            declared.unwrap_or(body.len())
        );
        s.write_all(req.as_bytes()).unwrap();
        // send the body in a separate write, after a pause, so the head and the body never arrive together
        thread::sleep(Duration::from_millis(30));
        let _ = s.write_all(body);
        let mut out = String::new();
        let _ = s.read_to_string(&mut out);
        out.split_whitespace().nth(1).and_then(|c| c.parse().ok()).unwrap_or(0)
    }

    #[test]
    fn names() {
        assert_eq!(safe_name("a/b\\c.pdf"), "c.pdf");
        assert_eq!(safe_name("../../evil.epub"), "evil.epub");
        assert_eq!(safe_name("con.pdf"), "_con.pdf");
        assert_eq!(safe_name("LPT1.epub"), "_LPT1.epub");
        assert_eq!(safe_name("Livre: été?.epub"), "Livre_ été_.epub");
        assert_eq!(safe_name("   "), "book");
        assert_eq!(safe_name("..."), "book");
        let long = format!("{}.pdf", "x".repeat(400));
        let s = safe_name(&long);
        assert!(s.ends_with(".pdf") && s.chars().count() <= 120, "{}", s.len());
        let uni = "Cañón de Año Nuevo 日本語 +100% done.epub";
        assert_eq!(pct_decode(&pct_encode(uni)), uni);
        assert_eq!(pct_decode("100%"), "100%");
        assert_eq!(pct_decode("%zz%4"), "%zz%4");
        assert_eq!(pct_decode("a%20b+c"), "a b+c");
        assert!(valid_token("0123456789abcdef0123456789abcdef"));
        assert!(!valid_token("0123456789ABCDEF0123456789abcdef"));
        assert!(!valid_token("short"));
    }

    #[test]
    fn validity() {
        assert!(looks_valid("pdf", b"junk%PDF-1.7"));
        assert!(!looks_valid("pdf", b"<html>"));
        assert!(looks_valid("epub", b"PK\x03\x04abc"));
        assert!(!looks_valid("epub", b"%PDF"));
        let mut m = vec![0u8; 80];
        m[60..68].copy_from_slice(b"BOOKMOBI");
        assert!(looks_valid("mobi", &m));
        assert!(!looks_valid("mobi", &vec![0u8; 80]));
    }

    #[test]
    fn links() {
        let ok = "http://192.168.1.20:5000/0123456789abcdef0123456789abcdef/book";
        assert!(parse_target(ok).is_ok());
        assert!(parse_target(&format!("  {}  ", ok)).is_ok());
        assert!(parse_target("http://192.168.1.20:5000/0123456789abcdef0123456789abcdef/").is_ok());
        assert_eq!(parse_target("http://8.8.8.8:5000/0123456789abcdef0123456789abcdef/book").err().unwrap(), E_LAN);
        assert_eq!(parse_target("https://192.168.1.20/0123456789abcdef0123456789abcdef/book").err().unwrap(), E_LINK);
        assert_eq!(parse_target("http://192.168.1.20:5000/nottoken/book").err().unwrap(), E_LINK);
        assert_eq!(parse_target("http://192.168.1.20:5000/0123456789abcdef0123456789abcdef/notes").err().unwrap(), E_LINK);
        assert_eq!(parse_target("http://phone.local:5000/0123456789abcdef0123456789abcdef/book").err().unwrap(), E_LINK);
        assert!(parse_target("http://100.101.1.1:5000/0123456789abcdef0123456789abcdef/book").is_ok());
        assert!(parse_target("http://172.16.0.5:5000/0123456789abcdef0123456789abcdef/book").is_ok());
        assert_eq!(parse_target("http://172.32.0.5:5000/0123456789abcdef0123456789abcdef/book").err().unwrap(), E_LAN);
    }

    // One test for everything that starts a server: they share the "one active session" switch.
    #[test]
    fn transfer_end_to_end() {
        static LOCK: Mutex<()> = Mutex::new(());
        let _g = LOCK.lock().unwrap();
        let token = "0123456789abcdef0123456789abcdef";

        // ---- desktop -> other device (offer) and back in through fetch()
        let src = tmp("src");
        let data = pdf(5 * 1024 * 1024 + 123);
        let file = src.join("Café été 100%.pdf");
        fs::write(&file, &data).unwrap();
        let served = Arc::new(AtomicUsize::new(0));
        let s2 = served.clone();
        let (port, name, size) = start_offer(&file, token, Arc::new(move |_n| { s2.fetch_add(1, Ordering::SeqCst); })).unwrap();
        assert_eq!(name, "Café été 100%.pdf");
        assert_eq!(size, data.len() as u64);
        let base = format!("http://127.0.0.1:{}/{}/book", port, token);

        let info = probe(&base).unwrap();
        assert!(info.contains("\"v\":1") && info.contains("Café été 100%.pdf") && info.contains(&data.len().to_string()), "{}", info);

        let lib = tmp("lib");
        let (p1, n1) = fetch(&base, &lib).unwrap();
        assert_eq!(n1, "Café été 100%.pdf");
        assert_eq!(fs::read(&p1).unwrap(), data);
        let (p2, _) = fetch(&base, &lib).unwrap();
        assert_eq!(p1, p2, "the same book is stored once");
        assert_eq!(fs::read_dir(&lib).unwrap().count(), 1, "no leftovers (.part) in the library folder");
        thread::sleep(Duration::from_millis(100));
        assert_eq!(served.load(Ordering::SeqCst), 2);

        // a different file with the same name does not overwrite
        let mut other = data.clone();
        other[100] ^= 0xFF;
        fs::write(&file, &other).unwrap();
        let (p3, _) = fetch(&base, &lib).unwrap();
        assert_ne!(p1, p3);
        assert!(p3.file_name().unwrap().to_string_lossy().contains("(1)"));
        assert_eq!(fs::read(&p1).unwrap(), data);

        // wrong token, wrong host class, wrong route
        let bad = format!("http://127.0.0.1:{}/ffffffffffffffffffffffffffffffff/book", port);
        assert_eq!(fetch(&bad, &lib).err().unwrap(), E_GONE);
        let mut raw = TcpStream::connect(("127.0.0.1", port)).unwrap();
        raw.write_all(format!("POST /{}/book HTTP/1.1\r\nHost: x\r\n\r\n", token).as_bytes()).unwrap();
        let mut out = String::new();
        let _ = raw.read_to_string(&mut out);
        assert!(out.contains(" 405 "), "{}", out);

        // a type the desktop cannot open is refused before the download
        let docx = src.join("notes.docx");
        let mut z = b"PK\x03\x04".to_vec();
        z.extend_from_slice(&[0u8; 200]);
        fs::write(&docx, &z).unwrap();
        let (port2, _, _) = start_offer(&docx, token, Arc::new(|_| {})).unwrap();
        assert_eq!(fetch(&format!("http://127.0.0.1:{}/{}/book", port2, token), &lib).err().unwrap(), E_TYPE);
        // ... and nothing is served on the old port any more (a new session replaced it)
        thread::sleep(Duration::from_millis(400));
        assert!(TcpStream::connect(("127.0.0.1", port)).is_err(), "old session still listening");
        // sender-side refusals
        assert!(start_offer(&src.join("missing.pdf"), token, Arc::new(|_| {})).is_err());
        assert!(start_offer(&src.join("x.exe"), token, Arc::new(|_| {})).is_err());
        assert!(start_offer(&file, "not-a-token", Arc::new(|_| {})).is_err());

        // ---- other device -> desktop (inbox)
        let inbox = tmp("inbox");
        let got: Arc<Mutex<Vec<(PathBuf, String)>>> = Arc::new(Mutex::new(vec![]));
        let g2 = got.clone();
        let port3 = start_inbox(&inbox, token, Arc::new(move |p, n| g2.lock().unwrap().push((p, n)))).unwrap();
        let book = pdf(3 * 1024 * 1024 + 7);
        assert_eq!(post(port3, token, "Mon livre.pdf", &book, None), 200);
        thread::sleep(Duration::from_millis(100));
        {
            let v = got.lock().unwrap();
            assert_eq!(v.len(), 1);
            assert_eq!(v[0].1, "Mon livre.pdf");
            assert_eq!(fs::read(&v[0].0).unwrap(), book);
        }
        assert_eq!(post(port3, token, "Mon livre.pdf", &book, None), 200);
        thread::sleep(Duration::from_millis(100));
        {
            let v = got.lock().unwrap();
            assert_eq!(v.len(), 2);
            assert_eq!(v[0].0, v[1].0, "same book received twice is stored once");
        }
        // refusals leave nothing behind
        assert_eq!(post(port3, token, "x.docx", b"PK\x03\x04....", None), 415);
        assert_eq!(post(port3, token, "x.exe", b"MZ", None), 415);
        assert_eq!(post(port3, token, "fake.pdf", b"<html>not a pdf, just text pretending</html>", None), 400);
        assert_eq!(post(port3, token, "short.pdf", b"%PDF-1.4 only a little", Some(500)), 400, "stopped before the end");
        assert_eq!(post(port3, token, "big.pdf", b"", Some((MAX_BOOK + 1) as usize)), 413);
        assert_eq!(post(port3, "ffffffffffffffffffffffffffffffff", "a.pdf", &book, None), 404);
        assert_eq!(post(port3, "ffffffffffffffffffffffffffffffff", "a.pdf", &pdf(20 * 1024 * 1024), None), 404, "a big refused upload still receives the answer");
        assert_eq!(post(port3, token, "big.docx", &pdf(20 * 1024 * 1024), None), 415, "a big refused upload still receives the answer (type)");
        assert_eq!(post(port3, token, "../../escape.pdf", &pdf(2000), None), 200);
        thread::sleep(Duration::from_millis(100));
        let names: Vec<String> = fs::read_dir(&inbox).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().into_owned()).collect();
        assert!(names.iter().all(|n| !n.ends_with(".part")), "{:?}", names);
        assert!(names.contains(&"escape.pdf".to_string()) && names.contains(&"Mon livre.pdf".to_string()), "{:?}", names);
        assert_eq!(names.len(), 2, "{:?}", names);
        assert!(!inbox.parent().unwrap().join("escape.pdf").exists());

        // discard only works inside the library folder
        let victim = inbox.join("escape.pdf");
        assert!(discard(&src, &victim).is_err());
        assert!(victim.exists());
        assert!(discard(&inbox, &victim).is_ok());
        assert!(!victim.exists());
        assert!(discard(&inbox, &inbox.join("..").join("nothing.pdf")).is_err());

        stop();
        thread::sleep(Duration::from_millis(400));
        assert!(TcpStream::connect(("127.0.0.1", port3)).is_err(), "server still listening after stop()");
        for d in [src, lib, inbox] { let _ = fs::remove_dir_all(d); }
    }
}
