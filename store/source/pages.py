"""Sample pages for the store screenshots. All content is made up for the purpose."""
SWIFT = ("M30 2000 C80 1945 130 1885 235 1870 C300 1850 312 1790 305 1690 C290 1180 500 480 965 40 C800 600 650 1100 625 1600 "
         "C620 1760 650 1850 720 1885 L985 1770 L850 2000 L985 2230 L720 2115 C650 2150 620 2240 625 2400 C650 2900 800 3400 965 3960 "
         "C500 3520 290 2820 305 2310 C312 2210 300 2150 235 2130 C130 2115 80 2055 30 2000 Z")


def swift(x, y, size, turn, color):
    return f'<path fill="{color}" transform="translate({x} {y}) rotate({turn}) scale({size / 4000}) translate(-500 -2000)" d="{SWIFT}"/>'


def scene(sky, *shapes):
    return f'<svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMid slice"><rect width="800" height="300" fill="{sky}"/>{"".join(shapes)}</svg>'


def path(color, d):
    return f'<path fill="{color}" d="{d}"/>'


DAY = scene('#7cc4e8', '<circle cx="655" cy="70" r="38" fill="#ffd84d"/>', path('#b9553b', 'M0 300V210L90 150 180 210V180L290 110 400 180V300Z'),
            path('#8f3d2b', 'M380 300V200L500 130 620 200V230L710 175 800 230V300Z'), swift(250, 65, 120, 60, '#22303c'), swift(430, 70, 170, 110, '#22303c'), swift(560, 110, 80, 80, '#22303c'))
ROOF = scene('#f0b35a', *[path(c, f'M{x} {y}h96v50a48 30 0 0 1-96 0Z') for r, y in enumerate((0, 74, 148, 222))
                          for i, x in enumerate(range(-50 * (r % 2), 800, 100)) for c in [('#b9553b', '#a3472f', '#c8654a')[(i + r) % 3]]], path('#2a1a14', 'M340 176h120v46h-120Z'), swift(400, 190, 90, 90, '#e9ddd0'))
NIGHT = scene('#1c2a55', '<circle cx="180" cy="90" r="46" fill="#f3efd9"/>', *[f'<circle cx="{(i * 137) % 800}" cy="{(i * 71) % 250}" r="2.5" fill="#fff"/>' for i in range(34)], swift(470, 130, 210, 75, '#8ea2dd'), swift(640, 210, 100, 95, '#6076ba'))
SOUTH = scene('#f27f4b', '<circle cx="400" cy="235" r="90" fill="#ffd05c"/>', path('#7d3247', 'M0 300V250Q200 205 400 248T800 235V300Z'), swift(300, 95, 130, 200, '#4c1d33'), swift(420, 70, 90, 210, '#4c1d33'), swift(520, 120, 110, 195, '#4c1d33'))
FEED = scene('#9ccf8a', path('#4d8a4b', 'M0 300V220Q160 170 330 225T800 200V300Z'), *[f'<circle cx="{60 + (i * 97) % 700}" cy="{30 + (i * 53) % 150}" r="4" fill="#24452a"/>' for i in range(26)], swift(400, 110, 190, 70, '#24452a'))

BASE = 'body{margin:0;font:17px/1.55 Georgia,serif;color:#1f2933;background:#fff} h1,h2,h3{font-family:Overpass,sans-serif;line-height:1.1} h1{font-size:46px;margin:22px 0 10px;letter-spacing:-.02em} h2{font-size:30px;margin:34px 0 8px} h3{font-size:20px;margin:22px 0 4px} svg{display:block;width:100%;height:230px;margin:18px 0} p{margin:0 0 14px}'


def article(gutter=190):
    def p(*lines):
        return ''.join(f'<p>{x}</p>' for x in lines)
    body = [
        '<h1>A summer with swifts</h1>', p('For about three months a year, the sky over the old town belongs to them. This is a guide to spotting them, helping them and saying goodbye.'), DAY,
        p('Look up on a warm evening and you may see them before you hear them: dark, curved wings, moving faster than anything else above the roofs.'),
        '<h2>Life in the air</h2>', p('Common swifts spend almost their whole lives flying. They come down mainly to nest, and even then not for long.', 'Their legs are short and made for clinging to walls, not for walking. A swallow will perch on a wire. A swift almost never does.'), FEED,
        '<h3>Eating and drinking</h3>', p('They catch insects with their mouths open wide, and drink by skimming the surface of a lake or river. A parent brings food back as a ball packed with hundreds of insects.'),
        '<h3>Sleeping</h3>', p('They sleep on the wing too, gliding high up where the air is calm.'), NIGHT,
        '<h2>Nesting</h2>', p('Old buildings suit them best. A gap under a tile or behind a gutter is enough, and a pair will use the same one year after year.'), ROOF,
        '<h3>Putting up a nest box</h3>', p('Fix it high on a shaded wall with a clear drop below, because swifts fall into flight when they leave. Playing recorded calls in early summer can help them find it.', 'Be patient. It can take a few years before a pair moves in.'),
        '<h2>The journey south</h2>', p('By August most have gone. They follow the rains and the insects through Africa, and the young ones may not land again for two or three years.'), SOUTH,
        p('The sky feels empty for a week or so. Then you get used to it, and start waiting for May.'),
        '<h2>How you can help</h2>', p('Leave gaps in old roofs open where you can. If you are having work done, ask for it to wait until the birds have left.', 'Note where you see them entering a building and tell a local wildlife group.'),
        '<h3>If you find one on the ground</h3>', p('It probably needs help. Put it somewhere dark and quiet, such as a lidded box with air holes, and call a wildlife rescue centre.'),
    ]
    return BASE + f'main{{padding:6px {gutter}px 60px 36px}}', f'<main>{"".join(body)}</main>'


