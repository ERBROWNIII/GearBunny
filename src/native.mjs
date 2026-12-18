const MAX_FILE = 32 * 1024 * 1024;
const SHARE_TTL = 5 * 60 * 1000;

export function safeRoute(value) {
  return typeof value === 'string' && /^#\/[A-Za-z0-9/_%-]*$/.test(value) ? value : null;
}

export function safeName(name) {
  return String(name || 'gearbunny-export').replace(/[^A-Za-z0-9._-]/g, '-').replace(/^\.+/, '').slice(0, 120) || 'gearbunny-export';
}

export async function encodeFile(w, data) {
  const blob = data instanceof w.Blob ? data : new w.Blob([data]);
  if (blob.size > MAX_FILE) throw new Error('Export exceeds 32 MB');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return w.btoa(binary);
}

export async function installNative(w, plugins) {
  const { App, Filesystem, Geolocation, LocalNotifications: notifications, Share, GearBunny, cacheDirectory } = plugins;
  const report = message => {
    if (typeof w.toast === 'function') w.toast(message);
    else w.alert(message);
  };
  const lock = () => { if (w.GBConsolidated) w.GBConsolidated.lock('', true); };
  let backgroundAt = null, backgroundTimer;
  const pause = () => {
    if (backgroundAt !== null) return;
    backgroundAt = w.Date.now();
    backgroundTimer = w.setTimeout(lock, 30000);
  };
  const resume = () => {
    w.clearTimeout(backgroundTimer);
    if (backgroundAt !== null && w.Date.now() - backgroundAt >= 30000) lock();
    backgroundAt = null;
  };
  let permission = 'default';
  const notificationAdapter = {
    async requestPermissions() {
      try {
        const status = await notifications.requestPermissions();
        permission = status.display;
        if (permission !== 'granted') throw new Error('Notifications are not enabled');
        return status;
      } catch (error) {
        report('Notifications are not enabled. Change Android notification settings to use reminders.');
        throw error;
      }
    },
    async schedule(options) {
      try { return await notifications.schedule(options); }
      catch (error) { report('A reminder could not be scheduled. Please try again.'); throw error; }
    },
    async cancel(options) {
      try { return await notifications.cancel(options); }
      catch (error) { report('A reminder could not be cancelled. Please try again.'); throw error; }
    }
  };
  // The unchanged 12e wallet calls this legacy Capacitor plugin surface.
  w.Capacitor.Plugins.LocalNotifications = notificationAdapter;

  const saveFile = async (name, data, type) => {
    const encoded = await encodeFile(w, data);
    try { await GearBunny.saveFile({ name: safeName(name), type: type || data.type || 'application/octet-stream', data: encoded }); }
    catch (error) {
      if (error.code === 'CANCELLED') throw new w.DOMException('Save cancelled', 'AbortError');
      throw new Error('File could not be saved. Check the destination and try again.');
    }
  };
  w.showSaveFilePicker = async options => {
    let data;
    return { createWritable: async () => ({
      write: async value => { data = value; },
      close: async () => saveFile(options.suggestedName, data, data && data.type)
    }) };
  };

  async function cleanupShares() {
    const directory = 'gb-share';
    await Filesystem.mkdir({ path: directory, directory: cacheDirectory, recursive: true }).catch(async error => {
      // mkdir reports an existing directory as an error on Android.
      try { await Filesystem.stat({ path: directory, directory: cacheDirectory }); }
      catch { throw error; }
    });
    const { files } = await Filesystem.readdir({ path: directory, directory: cacheDirectory });
    await Promise.all(files.map(file => Filesystem.deleteFile({ path: `${directory}/${file.name}`, directory: cacheDirectory })));
  }
  async function share(options = {}) {
    const paths = [];
    const uris = [];
    try {
      for (const file of options.files || []) {
        const filename = `gb-share/${w.crypto.randomUUID()}-${safeName(file.name)}`;
        const data = await encodeFile(w, file);
        const { uri } = await Filesystem.writeFile({ path: filename, directory: cacheDirectory, data, recursive: true });
        paths.push(filename);
        uris.push(uri);
      }
      await Share.share({
        title: options.title || '', text: options.text || '', url: options.url,
        files: uris.length ? uris : undefined, dialogTitle: 'Share from Gear Bunny'
      });
    } catch (error) {
      report('Sharing did not complete. Please try again.');
      throw error;
    } finally {
      // Give the receiving content provider time to open explicitly shared files.
      if (paths.length) w.setTimeout(() => {
        Promise.all(paths.map(file => Filesystem.deleteFile({ path: file, directory: cacheDirectory })))
          .catch(() => report('Temporary shared files could not be removed. Close and reopen Gear Bunny.'));
      }, SHARE_TTL);
    }
  }
  Object.defineProperty(w.navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(w.navigator, 'canShare', { configurable: true, value: options => {
    return !!options && (!options.files || (options.files.length > 0 && options.files.every(file => file instanceof w.Blob && file.size <= MAX_FILE)));
  } });
  w.download = (name, data, type) => {
    return saveFile(name, data, type).catch(error => {
      if (error.name !== 'AbortError') report(error.message);
    });
  };
  let nextWatch = 0;
  const watches = new Map();
  const locationOptions = options => ({
    enableHighAccuracy: !!(options && options.enableHighAccuracy),
    timeout: options && options.timeout, maximumAge: options && options.maximumAge
  });
  const requestLocation = async () => {
    const current = await Geolocation.checkPermissions();
    const status = current.location === 'granted' ? current : await Geolocation.requestPermissions({ permissions: ['location'] });
    if (status.location !== 'granted' && status.coarseLocation !== 'granted') throw new Error('Location permission was not granted');
  };
  Object.defineProperty(w.navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition(success, failure, options) {
      requestLocation().then(() => Geolocation.getCurrentPosition(locationOptions(options))).then(success, error => {
        report('Location is unavailable. Check Android location permissions.');
        if (failure) failure(error);
      });
    },
    watchPosition(success, failure, options) {
      const id = ++nextWatch;
      const record = { cancelled: false, nativeId: null };
      watches.set(id, record);
      requestLocation().then(() => {
        if (record.cancelled) return null;
        return Geolocation.watchPosition(locationOptions(options), (position, error) => {
          if (record.cancelled) return;
          if (error) { report('Location tracking was interrupted.'); if (failure) failure(error); }
          else if (position) success(position);
        });
      }).then(async nativeId => {
        record.nativeId = nativeId;
        if (record.cancelled && nativeId !== null) await Geolocation.clearWatch({ id: nativeId });
      }).catch(error => {
        watches.delete(id);
        report('Location tracking could not start.');
        if (failure) failure(error);
      });
      return id;
    },
    clearWatch(id) {
      const record = watches.get(id);
      if (!record) return;
      record.cancelled = true;
      watches.delete(id);
      if (record.nativeId !== null) Geolocation.clearWatch({ id: record.nativeId }).catch(() => report('Location tracking could not stop.'));
    }
  } });
  w.notifyPerm = () => permission;
  w.showNote = reminder => {
    if (permission !== 'granted') return false;
    const id = new Uint32Array(1);
    w.crypto.getRandomValues(id);
    notificationAdapter.schedule({ notifications: [{
      id: id[0] & 0x7fffffff, title: reminder.title, body: reminder.body,
      extra: { url: safeRoute(reminder.url) || '#/shed' }
    }] }).catch(() => {});
    return true;
  };
  if (w.ACTS) w.ACTS['notify-on'] = () => notificationAdapter.requestPermissions().then(() => {
    report('Android notifications enabled.');
  }).catch(() => {});
  const takeShared = async () => {
    try {
      const item = await GearBunny.takeShared();
      if (item.available) { lock(); w.handleShared(item.text, item.files); }
    } catch { report('Shared content could not be read. Share text or a GPX file under 2 MB.'); }
  };
  w.GBNative = { saveFile, share };
  w.addEventListener('gearbunnyPause', pause);
  w.addEventListener('gearbunnyResume', resume);
  w.addEventListener('gearbunnyLock', lock);
  await cleanupShares();
  await App.addListener('appStateChange', state => { if (state.isActive) resume(); else pause(); });
  await App.addListener('resume', () => { resume(); takeShared(); });
  await App.addListener('appUrlOpen', () => { takeShared(); });
  await App.addListener('backButton', event => {
    const sheet = w.document.getElementById('sheet');
    const sheetOpen = sheet && !sheet.hidden;
    lock();
    if (sheetOpen) { w.closeSheet(); return; }
    if (event.canGoBack && w.history.length > 1) w.history.back();
    else if (w.location.hash && w.location.hash !== '#/shed' && w.location.hash !== '#/welcome') w.go('#/shed');
    else App.minimizeApp().catch(() => report('Gear Bunny could not minimize.'));
  });
  await notifications.addListener('localNotificationActionPerformed', action => {
    lock();
    const route = safeRoute(action.notification && action.notification.extra && action.notification.extra.url);
    if (route) w.go(route === '#/today' ? '#/shed' : route);
  });
  const status = await notifications.checkPermissions();
  permission = status.display;
  await takeShared();
}
