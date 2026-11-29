# Transmute conversion matrix

Generated: 2026-11-26T10:45:45.522Z
Edges: 312

> AVIF targets are feature-gated. The table assumes the browser can encode AVIF; the live app
> hides those edges when it cannot. Other capability checks behave the same way.

| From | To | Engine | Converter |
| --- | --- | --- | --- |
| aac | aiff | ffmpeg.wasm | Audio converter |
| aac | flac | ffmpeg.wasm | Audio converter |
| aac | m4a | ffmpeg.wasm | Audio converter |
| aac | mp3 | ffmpeg.wasm | Audio converter |
| aac | ogg | ffmpeg.wasm | Audio converter |
| aac | opus | ffmpeg.wasm | Audio converter |
| aac | wav | ffmpeg.wasm | Audio converter |
| aiff | aac | ffmpeg.wasm | Audio converter |
| aiff | flac | ffmpeg.wasm | Audio converter |
| aiff | m4a | ffmpeg.wasm | Audio converter |
| aiff | mp3 | ffmpeg.wasm | Audio converter |
| aiff | ogg | ffmpeg.wasm | Audio converter |
| aiff | opus | ffmpeg.wasm | Audio converter |
| aiff | wav | ffmpeg.wasm | Audio converter |
| ass | srt | Browser | Subtitle converter |
| ass | vtt | Browser | Subtitle converter |
| avi | aac | ffmpeg.wasm | Extract audio |
| avi | aiff | ffmpeg.wasm | Extract audio |
| avi | flac | ffmpeg.wasm | Extract audio |
| avi | gif | ffmpeg.wasm | Video converter |
| avi | m4a | ffmpeg.wasm | Extract audio |
| avi | m4v | ffmpeg.wasm | Video converter |
| avi | mkv | ffmpeg.wasm | Video converter |
| avi | mov | ffmpeg.wasm | Video converter |
| avi | mp3 | ffmpeg.wasm | Extract audio |
| avi | mp4 | ffmpeg.wasm | Video converter |
| avi | ogg | ffmpeg.wasm | Extract audio |
| avi | opus | ffmpeg.wasm | Extract audio |
| avi | wav | ffmpeg.wasm | Extract audio |
| avi | webm | ffmpeg.wasm | Video converter |
| avif | bmp | Canvas | Image converter |
| avif | gif | Canvas | Image converter |
| avif | ico | Canvas | Image converter |
| avif | jpg | Canvas | Image converter |
| avif | pdf | pdf-lib | Images to PDF |
| avif | png | Canvas | Image converter |
| avif | tiff | Canvas | Image converter |
| avif | webp | Canvas | Image converter |
| bmp | avif | Canvas | AVIF encoder |
| bmp | gif | Canvas | Image converter |
| bmp | ico | Canvas | Image converter |
| bmp | jpg | Canvas | Image converter |
| bmp | pdf | pdf-lib | Images to PDF |
| bmp | png | Canvas | Image converter |
| bmp | tiff | Canvas | Image converter |
| bmp | webp | Canvas | Image converter |
| csv | html | Browser | Tabular data |
| csv | json | Browser | Tabular data |
| csv | md | Browser | Tabular data |
| csv | tsv | Browser | Tabular data |
| csv | xlsx | Browser | Tabular data |
| csv | xml | Browser | Tabular data |
| csv | yaml | Browser | Tabular data |
| docx | epub | Browser | EPUB writer |
| docx | html | mammoth | Word document reader |
| docx | md | mammoth | Word document reader |
| docx | pdf | Chromium renderer | PDF writer |
| docx | txt | mammoth | Word document reader |
| epub | docx | Browser | Word writer |
| epub | html | Browser | EPUB reader |
| epub | md | Browser | EPUB reader |
| epub | pdf | Chromium renderer | PDF writer |
| epub | txt | Browser | EPUB reader |
| flac | aac | ffmpeg.wasm | Audio converter |
| flac | aiff | ffmpeg.wasm | Audio converter |
| flac | m4a | ffmpeg.wasm | Audio converter |
| flac | mp3 | ffmpeg.wasm | Audio converter |
| flac | ogg | ffmpeg.wasm | Audio converter |
| flac | opus | ffmpeg.wasm | Audio converter |
| flac | wav | ffmpeg.wasm | Audio converter |
| gif | avi | ffmpeg.wasm | Video converter |
| gif | avif | Canvas | AVIF encoder |
| gif | bmp | Canvas | Image converter |
| gif | ico | Canvas | Image converter |
| gif | jpg | Canvas | Image converter |
| gif | m4v | ffmpeg.wasm | Video converter |
| gif | mkv | ffmpeg.wasm | Video converter |
| gif | mov | ffmpeg.wasm | Video converter |
| gif | mp4 | ffmpeg.wasm | Video converter |
| gif | pdf | pdf-lib | Images to PDF |
| gif | png | Canvas | Image converter |
| gif | tiff | Canvas | Image converter |
| gif | webm | ffmpeg.wasm | Video converter |
| gif | webp | Canvas | Image converter |
| heic | avif | Canvas | AVIF encoder |
| heic | bmp | Canvas | Image converter |
| heic | gif | Canvas | Image converter |
| heic | ico | Canvas | Image converter |
| heic | jpg | Canvas | Image converter |
| heic | pdf | pdf-lib | Images to PDF |
| heic | png | Canvas | Image converter |
| heic | tiff | Canvas | Image converter |
| heic | webp | Canvas | Image converter |
| html | docx | Browser | Word writer |
| html | epub | Browser | EPUB writer |
| html | md | Browser | Text & markup |
| html | pdf | Chromium renderer | PDF writer |
| html | txt | Browser | Text & markup |
| ico | avif | Canvas | AVIF encoder |
| ico | bmp | Canvas | Image converter |
| ico | gif | Canvas | Image converter |
| ico | jpg | Canvas | Image converter |
| ico | pdf | pdf-lib | Images to PDF |
| ico | png | Canvas | Image converter |
| ico | tiff | Canvas | Image converter |
| ico | webp | Canvas | Image converter |
| jpg | avif | Canvas | AVIF encoder |
| jpg | bmp | Canvas | Image converter |
| jpg | gif | Canvas | Image converter |
| jpg | ico | Canvas | Image converter |
| jpg | pdf | pdf-lib | Images to PDF |
| jpg | png | Canvas | Image converter |
| jpg | tiff | Canvas | Image converter |
| jpg | webp | Canvas | Image converter |
| json | csv | Browser | Tabular data |
| json | html | Browser | Tabular data |
| json | md | Browser | Tabular data |
| json | tsv | Browser | Tabular data |
| json | xlsx | Browser | Tabular data |
| json | xml | Browser | Tabular data |
| json | yaml | Browser | Tabular data |
| m4a | aac | ffmpeg.wasm | Audio converter |
| m4a | aiff | ffmpeg.wasm | Audio converter |
| m4a | flac | ffmpeg.wasm | Audio converter |
| m4a | mp3 | ffmpeg.wasm | Audio converter |
| m4a | ogg | ffmpeg.wasm | Audio converter |
| m4a | opus | ffmpeg.wasm | Audio converter |
| m4a | wav | ffmpeg.wasm | Audio converter |
| m4v | aac | ffmpeg.wasm | Extract audio |
| m4v | aiff | ffmpeg.wasm | Extract audio |
| m4v | avi | ffmpeg.wasm | Video converter |
| m4v | flac | ffmpeg.wasm | Extract audio |
| m4v | gif | ffmpeg.wasm | Video converter |
| m4v | m4a | ffmpeg.wasm | Extract audio |
| m4v | mkv | ffmpeg.wasm | Video converter |
| m4v | mov | ffmpeg.wasm | Video converter |
| m4v | mp3 | ffmpeg.wasm | Extract audio |
| m4v | mp4 | ffmpeg.wasm | Video converter |
| m4v | ogg | ffmpeg.wasm | Extract audio |
| m4v | opus | ffmpeg.wasm | Extract audio |
| m4v | wav | ffmpeg.wasm | Extract audio |
| m4v | webm | ffmpeg.wasm | Video converter |
| md | docx | Browser | Word writer |
| md | epub | Browser | EPUB writer |
| md | html | Browser | Text & markup |
| md | pdf | Chromium renderer | PDF writer |
| md | txt | Browser | Text & markup |
| mkv | aac | ffmpeg.wasm | Extract audio |
| mkv | aiff | ffmpeg.wasm | Extract audio |
| mkv | avi | ffmpeg.wasm | Video converter |
| mkv | flac | ffmpeg.wasm | Extract audio |
| mkv | gif | ffmpeg.wasm | Video converter |
| mkv | m4a | ffmpeg.wasm | Extract audio |
| mkv | m4v | ffmpeg.wasm | Video converter |
| mkv | mov | ffmpeg.wasm | Video converter |
| mkv | mp3 | ffmpeg.wasm | Extract audio |
| mkv | mp4 | ffmpeg.wasm | Video converter |
| mkv | ogg | ffmpeg.wasm | Extract audio |
| mkv | opus | ffmpeg.wasm | Extract audio |
| mkv | wav | ffmpeg.wasm | Extract audio |
| mkv | webm | ffmpeg.wasm | Video converter |
| mov | aac | ffmpeg.wasm | Extract audio |
| mov | aiff | ffmpeg.wasm | Extract audio |
| mov | avi | ffmpeg.wasm | Video converter |
| mov | flac | ffmpeg.wasm | Extract audio |
| mov | gif | ffmpeg.wasm | Video converter |
| mov | m4a | ffmpeg.wasm | Extract audio |
| mov | m4v | ffmpeg.wasm | Video converter |
| mov | mkv | ffmpeg.wasm | Video converter |
| mov | mp3 | ffmpeg.wasm | Extract audio |
| mov | mp4 | ffmpeg.wasm | Video converter |
| mov | ogg | ffmpeg.wasm | Extract audio |
| mov | opus | ffmpeg.wasm | Extract audio |
| mov | wav | ffmpeg.wasm | Extract audio |
| mov | webm | ffmpeg.wasm | Video converter |
| mp3 | aac | ffmpeg.wasm | Audio converter |
| mp3 | aiff | ffmpeg.wasm | Audio converter |
| mp3 | flac | ffmpeg.wasm | Audio converter |
| mp3 | m4a | ffmpeg.wasm | Audio converter |
| mp3 | ogg | ffmpeg.wasm | Audio converter |
| mp3 | opus | ffmpeg.wasm | Audio converter |
| mp3 | wav | ffmpeg.wasm | Audio converter |
| mp4 | aac | ffmpeg.wasm | Extract audio |
| mp4 | aiff | ffmpeg.wasm | Extract audio |
| mp4 | avi | ffmpeg.wasm | Video converter |
| mp4 | flac | ffmpeg.wasm | Extract audio |
| mp4 | gif | ffmpeg.wasm | Video converter |
| mp4 | m4a | ffmpeg.wasm | Extract audio |
| mp4 | m4v | ffmpeg.wasm | Video converter |
| mp4 | mkv | ffmpeg.wasm | Video converter |
| mp4 | mov | ffmpeg.wasm | Video converter |
| mp4 | mp3 | ffmpeg.wasm | Extract audio |
| mp4 | ogg | ffmpeg.wasm | Extract audio |
| mp4 | opus | ffmpeg.wasm | Extract audio |
| mp4 | wav | ffmpeg.wasm | Extract audio |
| mp4 | webm | ffmpeg.wasm | Video converter |
| ogg | aac | ffmpeg.wasm | Audio converter |
| ogg | aiff | ffmpeg.wasm | Audio converter |
| ogg | flac | ffmpeg.wasm | Audio converter |
| ogg | m4a | ffmpeg.wasm | Audio converter |
| ogg | mp3 | ffmpeg.wasm | Audio converter |
| ogg | opus | ffmpeg.wasm | Audio converter |
| ogg | wav | ffmpeg.wasm | Audio converter |
| opus | aac | ffmpeg.wasm | Audio converter |
| opus | aiff | ffmpeg.wasm | Audio converter |
| opus | flac | ffmpeg.wasm | Audio converter |
| opus | m4a | ffmpeg.wasm | Audio converter |
| opus | mp3 | ffmpeg.wasm | Audio converter |
| opus | ogg | ffmpeg.wasm | Audio converter |
| opus | wav | ffmpeg.wasm | Audio converter |
| pdf | docx | pdf.js + DOCX writer | PDF to Word |
| pdf | html | pdf.js | PDF text extractor |
| pdf | jpg | pdf.js + Canvas | PDF page renderer |
| pdf | md | pdf.js | PDF text extractor |
| pdf | png | pdf.js + Canvas | PDF page renderer |
| pdf | txt | pdf.js | PDF text extractor |
| png | avif | Canvas | AVIF encoder |
| png | bmp | Canvas | Image converter |
| png | gif | Canvas | Image converter |
| png | ico | Canvas | Image converter |
| png | jpg | Canvas | Image converter |
| png | pdf | pdf-lib | Images to PDF |
| png | tiff | Canvas | Image converter |
| png | webp | Canvas | Image converter |
| rtf | docx | Browser | Word writer |
| rtf | html | Browser | Rich Text reader |
| rtf | md | Browser | Rich Text reader |
| rtf | pdf | Chromium renderer | PDF writer |
| rtf | txt | Browser | Rich Text reader |
| srt | ass | Browser | Subtitle converter |
| srt | vtt | Browser | Subtitle converter |
| svg | avif | Canvas | AVIF encoder |
| svg | bmp | Canvas | Image converter |
| svg | gif | Canvas | Image converter |
| svg | ico | Canvas | Image converter |
| svg | jpg | Canvas | Image converter |
| svg | pdf | pdf-lib | Images to PDF |
| svg | png | Canvas | Image converter |
| svg | tiff | Canvas | Image converter |
| svg | webp | Canvas | Image converter |
| tiff | avif | Canvas | AVIF encoder |
| tiff | bmp | Canvas | Image converter |
| tiff | gif | Canvas | Image converter |
| tiff | ico | Canvas | Image converter |
| tiff | jpg | Canvas | Image converter |
| tiff | pdf | pdf-lib | Images to PDF |
| tiff | png | Canvas | Image converter |
| tiff | webp | Canvas | Image converter |
| tsv | csv | Browser | Tabular data |
| tsv | html | Browser | Tabular data |
| tsv | json | Browser | Tabular data |
| tsv | md | Browser | Tabular data |
| tsv | xlsx | Browser | Tabular data |
| tsv | xml | Browser | Tabular data |
| tsv | yaml | Browser | Tabular data |
| txt | docx | Browser | Word writer |
| txt | epub | Browser | EPUB writer |
| txt | html | Browser | Text & markup |
| txt | md | Browser | Text & markup |
| txt | pdf | Chromium renderer | PDF writer |
| vtt | ass | Browser | Subtitle converter |
| vtt | srt | Browser | Subtitle converter |
| wav | aac | ffmpeg.wasm | Audio converter |
| wav | aiff | ffmpeg.wasm | Audio converter |
| wav | flac | ffmpeg.wasm | Audio converter |
| wav | m4a | ffmpeg.wasm | Audio converter |
| wav | mp3 | ffmpeg.wasm | Audio converter |
| wav | ogg | ffmpeg.wasm | Audio converter |
| wav | opus | ffmpeg.wasm | Audio converter |
| webm | aac | ffmpeg.wasm | Extract audio |
| webm | aiff | ffmpeg.wasm | Extract audio |
| webm | avi | ffmpeg.wasm | Video converter |
| webm | flac | ffmpeg.wasm | Extract audio |
| webm | gif | ffmpeg.wasm | Video converter |
| webm | m4a | ffmpeg.wasm | Extract audio |
| webm | m4v | ffmpeg.wasm | Video converter |
| webm | mkv | ffmpeg.wasm | Video converter |
| webm | mov | ffmpeg.wasm | Video converter |
| webm | mp3 | ffmpeg.wasm | Extract audio |
| webm | mp4 | ffmpeg.wasm | Video converter |
| webm | ogg | ffmpeg.wasm | Extract audio |
| webm | opus | ffmpeg.wasm | Extract audio |
| webm | wav | ffmpeg.wasm | Extract audio |
| webp | avif | Canvas | AVIF encoder |
| webp | bmp | Canvas | Image converter |
| webp | gif | Canvas | Image converter |
| webp | ico | Canvas | Image converter |
| webp | jpg | Canvas | Image converter |
| webp | pdf | pdf-lib | Images to PDF |
| webp | png | Canvas | Image converter |
| webp | tiff | Canvas | Image converter |
| xlsx | csv | Browser | Tabular data |
| xlsx | html | Browser | Tabular data |
| xlsx | json | Browser | Tabular data |
| xlsx | md | Browser | Tabular data |
| xlsx | tsv | Browser | Tabular data |
| xlsx | xml | Browser | Tabular data |
| xlsx | yaml | Browser | Tabular data |
| xml | csv | Browser | Tabular data |
| xml | html | Browser | Tabular data |
| xml | json | Browser | Tabular data |
| xml | md | Browser | Tabular data |
| xml | tsv | Browser | Tabular data |
| xml | xlsx | Browser | Tabular data |
| xml | yaml | Browser | Tabular data |
| yaml | csv | Browser | Tabular data |
| yaml | html | Browser | Tabular data |
| yaml | json | Browser | Tabular data |
| yaml | md | Browser | Tabular data |
| yaml | tsv | Browser | Tabular data |
| yaml | xlsx | Browser | Tabular data |
| yaml | xml | Browser | Tabular data |

