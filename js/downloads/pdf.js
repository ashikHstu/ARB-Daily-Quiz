// Makes a PDF in which every page is one picture.
//
// A PDF file is a list of numbered objects, followed by a table that says at which byte each
// object starts. Every page needs three: the page, the command that draws the picture, the picture.

const POINTS_PER_PIXEL = 72 / 96;

// pages: [{ jpeg: Uint8Array, pixelWidth, pixelHeight, width, height }], the last two in CSS pixels
export function makePdf(pages, title) {
  const parts = [], starts = [];
  let size = 0;

  const write = data => {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    parts.push(bytes);
    size += bytes.length;
  };
  const object = (number, ...content) => {
    starts[number] = size;
    write(`${number} 0 obj\n`);
    content.forEach(write);
    write('\nendobj\n');
  };
  const pageNumber = i => 4 + i * 3;

  write('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageNumber(i)} 0 R`).join(' ')}] >>`);
  object(3, `<< /Title <${toHex(title)}> >>`);

  pages.forEach((page, i) => {
    const number = pageNumber(i);
    const width = (page.width * POINTS_PER_PIXEL).toFixed(2), height = (page.height * POINTS_PER_PIXEL).toFixed(2);
    const draw = `q ${width} 0 0 ${height} 0 0 cm /Picture Do Q`;
    object(number, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${number + 1} 0 R /Resources << /XObject << /Picture ${number + 2} 0 R >> >> >>`);
    object(number + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(number + 2, `<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`, page.jpeg, '\nendstream');
  });

  const tableStart = size, count = starts.length;
  write(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (const start of starts.slice(1)) write(`${String(start).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`);

  return new Blob(parts, { type: 'application/pdf' });
}

// Text in UTF-16, so the title can be in any language.
const toHex = text => 'FEFF' + Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('');
