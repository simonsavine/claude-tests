"""Builds data/sky.js.
usage: build-data.py <d3-celestial/data dir> <zoneinfo dir>
Needs pillow and numpy. d3-celestial: npm pack d3-celestial@0.7.35"""
import json, sys, re, base64, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
src, zi = Path(sys.argv[1]), Path(sys.argv[2])
load = lambda n: json.loads((src / n).read_text(encoding='utf8'))
names = load('starnames.json')
clean = lambda s: re.sub(r'[\u200e\u200f]', '', s or '').strip()

stars = []
for f in load('stars.6.json')['features']:
    n = names.get(str(f['id']), {})
    des = clean(n.get('bayer')) or clean(n.get('flam'))
    con = n.get('c', '')
    tag = f'{des} {con}' if des else (clean(n.get('hip')).replace('\u2009', ' ').replace('\u00a0', ' ') or f"HIP {f['id']}") + '|' + con
    ra, dec = f['geometry']['coordinates']
    stars.append([round(ra % 360, 3), round(dec, 3), f['properties']['mag'], round(float(f['properties']['bv'] or 0), 2), clean(n.get('name')), tag])
stars.sort(key=lambda s: s[2])

lines = {f['id']: [[[round(a % 360, 2), round(b, 2)] for a, b in l] for l in f['geometry']['coordinates']] for f in load('constellations.lines.json')['features']}
cons = {}
for f in load('constellations.json')['features']:
    p = f['properties']; ra, dec = f['geometry']['coordinates']
    c = cons.setdefault(f['id'], [p['name'], p['en'], round(ra % 360, 2), round(dec, 2), int(p['rank']), []])
for i, l in lines.items():
    if i in cons: cons[i][5] += l
    else: print('no constellation for', i)

messier = [[f['id'], f['properties']['alt'], f['properties']['type'], f['properties']['mag'], round(f['geometry']['coordinates'][0] % 360, 3), f['geometry']['coordinates'][1]] for f in load('messier.json')['features']]

def deg(s, d):
    v = s[1:]; r = int(v[:d]) + int(v[d:d + 2]) / 60 + (int(v[d + 2:]) / 3600 if len(v) > d + 2 else 0)
    return round(-r if s[0] == '-' else r, 2)
places = []
for l in (zi / 'zone.tab').read_text().splitlines():
    if l.startswith('#'): continue
    cc, co, tz = l.split('\t')[:3]
    m = re.match(r'([+-]\d+)([+-]\d+)', co)
    places.append([tz.split('/')[-1].replace('_', ' '), deg(m[1], 2), deg(m[2], 3), tz])
extra = '''San Francisco,37.77,-122.42,America/Los_Angeles;Seattle,47.61,-122.33,America/Los_Angeles;San Diego,32.72,-117.16,America/Los_Angeles;Portland,45.52,-122.68,America/Los_Angeles;Las Vegas,36.17,-115.14,America/Los_Angeles;Boston,42.36,-71.06,America/New_York;Washington DC,38.91,-77.04,America/New_York;Philadelphia,39.95,-75.17,America/New_York;Atlanta,33.75,-84.39,America/New_York;Miami,25.76,-80.19,America/New_York;Houston,29.76,-95.37,America/Chicago;Dallas,32.78,-96.8,America/Chicago;Austin,30.27,-97.74,America/Chicago;New Orleans,29.95,-90.07,America/Chicago;Minneapolis,44.98,-93.27,America/Chicago;Salt Lake City,40.76,-111.89,America/Denver;Montreal,45.5,-73.57,America/Toronto;Ottawa,45.42,-75.7,America/Toronto;Calgary,51.05,-114.07,America/Edmonton;Rio de Janeiro,-22.91,-43.17,America/Sao_Paulo;Brasilia,-15.79,-47.88,America/Sao_Paulo;Quito,-0.18,-78.47,America/Guayaquil;Cusco,-13.53,-71.97,America/Lima;Edinburgh,55.95,-3.19,Europe/London;Manchester,53.48,-2.24,Europe/London;Birmingham,52.48,-1.9,Europe/London;Cardiff,51.48,-3.18,Europe/London;Barcelona,41.39,2.17,Europe/Madrid;Seville,37.39,-5.98,Europe/Madrid;Lyon,45.76,4.84,Europe/Paris;Marseille,43.3,5.37,Europe/Paris;Nice,43.7,7.27,Europe/Paris;Toulouse,43.6,1.44,Europe/Paris;Bordeaux,44.84,-0.58,Europe/Paris;Munich,48.14,11.58,Europe/Berlin;Hamburg,53.55,9.99,Europe/Berlin;Frankfurt,50.11,8.68,Europe/Berlin;Cologne,50.94,6.96,Europe/Berlin;Milan,45.46,9.19,Europe/Rome;Naples,40.85,14.27,Europe/Rome;Venice,45.44,12.32,Europe/Rome;Geneva,46.2,6.14,Europe/Zurich;Krakow,50.06,19.94,Europe/Warsaw;Porto,41.15,-8.61,Europe/Lisbon;Gothenburg,57.71,11.97,Europe/Stockholm;Tromso,69.65,18.96,Europe/Oslo;Bergen,60.39,5.32,Europe/Oslo;Reykjavik,64.15,-21.94,Atlantic/Reykjavik;Ankara,39.93,32.86,Europe/Istanbul;Saint Petersburg,59.93,30.34,Europe/Moscow;Alexandria,31.2,29.92,Africa/Cairo;Marrakesh,31.63,-7.99,Africa/Casablanca;Cape Town,-33.92,18.42,Africa/Johannesburg;Durban,-29.86,31.02,Africa/Johannesburg;Abuja,9.08,7.4,Africa/Lagos;Mecca,21.39,39.86,Asia/Riyadh;Jeddah,21.49,39.19,Asia/Riyadh;Abu Dhabi,24.45,54.38,Asia/Dubai;Tel Aviv,32.09,34.78,Asia/Jerusalem;Mumbai,19.08,72.88,Asia/Kolkata;Delhi,28.61,77.21,Asia/Kolkata;Bengaluru,12.97,77.59,Asia/Kolkata;Chennai,13.08,80.27,Asia/Kolkata;Hyderabad,17.39,78.49,Asia/Kolkata;Lahore,31.55,74.34,Asia/Karachi;Beijing,39.9,116.41,Asia/Shanghai;Shenzhen,22.54,114.06,Asia/Shanghai;Chengdu,30.57,104.07,Asia/Shanghai;Osaka,34.69,135.5,Asia/Tokyo;Kyoto,35.01,135.77,Asia/Tokyo;Sapporo,43.06,141.35,Asia/Tokyo;Busan,35.18,129.08,Asia/Seoul;Hanoi,21.03,105.85,Asia/Ho_Chi_Minh;Chiang Mai,18.79,98.98,Asia/Bangkok;Bali,-8.65,115.22,Asia/Makassar;Canberra,-35.28,149.13,Australia/Sydney;Alice Springs,-23.7,133.88,Australia/Darwin;Wellington,-41.29,174.78,Pacific/Auckland;Christchurch,-43.53,172.64,Pacific/Auckland'''
have = {p[0] for p in places}
for e in extra.split(';'):
    n, a, b, tz = e.split(',')
    if n not in have: places.append([n, float(a), float(b), tz])
