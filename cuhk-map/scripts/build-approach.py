"""Rebuild the 129 x 129 opening relief with Python 3 and Pillow.

Usage: python3 scripts/build-approach.py Copernicus_DSM_COG_10_N22_00_E114_00_DEM.tif
See README.md for the source tile, attribution and licence.
"""
import json
from pathlib import Path
import sys

from PIL import Image

data = Path(__file__).resolve().parents[1] / 'data'
tile = Image.open(sys.argv[1])
if tile.size != (3600, 3600) or tile.tag_v2[33922][3:5] != (114, 23):
    raise ValueError('Expected the Copernicus GLO-30 N22 E114 elevation tile')
pixels = tile.load()
campus = json.loads((data / 'terrain.json').read_text())
origin = json.loads((data / 'features.json').read_text())['meta']


def elevation(x, z):
    # Use the campus DTM where it overlaps the opening relief. Suppress towers
    # in the regional surface model and retain partial coverage at shorelines.
    row = round((23 - origin['originLat'] + z / 110740) * 3600)
    col = round((origin['originLon'] - 114 + x / 102950) * 3600)
    samples = [pixels[col + dx, row + dz] for dx in range(-2, 3) for dz in range(-2, 3)]
    land = [h for h in samples if h > 0]
    coverage = len(land) / len(samples)
    h = sorted(land)[len(land) // 2] if land else 0
    margin = min(1000 - abs(x), 1080 - abs(z))
    if margin > 0:
        i = round((z - campus['zMin']) / campus['step']) * campus['cols']
        i += round((x - campus['xMin']) / campus['step'])
        local = campus['heights'][i] * campus['scale']
        blend = min(1, margin / 160)
        h += blend * (local - h)
        coverage += blend * ((local > .8) - coverage)
    return max(0, h) * coverage, coverage


def smooth(grid):
    # Separable binomial filter in grid space. The footprint widens with
    # distance so tiny islands and sharp ridges melt into the horizon.
    for _ in range(2):
        result = []
        for row in zip(*grid):
            padded = (row[0],) * 2 + row + (row[-1],) * 2
            result.append([(a + 4*b + 6*c + 4*d + e) / 16 for a, b, c, d, e in
                           zip(padded, padded[1:], padded[2:], padded[3:], padded[4:])])
        grid = result
    return grid


# Increasing spacing towards the horizon. Keep in sync with openingFlight.js.
axis = [65 * i + 0.009 * i**3 for i in (n * 100 / 64 for n in range(-64, 65))]
samples = [[elevation(x, z) for x in axis] for z in axis]
heights = smooth([[h for h, _ in row] for row in samples])
shore = smooth(smooth([[waterline for _, waterline in row] for row in samples]))
# One byte per height (4 m increments), then one per shoreline sample.
terrain = bytes(min(255, round(h / 4)) for row in heights for h in row)
coast = bytes(round(c * 255) for row in shore for c in row)
(data / 'approach.bin').write_bytes(terrain + coast)
