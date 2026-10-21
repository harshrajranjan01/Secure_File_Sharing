
import { useMemo, useRef, useState } from "react";
import "./App.css";

const initialFiles = [
  { id: 1, name: "Project_Proposal.pdf", type: "PDF", category: "Documents", size: "2.4 MB", bytes: 2516582, modified: "Oct 20, 2026", color: "red", shared: true },
  { id: 2, name: "Brand_Assets.zip", type: "ZIP", category: "Archives", size: "18.6 MB", bytes: 19503513, modified: "Oct 19, 2026", color: "purple", shared: false },
  { id: 3, name: "Q4_Financial_Report.xlsx", type: "XLSX", category: "Documents", size: "856 KB", bytes: 876544, modified: "Oct 18, 2026", color: "green", shared: true },
  { id: 4, name: "Product_Demo.mp4", type: "MP4", category: "Videos", size: "124 MB", bytes: 130023424, modified: "Oct 17, 2026", color: "blue", shared: false },
  { id: 5, name: "Team_Photo.png", type: "PNG", category: "Images", size: "3.2 MB", bytes: 3355443, modified: "Oct 16, 2026", color: "orange", shared: false },
  { id: 6, name: "API_Documentation.pdf", type: "PDF", category: "Documents", size: "1.1 MB", bytes: 1153434, modified: "Oct 15, 2026", color: "red", shared: true },
];

const categories = [
  { name: "All files", icon: "▦" },
  { name: "Documents", icon: "▤" },
  { name: "Images", icon: "▧" },
  { name: "Videos", icon: "▷" },
  { name: "Archives", icon: "▣" },
];

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function FileIcon({ file }) {
  const symbols = { PDF: "PDF", ZIP: "ZIP", XLSX: "XLS", MP4: "▶", PNG: "IMG" };
  return <div className={`file-icon ${file.color}`}>{symbols[file.type] || "FILE"}</div>;
}

