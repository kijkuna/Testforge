"""Convert public ZNO practice variants to standalone Testforge packages."""
import argparse
import csv
import io
import json
import re
import subprocess
import time
import zipfile
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urljoin, urlsplit

SITE = 'https://zno.osvita.ua'
DEFAULT = SITE + '/multitest/tag-mathematics_nmt_tr_v48/'
VARIANT = re.compile(r'https://zno\.osvita\.ua/multitest/tag-([a-z0-9_]{1,60})_tr_v([1-9]\d{0,3})/?')
SUBJECTS = dict(mathematics='Математика', physics='Фізика', chemistry='Хімія',
                biology='Біологія', geography='Географія', history='Історія України',
                ukrainian='Українська мова', english='Англійська мова')


def fetch(url):
    result = subprocess.run(['curl', '-q', '-fsS', '--max-time', '30', '--max-filesize',
                             '10000000', '--proto', '=https', url], capture_output=True)
    if result.returncode:
        raise ValueError(result.stderr.decode(errors='replace').strip())
    return result.stdout


class Node:
    def __init__(self, tag, attrs=()):
        self.tag, self.attrs, self.children = tag, dict(attrs), []

    def find(self, css):
        for child in self.children:
            if isinstance(child, Node):
                if css in child.attrs.get('class', '').split() or child.tag == css:
                    yield child
                else:
                    yield from child.find(css)

    def one(self, css):
        nodes = list(self.find(css))
        if len(nodes) != 1:
            raise ValueError('Очікується один елемент ' + css)
        return nodes[0]

    def text(self, images, markers=False):
        if self.tag == 'img':
            url = urljoin(SITE, self.attrs.get('src', ''))
            path = urlsplit(url).path
            if not re.fullmatch(r'https://zno\.osvita\.ua/doc/images/[\w./%-]+\.(?:png|jpe?g|gif|webp)', url, re.I) or '..' in path:
                raise ValueError('Непідтриманий шлях зображення: ' + path)
            name = images.setdefault(url, 'images/%03d%s' % (len(images)+1, Path(path).suffix))
            return ' ![](' + name + ') '
        if self.tag in ('script', 'style') or (not markers and 'marker' in self.attrs.get('class', '').split()):
            return ''
        value = ''.join(c if isinstance(c, str) else c.text(images, markers) for c in self.children)
        if self.tag == 'latex':
            value = ' '.join(value.split())
            if (value[:2], value[-2:]) in [(r'\(', r'\)'), (r'\[', r'\]')]:
                value = value[2:-2]
            return '$' + value.strip().replace('|', '\\vert ') + '$'
        if self.tag in ('p','br','li','tr'):
            return value.strip() + '\n'
        if self.tag in ('td','th'):
            return value + ' '
        if self.tag in ('strong','b','i','em') and '$' not in value and '![' not in value:
            mark = '**' if self.tag in ('strong','b') else '*'
            return mark + value.strip() + mark
        return value


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = [Node('root')]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        if tag not in 'area base br col embed hr img input link meta param source track wbr'.split():
            self.stack.append(node)

    def handle_data(self, data):
        self.stack[-1].children.append(data)
    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break


def question(card, images):
    data = {el.attrs.get('name'): el.attrs.get('value', '') for el in card.find('input')}
    tip, result = data.get('q[tip]'), data.get('result', '').strip()
    prompt = re.sub(r'\n\s*\n+', '\n\n', card.one('question').text(images).strip())
    if not prompt or not result:
        raise ValueError('Немає умови або ключа відповіді')
    if tip == '8' and re.fullmatch(r'[-+−]?\d+(?:[.,]\d+)?', result):
        return 'input', prompt, '', result, 2

    columns = []
    for group in card.find('answers'):
        column = {}
        for item in group.find('answer'):
            key = item.one('marker').text(images, True).strip().rstrip('.')
            text = item.text(images).strip()
            if not key or key in column or not text or '|' in text:
                raise ValueError('Некоректний варіант відповіді')
            column[key] = text
        columns.append(column)
    if tip == '1' and len(columns) == 1 and re.fullmatch('[a-z]', result):
        choices = list(columns[0].values())
        if len(set(choices)) != len(choices) or len(choices) < 2:
            raise ValueError('Варіанти збігаються')
        return 'single_choice', prompt, '|'.join(choices), choices[ord(result)-97], 1
    if tip == '13' and len(columns) == 2:
        left, right = columns
        pairs = {}
        for pair in result.strip(';').split(';'):
            if not re.fullmatch('[0-9]+[a-z]', pair):
                raise ValueError('Невідомий ключ відповідності')
            pairs[pair[:-1]] = list(right)[ord(pair[-1])-97]
        if pairs.keys() != left.keys():
            raise ValueError('Неповна відповідність')
        options = '/'.join('|'.join(k+':'+v for k,v in col.items()) for col in columns)
        return 'matches', prompt, options, '|'.join(k+':'+pairs[k] for k in left), len(left)
    raise ValueError('Непідтриманий тип або ключ: ' + str(tip))


