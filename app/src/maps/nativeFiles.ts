/** MapFiles on react-native-blob-util (required lazily: native module). */
import { Platform } from 'react-native';
import type { MapFiles } from './regions';

function blob() {
  return require('react-native-blob-util')
    .default as typeof import('react-native-blob-util').default;
}

export const nativeMapFiles: MapFiles = {
  rootDir: () => `${blob().fs.dirs.DocumentDir}/maps`,
  exists: path => blob().fs.exists(path),
  async mkdir(path) {
    if (!(await blob().fs.exists(path))) await blob().fs.mkdir(path);
  },
  async remove(path) {
    if (await blob().fs.exists(path)) await blob().fs.unlink(path);
  },
  move: (from, to) =>
    blob()
      .fs.mv(from, to)
      .then(() => undefined),
  async fetchJson(url) {
    const res = await blob().fetch('GET', url);
    if (res.info().status !== 200) throw new Error(`HTTP ${res.info().status}`);
    return res.json();
  },
  async download(url, path, onProgress) {
    const res = await blob()
      .config({ path, overwrite: true })
      .fetch('GET', url)
      .progress({ interval: 250 }, (received, total) => {
        const t = Number(total);
        if (t > 0) onProgress(Math.min(1, Number(received) / t));
      });
    const status = res.info().status;
    if (status !== 200) {
      await blob()
        .fs.unlink(path)
        .catch(() => undefined);
      throw new Error(`HTTP ${status}`);
    }
    onProgress(1);
    // Hundreds of MB that can be downloaded again: keep them out of iCloud backups.
    if (Platform.OS === 'ios') {
      await blob()
        .ios.excludeFromBackupKey(path)
        .catch(() => undefined);
    }
  },
};