function App() {
  const [files, setFiles] = useState(initialFiles);
  const [activeNav, setActiveNav] = useState("My files");
  const [activeCategory, setActiveCategory] = useState("All files");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");
  const [shareFile, setShareFile] = useState(null);
  const [notice, setNotice] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef(null);

  const usedBytes = files.reduce((total, file) => total + file.bytes, 0);
  const storageLimit = 5 * 1024 ** 3;
  const usedPercent = Math.min((usedBytes / storageLimit) * 100, 100);

  const visibleFiles = useMemo(() => {
    return files.filter((file) => {
      const matchesSearch = file.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = activeCategory === "All files" || file.category === activeCategory;
      const matchesNav =
        activeNav !== "Shared with me" ||
        file.shared;
      return matchesSearch && matchesCategory && matchesNav;
    });
  }, [files, search, activeCategory, activeNav]);

  function showNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  }

  function handleUpload(event) {
    const selected = Array.from(event.target.files || []);
    if (!selected.length) return;

    setUploading(true);
    const added = selected.map((file, index) => ({
      id: Date.now() + index,
      name: file.name,
      type: file.name.split(".").pop().toUpperCase().slice(0, 5),
      category: file.type.startsWith("image/")
        ? "Images"
        : file.type.startsWith("video/")
          ? "Videos"
          : /\.(zip|rar|7z|tar|gz)$/i.test(file.name)
            ? "Archives"
            : "Documents",
      size: formatSize(file.size),
      bytes: file.size,
      modified: new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }),
      color: file.type.startsWith("image/") ? "orange" : file.type.startsWith("video/") ? "blue" : /\.(zip|rar|7z|tar|gz)$/i.test(file.name) ? "purple" : "red",
      shared: false,
      localFile: file,
    }));

    setFiles((current) => [...added, ...current]);
    setUploading(false);
    setActiveNav("My files");
    setActiveCategory("All files");
    showNotice(`${selected.length} file${selected.length > 1 ? "s" : ""} added to the demo`);
    event.target.value = "";
  }

  function downloadFile(file) {
    if (!file.localFile) {
      showNotice("Demo file only — connect FastAPI to download real files.");
      return;
    }
    const url = URL.createObjectURL(file.localFile);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    URL.revokeObjectURL(url);
    showNotice("Download started");
  }

  function createDemoLink(file) {
    const link = `${window.location.origin}/share/demo-${file.id}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link)
        .then(() => showNotice("Demo link copied"))
        .catch(() => showNotice(`Demo link: ${link}`));
    } else {
      showNotice(`Demo link: ${link}`);
    }
    setShareFile(null);
  }

  function deleteFile(file) {
    setFiles((current) => current.filter((item) => item.id !== file.id));
    showNotice(`${file.name} removed from the demo`);
  }

  const isSharedView = activeNav === "Shared with me";

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><span>◈</span></div>
          <span>Vault<span className="brand-light">Share</span></span>
          <button className="mobile-close icon-button" onClick={() => setMobileMenu(false)} aria-label="Close menu">×</button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <button className={`nav-item ${activeNav === "My files" ? "active" : ""}`} onClick={() => { setActiveNav("My files"); setMobileMenu(false); }}>
          <span className="nav-icon">▦</span><span>My files</span><span className="nav-count">{files.length}</span>
        </button>
        <button className={`nav-item ${activeNav === "Shared with me" ? "active" : ""}`} onClick={() => { setActiveNav("Shared with me"); setMobileMenu(false); }}>
          <span className="nav-icon">⇄</span><span>Shared with me</span>
        </button>
        <button className={`nav-item ${activeNav === "Recent" ? "active" : ""}`} onClick={() => { setActiveNav("Recent"); setMobileMenu(false); setActiveCategory("All files"); }}>
          <span className="nav-icon">◷</span><span>Recent</span>
        </button>

        <div className="sidebar-divider" />
        <div className="workspace-label">FILE TYPES</div>
        {categories.map((category) => (
          <button
            key={category.name}
            className={`nav-item category-item ${activeCategory === category.name && activeNav !== "Shared with me" ? "category-active" : ""}`}
            onClick={() => { setActiveCategory(category.name); setActiveNav("My files"); setMobileMenu(false); }}
          >
            <span className="nav-icon">{category.icon}</span><span>{category.name}</span>
          </button>
        ))}

        <div className="sidebar-spacer" />
        <div className="storage-card">
          <div className="storage-card-heading"><span className="storage-mini-icon">▤</span><span>Storage</span></div>
          <div className="storage-numbers"><strong>{formatSize(usedBytes)}</strong><span> of 5 GB</span></div>
          <div className="storage-track"><div className="storage-fill" style={{ width: `${usedPercent}%` }} /></div>
          <p>{Math.max(0, 5 - usedBytes / 1024 ** 3).toFixed(1)} GB available</p>
          <span className="demo-label">DEMO STORAGE</span>
        </div>
        <button className="profile-button" onClick={() => showNotice("Account settings will be added later.")}>
          <div className="avatar">JD</div>
          <div className="profile-copy"><strong>Jordan Davis</strong><span>Free workspace</span></div>
          <span className="profile-menu">···</span>
        </button>
      </aside>

      {mobileMenu && <button className="mobile-backdrop" onClick={() => setMobileMenu(false)} aria-label="Close navigation" />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileMenu(true)} aria-label="Open menu">☰</button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activeNav}</strong></div>
          <div className="topbar-actions">
            <div className="secure-status"><span className="status-dot" /> Secure workspace</div>
            <button className="help-button" onClick={() => showNotice("Help and documentation will be available here.")}>? <span>Help</span></button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> YOUR PRIVATE WORKSPACE</div>
              <h1>{isSharedView ? "Shared with me" : activeNav === "Recent" ? "Recent activity" : "Your files, secured."}</h1>
              <p className="page-subtitle">{isSharedView ? "Files shared with you will appear here." : "Everything you need, organized in one secure place."}</p>
            </div>
            <button className="primary-button" onClick={() => uploadRef.current?.click()} disabled={uploading}>
              <span className="upload-symbol">↑</span>{uploading ? "Adding..." : "Upload files"}
            </button>
            <input ref={uploadRef} className="hidden-input" type="file" multiple onChange={handleUpload} />
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon files-stat">▦</span><span className="stat-caption">IN YOUR WORKSPACE</span></div>
              <div className="stat-value">{files.length}<span className="stat-unit"> files</span></div>
              <div className="stat-foot"><span className="tiny-status-dot" /> All your files in one place</div>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon storage-stat">▤</span><span className="stat-caption">STORAGE USED</span></div>
              <div className="stat-value">{formatSize(usedBytes)}</div>
              <div className="mini-progress"><span style={{ width: `${usedPercent}%` }} /></div>
              <div className="stat-foot">{usedPercent.toFixed(1)}% of 5 GB used</div>
            </div>
            <div className="stat-card">
              <div className="stat-top"><span className="stat-icon shared-stat">⇄</span><span className="stat-caption">SHARING</span></div>
              <div className="stat-value">{files.filter((file) => file.shared).length}<span className="stat-unit"> files</span></div>
              <div className="stat-foot"> <span className="share-status-pill">LINKS DEMO</span> Sharing API not connected</div>
            </div>
          </section>

          <section className="files-section">
            <div className="section-heading">
              <div><h2>{isSharedView ? "Shared files" : activeNav === "Recent" ? "Recent files" : "All files"}</h2><p>Manage and organize your documents.</p></div>
              <div className="view-toggle">
                <button className={view === "list" ? "selected" : ""} onClick={() => setView("list")} aria-label="List view">☷</button>
                <button className={view === "grid" ? "selected" : ""} onClick={() => setView("grid")} aria-label="Grid view">▦</button>
              </div>
            </div>

            <div className="file-toolbar">
              <label className="search-box">
                <span className="search-icon">⌕</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your files..." />
                {search && <button className="clear-search" onClick={() => setSearch("")} aria-label="Clear search">×</button>}
              </label>
              <button className="filter-button" onClick={() => { setActiveCategory("All files"); setActiveNav("My files"); setSearch(""); }}><span>☷</span> Reset filters</button>
            </div>

            <div className="category-chips">
              {categories.map((category) => (
                <button key={category.name} className={`category-chip ${activeCategory === category.name ? "chip-active" : ""}`} onClick={() => { setActiveCategory(category.name); if (activeNav === "Shared with me") setActiveNav("My files"); }}>
                  {category.icon} {category.name}
                </button>
              ))}
            </div>

            {view === "list" ? (
              <div className="file-table-wrap">
                <table className="file-table">
                  <thead><tr><th>NAME</th><th>FILE SIZE</th><th>LAST MODIFIED</th><th>ACCESS</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {visibleFiles.map((file) => (
                      <tr key={file.id}>
                        <td><div className="file-name-cell"><FileIcon file={file} /><div className="file-name-copy"><strong>{file.name}</strong><span>{file.category}</span></div></div></td>
                        <td className="file-size">{file.size}</td>
                        <td className="file-date">{file.modified}</td>
                        <td><span className={`access-pill ${file.shared ? "access-shared" : "access-private"}`}><span />{file.shared ? "Shared" : "Private"}</span></td>
                        <td><div className="row-actions">
                          <button onClick={() => downloadFile(file)} title="Download" aria-label={`Download ${file.name}`}>↓</button>
                          <button onClick={() => setShareFile(file)} title="Share" aria-label={`Share ${file.name}`}>↗</button>
                          <button onClick={() => deleteFile(file)} title="Remove demo file" aria-label={`Remove ${file.name}`}>···</button>
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visibleFiles.length === 0 && <div className="empty-state"><div>⌕</div><strong>No files found</strong><p>Try a different search or category.</p><button onClick={() => { setSearch(""); setActiveCategory("All files"); }}>Clear filters</button></div>}
                <div className="table-footer"><span>Showing <strong>{visibleFiles.length}</strong> of <strong>{files.length}</strong> files</span><span className="mock-indicator"><span /> Mock data</span></div>
              </div>
            ) : (
              <div className="file-grid">
                {visibleFiles.map((file) => (
                  <article className="file-grid-card" key={file.id}>
                    <div className="grid-card-top"><FileIcon file={file} /><span className={`access-pill ${file.shared ? "access-shared" : "access-private"}`}><span />{file.shared ? "Shared" : "Private"}</span></div>
                    <strong className="grid-file-name">{file.name}</strong><span className="grid-file-meta">{file.size} · {file.modified}</span>
                    <div className="grid-card-actions"><button onClick={() => downloadFile(file)}>↓ Download</button><button onClick={() => setShareFile(file)}>↗ Share</button></div>
                  </article>
                ))}
                {visibleFiles.length === 0 && <div className="empty-state"><strong>No files found</strong><p>Try changing your search or category.</p></div>}
              </div>
            )}
          </section>

          <footer className="page-footer"><span>◈ <strong>VaultShare</strong> <span className="footer-muted">· Secure file management</span></span><span><span className="footer-lock">♢</span> Your files. Your control.</span></footer>
        </div>
      </main>

      {shareFile && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShareFile(null); }}>
          <section className="share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
            <button className="modal-close" onClick={() => setShareFile(null)} aria-label="Close">×</button>
            <div className="modal-icon">↗</div>
            <div className="eyebrow modal-eyebrow">FILE SHARING</div>
            <h2 id="share-title">Share your file</h2>
            <p className="modal-description">Prepare a share link for <strong>{shareFile.name}</strong>.</p>
            <div className="demo-warning"><span>ⓘ</span><span>This is a UI preview. No secure link will be created until the FastAPI sharing endpoint is connected.</span></div>
            <div className="permission-label">LINK PERMISSION</div>
            <div className="permission-option"><span className="permission-icon">◉</span><span><strong>Can view and download</strong><small>Anyone with the link can access the file</small></span><span className="permission-check">✓</span></div>
            <div className="permission-label">LINK EXPIRATION</div>
            <div className="expiration-preview">7 days <span>⌄</span></div>
            <button className="primary-button modal-submit" onClick={() => createDemoLink(shareFile)}>Copy demo link <span>↗</span></button>
            <button className="cancel-button" onClick={() => setShareFile(null)}>Cancel</button>
          </section>
        </div>
      )}

      {notice && <div className="toast" role="status"><span>✓</span>{notice}</div>}
    </div>
  );
}

export default App;
