(() => {
  const panel = document.getElementById('panel-barovia');
  const world = panel.querySelector('.faerun-world');
  const add = document.getElementById('map-add-marker');
  const save = document.getElementById('map-save-markers');
  const password = document.getElementById('map-marker-password');
  const status = document.getElementById('map-marker-status');
  const list = document.getElementById('map-marker-list');
  const dialog = document.getElementById('map-marker-dialog');
  const form = document.getElementById('map-marker-form');
  const name = document.getElementById('map-marker-name');
  const remove = document.getElementById('map-marker-delete');
  const key = 'alden_barovia_markers_v1';
  const preview = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  let markers = [], ops = [], editing = null, busy = false;
  const validMarker = m => m && typeof m.id === 'string' && typeof m.name === 'string' &&
    Number.isFinite(m.x) && Number.isFinite(m.y) && m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1;
  try {
    const cached = JSON.parse(localStorage.getItem(key));
    if (cached && Array.isArray(cached.markers) && cached.markers.every(validMarker) &&
        Array.isArray(cached.ops)) {
      markers = cached.markers;
      ops = cached.ops;
    }
  } catch {}
  password.value = sessionStorage.getItem(EDIT_TOKEN_KEY) || '';

  function cache() {
    try {
      localStorage.setItem(key, JSON.stringify({ markers, ops }));
      return true;
    } catch {
      status.textContent = 'Нет места в браузере. Не закрывай страницу до сохранения в облако.';
      return false;
    }
  }
  function merge(remote, pending) {
    const merged = new Map(remote.map(m => [m.id, m]));
    pending.forEach(op => {
      if (op.type === 'delete') merged.delete(op.id);
      else merged.set(op.id, { id: op.id, name: op.name, x: op.x, y: op.y });
    });
    return [...merged.values()];
  }
  function changed(op) {
    ops = ops.filter(item => item.id !== op.id);
    ops.push(op);
    markers = merge(markers, [op]);
    render();
    if (cache()) status.textContent = 'Сохранено в браузере. Нажми «Сохранить» для синхронизации.';
  }
  function placing(enabled) {
    panel.classList.toggle('map-placing', enabled);
    add.setAttribute('aria-pressed', String(enabled));
    add.textContent = enabled ? 'Отмена добавления' : '+ Добавить метку';
  }
  function edit(marker) {
    editing = { ...marker };
    name.value = marker.name;
    remove.hidden = !markers.some(m => m.id === marker.id);
    dialog.showModal();
    name.focus();
  }
  function render() {
    world.querySelectorAll('.map-user-pin').forEach(pin => pin.remove());
    list.replaceChildren();
    if (!markers.length) list.textContent = 'Пока нет меток';
    markers.forEach(marker => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'faerun-pin map-user-pin';
      pin.style.left = marker.x * 100 + '%';
      pin.style.top = marker.y * 100 + '%';
      pin.setAttribute('aria-label', 'Изменить метку: ' + marker.name);
      const label = document.createElement('span');
      label.textContent = marker.name;
      pin.append(label);
      pin.addEventListener('click', () => edit(marker));
      world.append(pin);
      const row = document.createElement('div');
      const go = document.createElement('button');
      go.type = 'button';
      go.textContent = marker.name;
      go.addEventListener('click', () => {
        panel.dispatchEvent(new CustomEvent('map-focus', { detail: marker }));
        world.querySelectorAll('.map-user-pin').forEach(p => p.removeAttribute('aria-pressed'));
        pin.setAttribute('aria-pressed', 'true');
      });
      const change = document.createElement('button');
      change.type = 'button';
      change.textContent = 'Изменить';
      change.setAttribute('aria-label', 'Изменить: ' + marker.name);
      change.addEventListener('click', () => edit(marker));
      row.append(go, change);
      list.append(row);
    });
  }
  add.addEventListener('click', () => {
    const enabled = !panel.classList.contains('map-placing');
    placing(enabled);
    status.textContent = enabled ? 'Нажми на нужное место карты. Перетаскивание и масштаб работают.' : '';
  });
  panel.addEventListener('map-place', event => {
    placing(false);
    if (markers.length >= 500) {
      status.textContent = 'Достигнут предел: 500 меток.';
      return;
    }
    edit({ id: crypto.randomUUID(), name: '', ...event.detail });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!editing || !name.value.trim()) return;
    changed({ ...editing, type: 'put', name: name.value.trim() });
    dialog.close();
  });
  remove.addEventListener('click', () => {
    if (!editing || !confirm('Удалить метку «' + editing.name + '»?')) return;
    changed({ id: editing.id, type: 'delete' });
    dialog.close();
  });
  document.getElementById('map-marker-cancel').addEventListener('click', () => dialog.close());
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') placing(false);
  });
  async function sync(upload = false) {
    if (busy) return;
    cache();
    if (preview) {
      status.textContent = 'Метки сохранены в этом браузере. Облако доступно на сайте Netlify.';
      return;
    }
    if (upload && !password.value) {
      status.textContent = 'Введи пароль редактора для синхронизации.';
      password.focus();
      return;
    }
    busy = true;
    save.disabled = true;
    const submitted = upload ? ops.slice(0, 500) : [];
    status.textContent = upload ? 'Сохраняю метки…' : 'Загружаю метки…';
    try {
      const response = await fetch(characterApi('/.netlify/functions/map-markers'), submitted.length ? {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-upload-token': password.value },
        body: JSON.stringify({ ops: submitted })
      } : { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Ошибка синхронизации');
      if (!Array.isArray(result.markers) || !result.markers.every(validMarker)) throw new Error('Не удалось прочитать метки');
      ops = ops.filter(op => !submitted.includes(op));
      markers = merge(result.markers, ops);
      render();
      if (upload) sessionStorage.setItem(EDIT_TOKEN_KEY, password.value);
      if (cache()) status.textContent = ops.length
        ? 'Есть локальные изменения. Нажми «Сохранить».'
        : 'Метки синхронизированы с облаком.';
    } catch (error) {
      status.textContent = error.message + '. Локальные метки сохранены; повтори синхронизацию.';
    } finally {
      busy = false;
      save.disabled = false;
    }
  }
  save.addEventListener('click', () => sync(true));
  render();
  sync();
})();
