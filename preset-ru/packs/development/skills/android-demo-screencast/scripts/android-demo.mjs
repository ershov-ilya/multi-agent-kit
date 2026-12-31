// Запись демо на эмуляторе Android: чистая строка состояния, набор на русской клавиатуре, screenrecord с метками.
// Без зависимостей, нужен только adb. Сценарий приложения пишется отдельно и вызывает эти функции.
import { execFile, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const exec = promisify(execFile);
export const wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * Русская раскладка Gboard на экране 1080×2400, 420 dpi: [клавиши, x первой, y, шаг].
 * Другой экран — снимите его с открытой клавиатурой и передайте свои координаты.
 */
export const GBOARD_RU = {
  rows: [['йцукенгшщзх', 54, 1717, 97.2], ['фывапролджэ', 54, 1868, 97.2], ['ячсмитьбю', 171, 2024, 92]],
  extra: { ' ': [594, 2182], ',': [216, 2182], '.': [860, 2182] },
  shift: [65, 2024],
  /** Код русской раскладки Gboard для settings. Русский должен быть в списке языков системы. */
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
    /** Часы, полный заряд, Wi-Fi, без значков уведомлений. Включает раскладку. Прежние настройки запоминаются для restore(). */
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
     * Набирает текст касаниями по открытой экранной клавиатуре. `read` возвращает текст поля.
     * Gboard сам включает заглавные в пустом поле, но не всегда, и Shift их тогда выключает.
     * Поэтому заглавная нажимается как есть, сверяется с полем и при ошибке набирается заново через Shift.
     */
    async type(text, read, gap = 0.05) {
      const key = ch => { const at = keys[ch.toLowerCase()]; if (!at) throw new Error(`на клавиатуре нет «${ch}»: замените слово или добавьте координаты`); return at; };
      const tap = list => sh(list.map(([x, y]) => `input tap ${x} ${y}; sleep ${gap}`).join('; '));
      [...text].forEach(key);
      let done = '';
      for (const part of text.match(/\p{Lu}|\P{Lu}{1,12}/gu)) {
        await tap([...part].map(key)); done += part;
        if (/\p{Lu}/u.test(part)) {
          for (let i = 0; (await read()) !== done; i++) {
            if (i === 3) throw new Error(`не набирается заглавная «${part}»`);
            await sh('input', 'keyevent', 'KEYCODE_DEL'); await wait(300);
            if (i % 2 === 0) { await tap([keyboard.shift]); await wait(300); }
            await tap([key(part)]);
          }
        }
      }
      await wait(500);
      const got = (await read()).trim();
      if (got !== text.trim()) throw new Error(`набралось с ошибкой: ${got}`);
    },
    /** screenrecord пишет не дольше 180 секунд. */
    async start() {
      rec = spawn(adb, ['-s', id, 'shell', 'screenrecord', '--bit-rate', '12000000', '--time-limit', '178', FILE], { stdio: 'inherit' });
      await wait(1200); startedAt = Date.now() - 1000;
    },
    mark(name) { marks[name] = Number(((Date.now() - startedAt) / 1000).toFixed(2)); console.log(name, marks[name]); },
    /** SIGINT, иначе файл останется без оглавления и не откроется. */
    async stop(video, marksFile) {
      await sh('pkill', '-INT', 'screenrecord').catch(() => {});
      await Promise.race([new Promise(r => rec.once('exit', r)), wait(6000)]);
      await wait(800);
      await run('pull', FILE, video); await sh('rm', '-f', FILE);
      if (marksFile) writeFileSync(marksFile, JSON.stringify(marks, null, 1));
    },
  };
}