places.sort()
links = {}
for l in (zi / 'tzdata.zi').read_text().splitlines():
    if l.startswith('L '):
        _, to, frm = l.split()
        if '/' in frm: links[frm] = to

# Milky Way outlines -> one soft equirectangular brightness map, RA 0..360 left to right, dec +90 at the top
W, H = 2048, 1024
acc = np.zeros((H, W))
for f, w in zip(load('mw.json')['features'], (.2, .2, .22, .2, .18)):
    m = Image.new('1', (W, H))
    for poly in f['geometry']['coordinates']:
        for ring in poly:
            lon = np.degrees(np.unwrap(np.radians([p[0] for p in ring]))); lat = [p[1] for p in ring]
            pts = list(zip(lon, lat))
            if abs(lon[-1] - lon[0]) > 180: pts += [(lon[-1], -95), (lon[0], -95)]
            r = Image.new('1', (W, H)); d = ImageDraw.Draw(r)
            for o in (-720, -360, 0, 360, 720):
                xy = [((a + o) / 360 * W, (90 - b) / 180 * H) for a, b in pts]
                if max(x for x, _ in xy) >= 0 and min(x for x, _ in xy) <= W: d.polygon(xy, fill=1)
            m = ImageChops.logical_xor(m, r)
    im = m.convert('L'); wide = Image.new('L', (W * 2, H)); [wide.paste(im, (x, 0)) for x in (-W // 2, W // 2, W * 3 // 2)]
    acc += w * np.asarray(wide.filter(ImageFilter.GaussianBlur(9)).crop((W // 2, 0, W * 3 // 2, H)), float) / 255
ra, dec = np.meshgrid((np.arange(W) + .5) / W * 2 * np.pi, np.pi / 2 - (np.arange(H) + .5) / H * np.pi)
for r0, d0, s, a in ((80.9, -69.75, 2.6, .75), (13.2, -72.8, 1.3, .55)):  # Magellanic Clouds
    r0, d0 = np.radians([r0, d0])
    sep = np.degrees(np.arccos(np.clip(np.sin(dec) * np.sin(d0) + np.cos(dec) * np.cos(d0) * np.cos(ra - r0), -1, 1)))
    acc = np.maximum(acc, a * np.exp(-(sep / s) ** 2))
img = Image.fromarray((np.clip(acc, 0, 1) * 255).astype('uint8')).resize((1024, 512), Image.LANCZOS)
b = io.BytesIO(); img.save(b, 'JPEG', quality=82)
if len(sys.argv) > 3: img.save(sys.argv[3])

j = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
rows = lambda a: '[\n' + ',\n'.join(map(j, a)) + '\n]'
Path(__file__).parent.parent.joinpath('data/sky.js').write_text(f'''// Generated by tools/build-data.py. Star, constellation, Messier and Milky Way data from d3-celestial 0.7.35,
// Copyright (c) 2015 Olaf Frohn, BSD 3-Clause (see data/LICENSE-d3-celestial). Places from the IANA time zone database.
window.SKY={{
// ra, dec (J2000 degrees), magnitude, B-V colour, name, designation
stars:{rows(stars)},
// id: Latin name, English name, label ra, dec, rank, lines
cons:{{\n{(","+chr(10)).join(j(k)+":"+j(v) for k,v in cons.items())}\n}},
// id, common name, type, magnitude, ra, dec
messier:{rows(messier)},
// name, latitude, longitude, time zone
places:{rows(places)},
links:{j(links)},
milkyWay:"data:image/jpeg;base64,{base64.b64encode(b.getvalue()).decode()}"
}};
''', encoding='utf8')
print(len(stars), len(cons), len(messier), len(places), len(links), len(b.getvalue()))
