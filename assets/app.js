(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const base = document.querySelector('meta[name="fr-base"]').content;
  const defaultCategory = document.querySelector('meta[name="fr-category"]').content;
  const catalog = window.FOR_REFUGEES_CATALOG || { categories: [], images: [] };
  const categories = catalog.categories.map((category) => ({ ...category }));
  const images = catalog.images.map((image) => ({ ...image, src: base + image.src }));
  const objectUrls = new Set();
  const importedFiles = new Set();
  const canEditImages = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const reflectionObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.classList.toggle('reflection-visible', entry.isIntersecting));
  }, { threshold: 0.15 }) : null;
  let filtered = [], activeCategory = '', currentId = '', toastTimer, importInProgress = false, localId = 0;
  const navIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.5"/></svg>';
  const folderIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const titleFromFile = (name) => name.replace(/\.[^.]+$/, '').replace(/^\d+[\s._-]+/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || name;
  const screenshotStamp = (name) => {
    const match = String(name || '').match(/(\d{2})[- ](\d{2})[- ](\d{4})\D+(\d{2})[.](\d{2})[.](\d{2})/);
    if (!match) return null;
    const time = Date.UTC(+match[3], +match[2] - 1, +match[1], +match[4], +match[5], +match[6]);
    return Number.isNaN(time) ? null : time;
  };
  const isDeviceScreenshot = (name) => /screenshot/i.test(name || '');
  const captureTime = (image) => image.capturedAt ?? screenshotStamp(image.filename || image.title);
  const displayTitle = (image) => {
    if (image.customTitle) return image.customTitle;
    if (image.title && !isDeviceScreenshot(image.title)) return image.title;
    const ordered = images
      .filter((item) => isDeviceScreenshot(item.filename || item.title) && isDeviceScreenshot(item.title || item.filename))
      .sort((a, b) => (captureTime(a) ?? Infinity) - (captureTime(b) ?? Infinity) || String(a.filename || '').localeCompare(String(b.filename || '')));
    const index = ordered.findIndex((item) => item.id === image.id);
    return index >= 0 ? String(index + 1).padStart(2, '0') : image.title;
  };
  const slug = (name) => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'category';
  const categoryName = (id) => categories.find((category) => category.id === id)?.name || 'Uncategorized';
  const supported = (file) => /^image\/(png|jpeg|webp|gif|avif|bmp)$/i.test(file.type) || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name);

  document.querySelectorAll('[data-home]').forEach((link) => {
    link.href = '#all';
    link.addEventListener('click', (event) => { event.preventDefault(); $('search').value = ''; navigate(''); });
  });
  function toast(message) {
    clearTimeout(toastTimer); $('toast').textContent = message; $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5500);
  }
  function importStatus(message) {
    $('import-status').textContent = message;
    $('import-status').hidden = false;
  }
  function createLocalId() {
    let id;
    do { id = 'local-image-' + ++localId; } while (images.some((image) => image.id === id));
    return id;
  }
  function writeLocation(params, replace = false) {
    // A gallery still works when a local-file viewer blocks History API updates.
    try { history[replace ? 'replaceState' : 'pushState'](null, '', params.size ? '#' + params : '#all'); }
    catch { /* Sharing a fragment is optional; opening images is not. */ }
  }
  function navigate(category) {
    activeCategory = categories.some((item) => item.id === category) ? category : '';
    const params = new URLSearchParams();
    if (activeCategory) params.set('category', activeCategory);
    writeLocation(params);
    renderNav(); renderGallery();
  }
  function renderNav() {
    const nav = $('category-nav'); nav.replaceChildren();
    const makeLink = (id, name, count) => {
      const link = document.createElement('a');
      link.className = 'nav-link' + (activeCategory === id ? ' active' : '');
      link.href = id ? '#category=' + encodeURIComponent(id) : '#all';
      if (activeCategory === id) link.setAttribute('aria-current', 'page');
      link.innerHTML = id ? folderIcon : navIcon;
      const label = document.createElement('span'); label.className = 'nav-name'; label.textContent = name;
      const counter = document.createElement('span'); counter.className = 'nav-count'; counter.textContent = count;
      link.append(label, counter); link.addEventListener('click', (event) => { event.preventDefault(); navigate(id); }); nav.append(link);
    };
    makeLink('', 'All images', images.length);
    if (categories.length) {
      const heading = document.createElement('div'); heading.className = 'nav-category-heading'; heading.textContent = 'Categories'; nav.append(heading);
      categories.forEach((category) => makeLink(category.id, category.name, images.filter((image) => image.category === category.id).length));
    }
    $('category-note').hidden = categories.length > 0;
    $('total-images').textContent = images.length;
    $('total-categories').textContent = categories.length;
    const hasLocal = images.some((image) => image.local);
    $('clear-local').hidden = !hasLocal; $('local-notice').hidden = !hasLocal;
  }
  function renderGallery() {
    reflectionObserver?.disconnect();
    const term = $('search').value.trim().toLocaleLowerCase();
    filtered = images.filter((image) => (!activeCategory || image.category === activeCategory) && [image.title, image.filename, categoryName(image.category), image.description || ''].join(' ').toLocaleLowerCase().includes(term));
    if ($('sort').value === 'original') {
      filtered.sort((a, b) => {
        const at = captureTime(a), bt = captureTime(b);
        if (at != null && bt != null && at !== bt) return at - bt;
        if (at != null && bt == null) return -1;
        if (at == null && bt != null) return 1;
        return images.indexOf(a) - images.indexOf(b);
      });
    } else filtered.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }) * ($('sort').value === 'za' ? -1 : 1));
    $('gallery-title').textContent = activeCategory ? categoryName(activeCategory) : 'All images';
    $('result-count').textContent = images.length ? `${filtered.length} ${filtered.length === 1 ? 'image' : 'images'}${activeCategory ? ' in this category' : ' to explore'}` : 'Your image library starts here';
    $('empty-state').hidden = images.length > 0;
    $('no-results').hidden = !images.length || filtered.length > 0;
    const gallery = $('gallery'); gallery.replaceChildren();
    const fragment = document.createDocumentFragment();
    filtered.forEach((image, index) => {
      const shownTitle = displayTitle(image);
      const card = document.createElement('button'); card.className = 'image-card'; card.dataset.imageId = image.id; card.setAttribute('aria-label', 'Preview ' + shownTitle);
      card.style.setProperty('--reflection-delay', `${(index % 4) * 0.65}s`);
      const visual = document.createElement('div'); visual.className = 'card-image';
      const img = document.createElement('img'); img.src = image.src; img.alt = image.alt || shownTitle; img.loading = 'lazy'; img.decoding = 'async';
      img.addEventListener('error', () => { img.alt = 'Image could not be loaded: ' + shownTitle; });
      const veil = document.createElement('span'); veil.className = 'card-veil'; veil.setAttribute('aria-hidden', 'true');
      const view = document.createElement('span'); view.className = 'card-view'; view.setAttribute('aria-hidden', 'true'); view.textContent = 'View';
      visual.append(img, veil, view); const copy = document.createElement('div'); copy.className = 'card-copy';
      const label = document.createElement('span'); label.className = 'category-label'; label.textContent = categoryName(image.category);
      const title = document.createElement('h3'); title.textContent = shownTitle;
      copy.append(label, title);
      if (!isDeviceScreenshot(image.filename || image.title)) {
        const filename = document.createElement('p'); filename.textContent = image.filename || image.title;
        copy.append(filename);
      }
      card.append(visual, copy);
      card.addEventListener('click', () => showImage(image.id)); fragment.append(card);
    });
    gallery.append(fragment);
    gallery.querySelectorAll('.image-card').forEach((card) => reflectionObserver?.observe(card));
  }
  function setZoom(zoomed) {
    $('image-stage').classList.toggle('zoomed', zoomed);
    $('zoom-image').setAttribute('aria-pressed', String(zoomed));
    $('zoom-image').textContent = zoomed ? 'Fit image' : 'Zoom in';
    if (!zoomed) $('image-stage').scrollTo(0, 0);
  }
  function setPreviewDetails(visible) {
    if (!visible && $('preview-info').contains(document.activeElement)) $('toggle-details').focus();
    $('preview-dialog').classList.toggle('show-details', visible);
    $('toggle-details').setAttribute('aria-expanded', String(visible));
    $('toggle-details').textContent = visible ? 'Hide details' : 'Details';
  }
  function showImage(id, updateLocation = true) {
    const image = images.find((item) => item.id === id); if (!image) return;
    currentId = id; setZoom(false); setPreviewDetails(false);
    const shownTitle = displayTitle(image);
    $('preview-title').textContent = shownTitle; $('preview-category').textContent = categoryName(image.category);
    $('preview-description').textContent = image.description || '';
    const fileRow = $('preview-filename').parentElement;
    const hideFile = isDeviceScreenshot(image.filename || image.title);
    if (fileRow) fileRow.hidden = hideFile;
    if (!hideFile) $('preview-filename').textContent = image.filename || shownTitle;
    $('preview-dimensions').textContent = 'Loading…';
    const img = $('preview-image'); img.alt = image.alt || shownTitle;
    img.onload = () => { $('preview-dimensions').textContent = `${img.naturalWidth} × ${img.naturalHeight} px`; };
    img.onerror = () => { $('preview-dimensions').textContent = 'Image unavailable'; };
    img.src = image.src; $('open-original').href = image.src;
    const position = filtered.findIndex((item) => item.id === id);
    $('preview-position').textContent = position >= 0 ? `${position + 1} of ${filtered.length}` : 'Image preview';
    $('previous-image').disabled = position <= 0; $('next-image').disabled = position < 0 || position >= filtered.length - 1;
    hideImageEditors();
    if (!$('preview-dialog').open) {
      $('preview-dialog').showModal();
      document.body.style.overflow = 'hidden';
      document.documentElement.classList.add('preview-open');
      $('close-preview').focus();
    }
    if (updateLocation) {
      const params = new URLSearchParams(); if (activeCategory) params.set('category', activeCategory); params.set('image', id);
      writeLocation(params, true);
    }
  }
  function closePreview() {
    $('preview-dialog').close();
  }
  $('preview-dialog').addEventListener('close', () => {
    document.body.style.overflow = '';
    document.documentElement.classList.remove('preview-open');
    setPreviewDetails(false);
    const params = new URLSearchParams(location.hash.slice(1)); params.delete('image');
    writeLocation(params, true);
    $('gallery').querySelector(`[data-image-id="${CSS.escape(currentId)}"]`)?.focus();
  });
  function readLocation() {
    const params = new URLSearchParams(location.hash.slice(1));
    activeCategory = params.get('category') || (location.hash ? '' : defaultCategory);
    if (!categories.some((category) => category.id === activeCategory)) activeCategory = '';
    renderNav(); renderGallery();
    if (params.has('image')) showImage(params.get('image'), false);
    else if ($('preview-dialog').open) closePreview();
  }
  function moveImage(delta) { const position = filtered.findIndex((item) => item.id === currentId); if (filtered[position + delta]) showImage(filtered[position + delta].id); }
  $('close-preview').addEventListener('click', closePreview);
  $('previous-image').addEventListener('click', () => moveImage(-1)); $('next-image').addEventListener('click', () => moveImage(1));
  $('zoom-image').addEventListener('click', () => setZoom(!$('image-stage').classList.contains('zoomed')));
  $('toggle-details').addEventListener('click', () => setPreviewDetails(!$('preview-dialog').classList.contains('show-details')));
  function hideImageEditors() {
    $('update-form').hidden = true;
    $('delete-confirm').hidden = true;
    $('preview-actions').hidden = !canEditImages;
  }
  function deleteImage(id) {
    if (!canEditImages) return;
    const index = images.findIndex((item) => item.id === id);
    if (index < 0) return;
    const image = images[index];
    const position = filtered.findIndex((item) => item.id === id);
    const neighbor = filtered[position + 1] || filtered[position - 1];
    if (image.src && image.src.startsWith('blob:')) { URL.revokeObjectURL(image.src); objectUrls.delete(image.src); }
    if (image.identity) importedFiles.delete(image.identity);
    images.splice(index, 1);
    for (let i = categories.length - 1; i >= 0; i--) if (categories[i].local && !images.some((item) => item.category === categories[i].id)) categories.splice(i, 1);
    renderNav(); renderGallery();
    if (neighbor && images.some((item) => item.id === neighbor.id)) showImage(neighbor.id);
    else closePreview();
    toast('Image deleted.');
  }
  $('update-image').addEventListener('click', () => {
    if (!canEditImages) return;
    const image = images.find((item) => item.id === currentId); if (!image) return;
    $('delete-confirm').hidden = true;
    $('preview-actions').hidden = true;
    $('update-form').hidden = false;
    $('update-name').value = displayTitle(image);
    $('update-name').focus();
    $('update-name').select();
  });
  $('cancel-update').addEventListener('click', hideImageEditors);
  $('update-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!canEditImages) return;
    const image = images.find((item) => item.id === currentId); if (!image) return;
    const name = $('update-name').value.trim();
    if (!name) return;
    image.customTitle = name;
    image.title = name;
    hideImageEditors();
    renderGallery();
    showImage(image.id, false);
    toast('Image name updated.');
  });
  $('delete-image').addEventListener('click', () => {
    if (!canEditImages) return;
    $('update-form').hidden = true;
    $('preview-actions').hidden = true;
    $('delete-confirm').hidden = false;
    $('confirm-delete').focus();
  });
  $('cancel-delete').addEventListener('click', hideImageEditors);
  $('confirm-delete').addEventListener('click', () => { if (canEditImages && currentId) deleteImage(currentId); });
  $('preview-dialog').addEventListener('keydown', (event) => {
    if (event.target.closest('input, textarea')) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); moveImage(event.key === 'ArrowRight' ? 1 : -1); }
  });
  $('preview-dialog').addEventListener('click', (event) => { if (event.target === $('preview-dialog')) { const rect = $('preview-dialog').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closePreview(); } });
  $('search').addEventListener('input', renderGallery); $('sort').addEventListener('change', renderGallery);
  $('reset-search').addEventListener('click', () => { $('search').value = ''; renderGallery(); $('search').focus(); });
  function setView(list) { $('gallery').classList.toggle('list', list); [['grid-view', !list], ['list-view', list]].forEach(([id, pressed]) => { $(id).classList.toggle('active', pressed); $(id).setAttribute('aria-pressed', String(pressed)); }); }
  $('grid-view').addEventListener('click', () => setView(false)); $('list-view').addEventListener('click', () => setView(true));
  document.querySelectorAll('[data-open-folder]').forEach((button) => button.addEventListener('click', () => $('folder-input').click()));
  document.querySelectorAll('[data-open-images]').forEach((button) => button.addEventListener('click', () => $('images-input').click()));

  async function importFiles(entries) {
    if (importInProgress) { toast('Please wait for the current images to finish opening.'); return; }
    importInProgress = true; let added = 0, skipped = 0, failed = 0, duplicates = 0;
    importStatus('Opening images…');
    try {
      for (const { file, path } of entries) {
        if (!supported(file)) { skipped++; continue; }
        const identity = `${path}:${file.size}:${file.lastModified}`;
        if (importedFiles.has(identity)) { duplicates++; continue; }
        try {
          const id = createLocalId();
          // Some embedded or older viewers omit createObjectURL, too.
          const src = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error || new Error('Image could not be read'));
            reader.onabort = () => reject(new Error('Image reading was cancelled'));
            reader.readAsDataURL(file);
          });
          const parent = path.replace(/\\/g, '/').split('/').slice(0, -1);
          const name = parent.length > 1 ? parent.slice(1).join(' / ') : 'General';
          let category = categories.find((item) => item.name === name);
          if (!category) {
            let categoryId = slug(name), suffix = 2; while (categories.some((item) => item.id === categoryId)) categoryId = slug(name) + '-' + suffix++;
            category = { id: categoryId, name, local: true }; categories.push(category);
          }
          images.push({ id, title: titleFromFile(file.name), filename: file.name, capturedAt: screenshotStamp(file.name), category: category.id, src, local: true, identity });
          if (src.startsWith('blob:')) objectUrls.add(src);
          importedFiles.add(identity); added++;
        } catch { failed++; }
      }
      if (added) { $('search').value = ''; navigate(''); }
      let message;
      if (added) {
        message = `${added} ${added === 1 ? 'image' : 'images'} opened on your device.`;
        if (skipped) message += ` ${skipped} ${skipped === 1 ? 'file was' : 'files were'} skipped (not a supported image).`;
        if (failed) message += ` ${failed} ${failed === 1 ? 'image could' : 'images could'} not be read; try selecting ${failed === 1 ? 'it' : 'them'} again.`;
      } else if (failed) {
        message = 'The images could not be read. Extract the ZIP first if needed, then try Select images to choose the image files directly.';
      } else if (duplicates && !skipped) {
        message = 'These images are already in your library.';
      } else {
        message = 'No supported images found. Choose PNG, JPEG, WebP, GIF, AVIF or BMP files. If you have a ZIP, extract it first and choose the extracted folder.';
      }
      importStatus(message);
      toast(message);
    } catch {
      importStatus('The folder could not be opened. Try Select images to choose the image files directly.');
      renderNav(); renderGallery();
    } finally { importInProgress = false; }
  }
  ['folder-input', 'images-input'].forEach((id) => $(id).addEventListener('change', async (event) => {
    const entries = Array.from(event.target.files, (file) => ({ file, path: file.webkitRelativePath || file.name }));
    if (entries.length) await importFiles(entries);
    else importStatus('No files were selected. Try Select images to choose image files directly.');
    event.target.value = '';
  }));
  $('clear-local').addEventListener('click', () => {
    if ($('preview-dialog').open) closePreview();
    for (let i = images.length - 1; i >= 0; i--) if (images[i].local) images.splice(i, 1);
    for (let i = categories.length - 1; i >= 0; i--) if (categories[i].local && !images.some((image) => image.category === categories[i].id)) categories.splice(i, 1);
    objectUrls.forEach((url) => URL.revokeObjectURL(url)); objectUrls.clear(); importedFiles.clear(); $('search').value = ''; navigate(''); $('import-status').hidden = true; toast('Local images cleared.');
  });
  async function readEntry(entry, path) {
    if (entry.isFile) { const file = await new Promise((resolve, reject) => entry.file(resolve, reject)); return [{ file, path: path + file.name }]; }
    if (!entry.isDirectory) return [];
    const reader = entry.createReader(); let batch, children = [];
    do { batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject)); children.push(...batch); } while (batch.length);
    const result = []; for (const child of children) result.push(...await readEntry(child, path + entry.name + '/')); return result;
  }
  let dragDepth = 0;
  const fileDrag = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  document.addEventListener('dragenter', (event) => { if (fileDrag(event)) { event.preventDefault(); dragDepth++; $('drop-overlay').hidden = false; } });
  document.addEventListener('dragover', (event) => { if (fileDrag(event)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  document.addEventListener('dragleave', (event) => { if (fileDrag(event) && --dragDepth <= 0) { dragDepth = 0; $('drop-overlay').hidden = true; } });
  document.addEventListener('drop', async (event) => {
    if (!fileDrag(event)) return; event.preventDefault(); dragDepth = 0; $('drop-overlay').hidden = true;
    const items = Array.from(event.dataTransfer.items || []);
    const roots = items.map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
    const fallbackFiles = Array.from(event.dataTransfer.files);
    try { const entries = roots.length ? (await Promise.all(roots.map((root) => readEntry(root, '')))).flat() : fallbackFiles.map((file) => ({ file, path: file.name })); if (entries.length) await importFiles(entries); else importStatus('No images found in that folder. Try Select images to choose image files directly.'); }
    catch { importStatus('This folder could not be read. Use Open folder or Select images to choose it instead.'); }
  });
  window.addEventListener('popstate', readLocation);
  window.addEventListener('hashchange', readLocation);
  window.addEventListener('pagehide', (event) => { if (!event.persisted) objectUrls.forEach((url) => URL.revokeObjectURL(url)); });
  readLocation();
})();