## Converters

- **Image converter** (`image-transform`, Canvas): png, jpg, webp, avif, gif, tiff, bmp, svg, ico, heic → png, jpg, webp, gif, bmp, tiff, ico
- **AVIF encoder** (`image-avif`, Canvas): png, jpg, webp, avif, gif, tiff, bmp, svg, ico, heic → avif
- **Images to PDF** (`image-to-pdf`, pdf-lib): png, jpg, webp, avif, gif, tiff, bmp, svg, ico, heic → pdf
- **PDF text extractor** (`pdf-text`, pdf.js): pdf → txt, html, md
- **PDF page renderer** (`pdf-images`, pdf.js + Canvas): pdf → png, jpg
- **PDF to Word** (`pdf-docx`, pdf.js + DOCX writer): pdf → docx
- **Text & markup** (`text-transform`, Browser): md, html, txt → html, md, txt
- **Word document reader** (`docx-read`, mammoth): docx → html, txt, md
- **EPUB reader** (`epub-read`, Browser): epub → html, txt, md
- **Rich Text reader** (`rtf-read`, Browser): rtf → txt, html, md
- **Word writer** (`to-docx`, Browser): html, md, txt, epub, rtf → docx
- **PDF writer** (`to-pdf`, Chromium renderer): html, md, txt, docx, epub, rtf → pdf
- **EPUB writer** (`to-epub`, Browser): html, md, txt, docx → epub
- **Tabular data** (`data-transform`, Browser): csv, tsv, json, yaml, xml, xlsx → csv, tsv, json, yaml, xml, xlsx, html, md
- **Subtitle converter** (`subtitle-transform`, Browser): srt, vtt, ass → srt, vtt, ass
- **Audio converter** (`audio-convert`, ffmpeg.wasm): mp3, wav, ogg, flac, m4a, aac, opus, aiff → mp3, wav, ogg, flac, m4a, aac, opus, aiff
- **Video converter** (`video-convert`, ffmpeg.wasm): mp4, webm, mov, mkv, avi, m4v, gif → mp4, webm, mov, mkv, avi, m4v, gif
- **Extract audio** (`video-audio`, ffmpeg.wasm): mp4, webm, mov, mkv, avi, m4v → mp3, wav, ogg, flac, m4a, aac, opus, aiff