def parse(html):
    parser = Page()
    parser.feed(html)
    parser.close()
    images, rows = {}, []
    for n, card in enumerate(parser.stack[0].find('task-card'), 1):
        counter = card.one('counter').text(images)
        if not re.search(r'\b%d\s+з\s+\d+' % n, counter):
            raise ValueError('Порушено порядок завдань')
        try:
            rows.append(question(card, images))
        except (ValueError, IndexError) as error:
            raise ValueError(f'Завдання {n}: {error}') from error
    if not rows or int(counter.split()[-1]) != len(rows):
        raise ValueError('Сторінка не містить повного тесту')
    return rows, images


def package(url, subject=None):
    match = VARIANT.fullmatch(url) if isinstance(url, str) else None
    if not match:
        raise ValueError('Перевірте URL варіанта ZNO')
    tag, number = match.groups()
    subject = subject or SUBJECTS.get(tag.split('_')[0])
    if not isinstance(subject, str) or not subject.strip() or len(subject) > 100:
        raise ValueError('Укажіть предмет')
    rows, images = parse(fetch(url).decode('utf-8'))
    if len(images) > 298:
        raise ValueError('Забагато зображень для одного пакета')
    manifest = dict(format='NMT format', subject=subject, variant=int(number), source=url)
    text = io.StringIO()
    writer = csv.writer(text)
    writer.writerow(['type','question','options','answer','points'])
    writer.writerows(rows)
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w') as archive:
        archive.writestr('manifest.json', json.dumps(manifest, ensure_ascii=False))
        archive.writestr('test.csv', text.getvalue())
        for source, path in images.items():
            data = fetch(source)
            if not data.startswith((b'\x89PNG', b'\xff\xd8\xff', b'GIF8', b'RIFF')):
                raise ValueError('Зображення недоступне: ' + path)
            archive.writestr(path, data)
            if out.tell() > 29*1024*1024:
                raise ValueError('Пакет перевищує ліміт Storage')
    return out.getvalue()


class Handler(BaseHTTPRequestHandler):
    def allowed(self):
        origin = self.headers.get('Origin', '')
        return (self.headers.get('Host') == '127.0.0.1:8765' and self.path == '/variant'
                and re.fullmatch(r'https://kijkuna\.github\.io|https?://(?:localhost|127\.0\.0\.1)(?::\d+)?', origin))

    def reply(self, status, body=b''):
        self.send_response(status)
        self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
        self.send_header('Access-Control-Allow-Methods', 'POST')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Content-Type', 'application/zip' if status == 200 else 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        if not self.allowed():
            return self.send_error(403)
        self.reply(204)

    def do_POST(self):
        if not self.allowed() or self.headers.get('Content-Type') != 'application/json':
            return self.send_error(403)
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 1024:
                raise ValueError('Invalid request')
            request = json.loads(self.rfile.read(size))
            if not isinstance(request, dict):
                raise ValueError('Invalid request')
            self.reply(200, package(request['url'], request.get('subject')))
        except (ValueError, TypeError, KeyError, OSError) as error:
            self.reply(400, str(error).encode())


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('url', nargs='?', default=DEFAULT)
    cli.add_argument('--from', dest='start', type=int)
    cli.add_argument('--to', type=int)
    cli.add_argument('--subject')
    cli.add_argument('-o', type=Path, default=Path('.'))
    cli.add_argument('--serve', action='store_true')
    args = cli.parse_args()
    if args.serve:
        print('Listening on http://127.0.0.1:8765 (Ctrl+C to stop)')
        with HTTPServer(('127.0.0.1', 8765), Handler) as server:
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
        return
    match = VARIANT.fullmatch(args.url)
    if not match:
        cli.error('Expected a public variant URL such as ' + DEFAULT)
    tag, number = match.groups()
    start = args.start if args.start is not None else int(number)
    end = args.to if args.to is not None else start
    if not 1 <= start <= end <= 9999 or end-start >= 50:
        cli.error('Choose 1–50 consecutive variants')
    args.o.mkdir(parents=True, exist_ok=True)
    failed = False
    for n in range(start, end+1):
        path = args.o / f'{tag}_tr_v{n}.test.zip'
        if path.exists():
            print('Skipping', path)
            continue
        if n > start:
            time.sleep(1)
        try:
            data = package(f'{SITE}/multitest/tag-{tag}_tr_v{n}/', args.subject)
            with path.open('xb') as dest:
                dest.write(data)
            print(path)
        except (OSError, ValueError) as error:
            print(path, error)
            failed = True
    raise SystemExit(int(failed))


if __name__ == '__main__':
    main()
