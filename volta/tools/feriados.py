"""Gera data/cidades.json: todas as cidades do Brasil com as regras dos feriados municipais.

Fonte: github.com/joaopbini/feriados-brasil (MIT), anos 2024 a 2026.
Uso: python3 tools/feriados.py PASTA_COM_OS_JSON  (mun.json, municipal-2024.json, -2025, -2026)
Regra "MMDD" = data fixa. Regra "E+60" = dias a partir da Páscoa. Depois do espaço vem o nome.
Cada linha do arquivo: [código IBGE, cidade, UF, regras separadas por "|"].
"""
import collections, datetime as dt, json, re, sys

src = sys.argv[1]
ANOS = (2024, 2025, 2026)
NACIONAIS = {(1, 1), (4, 21), (5, 1), (9, 7), (10, 12), (11, 2), (11, 15), (11, 20), (12, 25)}
MOVEIS = {-48, -47, -46, 0, 1, 8, 39, 49, 50, 60, 68}  # a Sexta-feira Santa (-2) já é nacional
PADRAO = {-48: 'Segunda de Carnaval', -47: 'Carnaval', -46: 'Quarta-feira de Cinzas', 39: 'Ascensão do Senhor', 60: 'Corpus Christi', 68: 'Sagrado Coração de Jesus'}

def pascoa(y):
    a, b, c = y % 19, y // 100, y % 100
    d, e, f = b // 4, b % 4, (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    n = h + l - 7 * m + 114
    return dt.date(y, n // 31, n % 31 + 1)

def nome(s):
    s = re.sub(r'\s+', ' ', s).strip()
    return '' if s.lower() == 'feriado municipal' else s.replace('|', '/')

vistos = collections.defaultdict(lambda: collections.defaultdict(dict))
for y in ANOS:
    for x in json.load(open(f'{src}/municipal-{y}.json')):
        d, m, _ = map(int, x['data'].split('/'))
        vistos[x['codigo_ibge']][y][(m, d)] = nome(x['nome'])

def regras(cid):
    anos = vistos.get(cid)
    if not anos:
        return ''
    ult = max(anos); fix, mov = {}, {}
    vezes = collections.Counter(k for y in anos for k in anos[y])
    offs = collections.Counter((dt.date(y, *k) - pascoa(y)).days for y in anos for k in anos[y])
    for y in sorted(anos):
        for k, n in anos[y].items():
            o = (dt.date(y, *k) - pascoa(y)).days
            if k in NACIONAIS or o == -2:
                continue
            if vezes[k] >= 2:
                fix[k] = n or fix.get(k, '')
            elif o in MOVEIS and (offs[o] >= 2 or o in PADRAO):
                mov[o] = PADRAO.get(o) or n or mov.get(o, '')
            elif y == ult and y == 2026:
                fix[k] = n
    # a base às vezes traz a mesma data móvel presa ao dia de um ano: 60 dias depois da Páscoa é sempre Corpus Christi
    out = [f'{m:02d}{d:02d} {n}'.strip() for (m, d), n in sorted(fix.items())]
    out += [f'E{o:+d} {n}'.strip() for o, n in sorted(mov.items())]
    return '|'.join(out)

UF = dict(zip((11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53),
              'RO AC AM RR PA AP TO MA PI CE RN PB PE AL SE BA MG ES RJ SP PR SC RS MS MT GO DF'.split()))
mun = json.load(open(f'{src}/mun.json'))
linhas = sorted(([m['codigo_ibge'], m['nome'], UF[m['codigo_uf']], regras(m['codigo_ibge'])] for m in mun), key=lambda r: (r[1], r[2]))
with open('data/cidades.json', 'w') as f:
    f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in linhas) + '\n]\n')
print(len(linhas), 'cidades,', sum(1 for r in linhas if r[3]), 'com feriados')
for c in ('São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Salvador', 'Recife', 'Curitiba', 'Porto Alegre', 'Fortaleza', 'Goiânia', 'Brasília', 'Manaus', 'Belém', 'Florianópolis', 'Vitória', 'Natal', 'João Pessoa', 'Maceió', 'Aracaju', 'Teresina', 'São Luís', 'Cuiabá', 'Campo Grande', 'Palmas', 'Campinas', 'Santos', 'Caucaia'):
    print([r for r in linhas if r[1] == c][:2])
