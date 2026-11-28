"""Flatten SVG viewports to explicit groups for Penpot's SVG importer."""
import json
import base64
from pathlib import Path
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
NS = 'http://www.w3.org/2000/svg'
ET.register_namespace('', NS)


def flatten(node):
    for child in list(node):
        flatten(child)
    if node.tag == f'{{{NS}}}svg':
        x = float(node.attrib.pop('x', 0))
        y = float(node.attrib.pop('y', 0))
        width = float(node.attrib.pop('width'))
        height = float(node.attrib.pop('height'))
        vx, vy, vw, vh = map(float, node.attrib.pop('viewBox').split())
        # Penpot's SVG importer drops the original logo's filter/mask stack.
        # Preserve the existing brand PNG; all product UI remains vector/text.
        if vw == 600 and vh == 600 and width == 96:
            data = base64.b64encode((HERE.parent / 'icons' / 'logo-600.png').read_bytes()).decode()
            node.clear()
            node.tag = f'{{{NS}}}image'
            node.attrib.update({'x': str(x), 'y': str(y), 'width': str(width), 'height': str(height), '{http://www.w3.org/1999/xlink}href': 'data:image/png;base64,'+data})
            return
        previous = node.attrib.pop('transform', '')
        node.tag = f'{{{NS}}}g'
        node.set('transform', f'translate({x},{y}) scale({width/vw},{height/vh}) translate({-vx},{-vy}) {previous}'.strip())


def main():
    manifest = json.loads((HERE / 'screens.json').read_text())
    for key in manifest['groups']:
        screens = [s for s in manifest['screens'] if s['group'] == key]
        height = ((len(screens)+3)//4)*1090+110
        root = ET.Element(f'{{{NS}}}svg', {'width': '1944', 'height': str(height), 'viewBox': f'0 0 1944 {height}'})
        for i, screen in enumerate(screens):
            x, y = i % 4 * 486, i // 4 * 1090 + 110
            outer = ET.SubElement(root, f'{{{NS}}}g', {'id': screen['id']+'-'+screen['name'], 'transform': f'translate({x},{y})'})
            labels = [(-58, screen['id']+' · '+screen['name'], 18, '#191F28'),
                      (-28, screen['status'], 14, '#1B64DA' if screen['status'] in ('기존 요구사항','누락 상태 보완') else '#80530A')]
            for top, content, size, color in labels:
                t = ET.SubElement(outer, f'{{{NS}}}text', {'x': '0', 'y': str(top), 'font-family': 'Noto Sans KR', 'font-size': str(size), 'fill': color})
                t.text = content
            body = ET.parse(HERE / 'screens' / f"{screen['id']}.svg").getroot()
            flatten(body)
            outer.append(body)
            for j, content in enumerate(['근거 · '+screen['basis'][0], ' · '.join(screen['issues']), ' · '.join(screen['gaps'])]):
                if content:
                    t = ET.SubElement(outer, f'{{{NS}}}text', {'x': '0', 'y': str(880+j*22), 'font-family': 'Noto Sans KR', 'font-size': '12', 'fill': '#6B7684'})
                    t.text = content
        (HERE / f'penpot-{key}.svg').write_text(ET.tostring(root, encoding='unicode')+'\n')
    print('Generated six flattened Penpot section SVGs')


if __name__ == '__main__':
    main()
