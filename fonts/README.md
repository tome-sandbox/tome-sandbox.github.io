# Bundled fonts

## Font Awesome 4.7.0

Files:

- `FontAwesome.otf`
- `fontawesome-webfont.eot`
- `fontawesome-webfont.svg`
- `fontawesome-webfont.ttf`
- `fontawesome-webfont.woff`
- `fontawesome-webfont.woff2`

Source: <https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/>
(copied from the official 4.7.0 release).

License: font is SIL OFL 1.1, CSS is MIT. See
<https://fontawesome.com/v4/license>.

The `.ttf`, `.woff` and `.woff2` files have had their `glyf` bounding-box
metadata recalculated.  The upstream 4.7.0 release stores incorrect
bounding boxes for several glyphs, which makes Firefox log warnings such
as `downloadable font: glyf: Glyph bbox was incorrect`.  Glyph outlines,
advance widths, glyph order and all other font data are unchanged.

The `.eot` and `.svg` files are unmodified (legacy IE/iOS formats).  If
you replace these fonts, either apply the same fix or expect the Firefox
warnings to return.  With `fonttools` installed:

```sh
python3 - <<'EOF'
from fontTools.ttLib import TTFont

font = TTFont("fontawesome-webfont.ttf")
glyf = font["glyf"]
for name in font.getGlyphOrder():
    glyph = glyf[name]
    if glyph.numberOfContours != 0:
        glyph.recalcBounds(glyf)

font.save("fontawesome-webfont.ttf")
font.flavor = "woff"
font.save("fontawesome-webfont.woff")
font.flavor = "woff2"
font.save("fontawesome-webfont.woff2")
EOF
```

(`woff2` output also requires the `brotli` Python package.)

## Glyphicons Halflings

`glyphicons-halflings-regular.{eot,svg,ttf,woff,woff2}` are the stock
fonts from Bootstrap 3.4.1, bundled because `css/bootstrap.css` (the
Bootswatch build) references them.  The site itself no longer uses any
`glyphicon-*` icons; use Font Awesome instead.  The files are unchanged
from upstream, so they still contain the same incorrect bounding-box
metadata as upstream.
