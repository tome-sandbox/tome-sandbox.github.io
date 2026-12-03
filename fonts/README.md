# Bundled fonts

## Font Awesome 4.7.0 (subset)

File:

- `fontawesome-webfont-subset.woff2`

The site uses only eight Font Awesome glyphs. The published font is a WOFF2
subset generated from the official 4.7.0 TTF, which is kept as a build input at
`tools/fonts/fontawesome-webfont.ttf`.

Source: <https://cdnjs.cloudflare.com/ajax/libs/font-awesome/4.7.0/>

License: font is SIL OFL 1.1, CSS is MIT. See
<https://fontawesome.com/v4/license>.

Regenerate the subset from the repository root with `fonttools` and `brotli`
installed:

```sh
pyftsubset tools/fonts/fontawesome-webfont.ttf \
  --unicodes=U+F00C,U+F013,U+F03A,U+F054,U+F078,U+F08E,U+F150,U+F151 \
  --recalc-bounds \
  --flavor=woff2 \
  --output-file=html/fonts/fontawesome-webfont-subset.woff2
```

The upstream 4.7.0 release stores incorrect `glyf` bounding boxes for several
glyphs, which makes Firefox log warnings such as
`downloadable font: glyf: Glyph bbox was incorrect`. `--recalc-bounds` keeps the
subset clean; verify the browser console after regenerating.

The matching CSS is `html/css/font-awesome-subset.css` and contains only the
`@font-face`, `.fa`, `.fa-fw`, and the used icon classes.

## Glyphicons Halflings

The bundled Glyphicons font files were removed because the site no longer uses
any `glyphicon-*` icons. The Bootswatch CSS still declares the font, but no
browser requests it. Use Font Awesome instead.