CHAT = [
    ('can you plan three days in Porto?', 'Three days is a good length. Stay near the centre and you can walk to most of it.', ['Day 1: the old town', 'Day 2: across the river', 'Day 3: out to the sea'],
     ['Start at São Bento station for the tiles, then walk down through Ribeira to the river.', 'Cross the Dom Luís I bridge on the top level and visit a port cellar in Gaia.', 'Take the old tram along the river to Foz and have lunch by the beach.']),
    ('what if it rains the whole time', 'Porto works well in the rain. Swap the walks for places with a roof.', ['Indoors, all day'], ['The Serralves museum can fill a morning, and the port cellars are dry in every sense but one. Keep the bridge for the first clear hour you get.']),
    ('which neighbourhood should we stay in?', 'Cedofeita is my pick: quiet at night, plenty of cafés and a short walk from everything.', [], ['Ribeira has the views, but it is busy and the streets are steep. Boavista is calmer, but further out.']),
    ('one of us is vegetarian, where can we eat', 'You will be fine. Many places have at least one good dish, and there are several fully vegetarian ones.', ['Easy choices', 'Worth asking about'], ['Look for vegetable rice, bean stews and egg dishes.', 'Soup is often made with meat stock, so check before you order.']),
    ('how much cash do we need?', 'Not much. Cards work nearly everywhere, but keep a little for small cafés and markets.', [], ['Twenty or thirty euros each will cover it.']),
    ('make me a packing list', 'Pack light, because there are a lot of hills.', ['Bring', 'Leave at home'], ['Shoes with grip, a rain jacket, one warm layer and a small day bag.', 'Heels, a big umbrella and anything on wheels.']),
    ('can we fit in a day trip to the Douro valley', 'Yes, if you swap it for day three. Take the train, since the line follows the river.', ['By train', 'By boat'], ['Sit on the river side and go as far as Pinhão.', 'Boats are slower, so go one way by boat and come back by train.']),
]


def chat():
    out = []
    for ask, reply, heads, paras in CHAT:
        out.append(f'<div class="you">{ask}</div><p>{reply}</p>')
        for i, text in enumerate(paras):
            out.append((f'<h3>{heads[i]}</h3>' if i < len(heads) else '') + f'<p>{text}</p>')
    css = BASE + ('body{font-family:Overpass,sans-serif} main{padding:14px 215px 0 40px} .you{margin:26px 0 18px auto;width:max-content;max-width:76%;background:#dfeadb;padding:11px 18px 8px;border-radius:16px}'
                  '.box{position:sticky;bottom:0;background:#fff;padding:0 215px 14px 40px} .box div{border:1.5px solid #b9c4b6;border-radius:14px;padding:13px 18px 10px;color:#77837a}')
    return css, f'<main>{"".join(out)}</main><div class="box"><div>Write a message</div></div>'


def app():
    def code(*lines):
        return '<pre>' + '\n'.join(f'<span style="color:{c}">{t}</span>' for c, t in lines) + '</pre>'
    g, b, y, w = '#8bd49c', '#79b8ff', '#f6d33c', '#d5dbe3'
    menu = ''.join(f'<p{" class=on" if i == 2 else ""}>{t}</p>' for i, t in enumerate(['Overview', 'Install', 'Jobs', 'Schedules', 'Retries', 'Alerts', 'Storage', 'Permissions', 'Logs', 'Costs', 'Upgrading', 'Glossary']))
    parts = [
        ('h1', 'Jobs'), ('p', 'A job is a piece of work that runs on a schedule or when something else finishes.'),
        ('h2', 'Create a job'), ('p', 'Give it a name and say what it should run.'), code((b, 'job:'), (g, '  name: daily-report'), (g, '  run: report.py'), (y, '  every: 24h')),
        ('p', 'Save the file and the job appears in your list within a minute.'),
        ('h2', 'Pass in settings'), ('p', 'Anything under settings is available to your code when it runs.'), code((b, 'settings:'), (g, '  region: north'), (g, '  rows: 5000'), (w, '  # change these without a new release')),
        ('h2', 'Chain jobs together'), ('p', 'Use after to wait for another job. If the first one fails, the second does not start.'), code((b, 'job:'), (g, '  name: send-email'), (y, '  after: daily-report')),
        ('h2', 'Handle failures'), ('p', 'Failed jobs try again three times by default, waiting longer each time.'), code((b, 'retry:'), (y, '  times: 5'), (y, '  wait: 2m')), ('p', 'You get an alert after the last try.'),
        ('h2', 'Stop a job'), ('p', 'Pausing keeps the history. Deleting removes it for good.'), code((w, '$ jobs pause daily-report'), (w, '$ jobs delete daily-report')),
    ]
    body = ''.join(x if isinstance(x, str) else f'<{x[0]}>{x[1]}</{x[0]}>' for x in parts)
    css = BASE + ('body{display:flex;height:100vh;overflow:hidden;background:#161b22;color:#d5dbe3;font:16px/1.5 Overpass,sans-serif} nav{width:150px;overflow:auto;background:#0e1217;padding:14px 0} nav p{margin:0;padding:6px 18px} nav .on{background:#27313d;color:#fff}'
                  ' main{flex:1;overflow:auto;padding:4px 200px 40px 30px;box-sizing:border-box} pre{background:#0b0f14;border-radius:8px;padding:14px 18px;font:15px/1.5 monospace}')
    return css, f'<nav>{menu}</nav><main>{body}</main>'
