function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsvBuffer(headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) =>
    headers.map((h) => escapeCsvCell(row[h.key])).join(',')
  );
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  return Buffer.from(csvContent, 'utf8');
}

function escapeXml(value) {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function toExcelXmlBuffer(sheetName, headers, rows) {
  const safeSheet = escapeXml(sheetName).slice(0, 31) || 'Report';
  const headerCells = headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h.label)}</Data></Cell>`)
    .join('');

  const bodyRows = rows
    .map((row) => {
      const cells = headers
        .map((h) => {
          const raw = row[h.key];
          const isNumber = typeof raw === 'number' && !Number.isNaN(raw);
          const type = isNumber ? 'Number' : 'String';
          return `<Cell><Data ss:Type="${type}">${escapeXml(raw ?? '')}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${safeSheet}">
  <Table>
   <Row>${headerCells}</Row>
   ${bodyRows}
  </Table>
 </Worksheet>
</Workbook>`;

  return Buffer.from(xml, 'utf8');
}

export function sendExportResponse(res, { filenameBase, sheetName, headers, rows, format = 'csv' }) {
  const normalized = String(format).toLowerCase();
  if (normalized === 'excel' || normalized === 'xls' || normalized === 'xlsx') {
    const buffer = toExcelXmlBuffer(sheetName, headers, rows);
    res.setHeader('Content-Type', 'application/vnd.ms-excel; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.xls"`);
    return res.send(buffer);
  }

  const buffer = toCsvBuffer(headers, rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.csv"`);
  return res.send(buffer);
}
