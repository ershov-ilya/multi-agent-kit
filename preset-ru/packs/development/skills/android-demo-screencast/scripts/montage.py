"""Монтаж демо: полоса с подписями сверху, ускоренные отрезки, пауза на последнем кадре.

montage.py запись.mp4 план.json итог.mp4     нужны ffmpeg и Pillow

План, время — секунды исходной записи:
{"font": "Bold.ttf", "note": "Демонстрация, люди вымышлены", "start": 1.6, "tail": 5,
 "captions": [[0, "Подпись"], [10.5, "Следующая"]], "fast": [[20, 35, 3]]}
Полоса рисуется картинкой: в ffmpeg из Homebrew часто нет drawtext и libass.
"""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

raw, plan_file, out = sys.argv[1:4]
plan = json.load(open(plan_file, encoding='utf-8'))
probe = lambda *a: subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', *a, '-of', 'csv=p=0', raw], text=True).strip()
W, H = map(int, probe('-show_entries', 'stream=width,height').strip(',').split(','))
tail = plan.get('tail', 5)
# screenrecord не пишет неподвижный экран: последний кадр держим сами.
length = float(probe('-show_entries', 'format=duration')) + tail
bar = W // 6 // 2 * 2
caps = plan['captions']
assert caps == sorted(caps), 'подписи идут не по времени'

cuts, at = [], plan.get('start', 0)
for a, b, rate in sorted(plan.get('fast', [])):
    assert at <= a < b < length, f'ускорение {a}–{b} выходит за запись или пересекается'
    cuts += [(at, a, 1), (a, b, rate)]
    at = b
cuts = [c for c in cuts + [(at, length, 1)] if c[1] - c[0] > 0.04]

with tempfile.TemporaryDirectory() as tmp:
    inputs, graph = [], f'[0:v]fps=30,tpad=stop_mode=clone:stop_duration={tail},pad={W}:{H + bar}:0:{bar}:color=0x1B2436[v0];'
    for i, (start, text) in enumerate(caps):
        img = Image.new('RGB', (W, bar), '#1B2436')
        draw = ImageDraw.Draw(img)
        size = W // 24
        while draw.textlength(text, font=ImageFont.truetype(plan['font'], size)) > W * 0.94:
            size -= 1
        draw.text((W / 2, bar * 0.4), text, font=ImageFont.truetype(plan['font'], size), fill='white', anchor='mm')
        draw.text((W / 2, bar * 0.74), plan.get('note', ''), font=ImageFont.truetype(plan['font'], W // 40), fill='#A9B4C8', anchor='mm')
        img.save(png := os.path.join(tmp, f'{i}.png'))
        inputs += ['-i', png]
        end = caps[i + 1][0] if i + 1 < len(caps) else length + 1
        graph += f"[v{i}][{i + 1}:v]overlay=0:0:enable='gte(t,{start})*lt(t,{end})'[v{i + 1}];"
    n = len(cuts)
    graph += f'[v{len(caps)}]split={n}' + ''.join(f'[s{i}]' for i in range(n)) + ';'
    graph += ''.join(f'[s{i}]trim={a}:{b},setpts=(PTS-STARTPTS)/{rate}[c{i}];' for i, (a, b, rate) in enumerate(cuts))
    graph += ''.join(f'[c{i}]' for i in range(n)) + f'concat=n={n},fps=30,scale=864:-2[o]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, *inputs, '-filter_complex', graph, '-map', '[o]', '-an',
                    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], check=True)
print(out)
