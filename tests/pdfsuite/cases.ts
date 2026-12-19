export const data = (() => {
  const page = (content) =>
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 210] /Resources << /Font << /F1 7 0 R >> >> /Contents ' +
    content +
    ' 0 R >>';
  const draw = (text, color) => {
    const ops = 'q ' + color + ' rg 10 5 80 50 re f Q BT /F1 16 Tf 30 130 Td (' + text + ') Tj ET\n';
    return '<< /Length ' + ops.length + ' >>\nstream\n' + ops + 'endstream';
  };
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    page(5),
    page(6),
    draw('First', '0 0 1'),
    draw('Second', '1 0 0'),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 8\n0000000000 65535 f \n';
  for (const [index, o] of objects.entries()) {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += index + 1 + ' 0 obj\n' + o + '\nendobj\n';
  }
  const bytes = new TextEncoder().encode(
    pdf + xref + 'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF\n',
  );
  return { bytes, blob: new Blob([bytes], { type: 'application/pdf' }), broken: new Uint8Array([0]) };
})();
