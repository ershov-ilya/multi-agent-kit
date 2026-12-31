// Records a demo on the Android emulator: a clean status bar, typing on the Russian keyboard, screenrecord with marks.
// No dependencies, only adb. The scenario of the app is written separately and calls these functions.
import { execFile, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const exec = promisify(execFile);
export const wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * The Russian Gboard layout on a 1080×2400, 420 dpi screen: [keys, x of the first, y, step].
 * Another screen: capture it with the keyboard open and pass your own coordinates.
 */
export const GBOARD_RU = {
  // The three letter rows, left to right. Cyrillic is written as escapes: this edition is English only.
  rows: [['\u0439\u0446\u0443\u043a\u0435\u043d\u0433\u0448\u0449\u0437\u0445', 54, 1717, 97.2], ['\u0444\u044b\u0432\u0430\u043f\u0440\u043e\u043b\u0434\u0436\u044d', 54, 1868, 97.2], ['\u044f\u0447\u0441\u043c\u0438\u0442\u044c\u0431\u044e', 171, 2024, 92]],
  extra: { ' ': [594, 2182], ',': [216, 2182], '.': [860, 2182] },
  shift: [65, 2024],
  /** Code of the Russian Gboard layout for settings. Russian must be in the list of system languages. */
  subtype: '-1807566855',
};

export function androidDemo({ adb, id, keyboard = GBOARD_RU }) {
  const run = (...a) => exec(adb, ['-s', id, ...a.map(String)], { encoding: 'utf8', timeout: 30_000 });
  const sh = async (...a) => (await run('shell', ...a)).stdout;
  const keys = { ...keyboard.extra };
  for (const [row, x, y, step] of keyboard.rows) [...row].forEach((ch, i) => { keys[ch] = [Math.round(x + i * step), y]; });

  const ui = (...x) => sh('am', 'broadcast', '-a', 'com.android.systemui.demo', '-e', 'command', ...x);
  const WANTED = [['system', 'show_touches', '1'], ['global', 'sysui_demo_allowed', '1'], ['secure', 'stylus_handwriting_enabled', '0'], ...(keyboard.subtype ? [['secure', 'selected_input_method_subtype', keyboard.subtype]] : [])];
  const FILE = '/sdcard/android-demo.mp4';
  const marks = {};
  let old = [], rec, startedAt;

  return {
    marks,
    /** Clock, full battery, Wi-Fi, no notification icons. Turns the layout on. The old settings are kept for restore(). */
    async clean(clock = new Date().toTimeString().slice(0, 5)) {
      old = [];
      for (const [space, key, value] of WANTED) { old.push((await sh('settings', 'get', space, key)).trim()); await sh('settings', 'put', space, key, value); }
      await ui('enter');
      await ui('clock', '-e', 'hhmm', clock.replace(':', ''));
      await ui('notifications', '-e', 'visible', 'false');
      await ui('network', '-e', 'wifi', 'show', '-e', 'level', '4', '-e', 'mobile', 'hide');
      await ui('battery', '-e', 'level', '100', '-e', 'plugged', 'false');
    },
    async restore() {
      await ui('exit');
      for (const [i, value] of old.entries()) {
        const [space, key] = WANTED[i];
        await (value === 'null' ? sh('settings', 'delete', space, key) : sh('settings', 'put', space, key, value));
      }
      old = [];
    },
    /**
     * Types text by tapping the open on-screen keyboard. `read` returns the text of the field.
     * Gboard turns capitals on by itself in an empty field, but not always, and then Shift turns them off.
     * So a capital is tapped as is, compared with the field and, when wrong, typed again through Shift.
     */
    async type(text, read, gap = 0.05) {
      const key = ch => { const at = keys[ch.toLowerCase()]; if (!at) throw new Error(`the keyboard has no "${ch}": change the word or add its coordinates`); return at; };
      const tap = list => sh(list.map(([x, y]) => `input tap ${x} ${y}; sleep ${gap}`).join('; '));
      [...text].forEach(key);
      let done = '';
      for (const part of text.match(/\p{Lu}|\P{Lu}{1,12}/gu)) {
        await tap([...part].map(key)); done += part;
        if (/\p{Lu}/u.test(part)) {
          for (let i = 0; (await read()) !== done; i++) {
            if (i === 3) throw new Error(`cannot type the capital "${part}"`);
            await sh('input', 'keyevent', 'KEYCODE_DEL'); await wait(300);
            if (i % 2 === 0) { await tap([keyboard.shift]); await wait(300); }
            await tap([key(part)]);
          }
        }
      }
      await wait(500);
      const got = (await read()).trim();
      if (got !== text.trim()) throw new Error(`typed with a mistake: ${got}`);
    },
    /** screenrecord writes for at most 180 seconds. */
    async start() {
      rec = spawn(adb, ['-s', id, 'shell', 'screenrecord', '--bit-rate', '12000000', '--time-limit', '178', FILE], { stdio: 'inherit' });
      await wait(1200); startedAt = Date.now() - 1000;
    },
    mark(name) { marks[name] = Number(((Date.now() - startedAt) / 1000).toFixed(2)); console.log(name, marks[name]); },
    /** SIGINT, otherwise the file is left without its index and does not open. */
    async stop(video, marksFile) {
      await sh('pkill', '-INT', 'screenrecord').catch(() => {});
      await Promise.race([new Promise(r => rec.once('exit', r)), wait(6000)]);
      await wait(800);
      await run('pull', FILE, video); await sh('rm', '-f', FILE);
      if (marksFile) writeFileSync(marksFile, JSON.stringify(marks, null, 1));
    },
  };
}
