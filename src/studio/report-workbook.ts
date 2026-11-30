import { strToU8, zipSync } from 'fflate'

export type WorkbookCell = string | number | null | { value: string | number | null; style: number }
export type WorkbookSheet = {
  name: string
  headers: string[]
  widths: number[]
  rows: WorkbookCell[][]
  filter?: boolean
  freezeColumns?: number
}

const namespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
// XML 1.0 cannot represent these control characters.
// eslint-disable-next-line no-control-regex
const xml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!)

export const percentCell = (value: number | null): WorkbookCell => value === null ? '—' : { value, style: 4 }
export const dateCell = (value: string | number): WorkbookCell => ({ value: ((typeof value === 'number' ? value : Date.parse(value)) + 8 * 3600000) / 86400000 + 25569, style: 9 })

function columnName(index: number): string {
  let name = ''
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) name = String.fromCharCode(65 + (value - 1) % 26) + name
  return name
}

function cellXml(cell: WorkbookCell, reference: string, override?: number): string {
  const value = cell !== null && typeof cell === 'object' ? cell.value : cell
  const statusStyle: Record<string, number> = {
    Benar: 5,
    Salah: 6,
    Kosong: 7,
    Dibatalkan: 8,
    Dikeluarkan: 8,
    Selesai: 5,
    Tuntas: 5,
    'Belum tepat': 6,
    'Waktu habis': 6,
    'Belum selesai': 7,
    Kedaluwarsa: 8,
  }
  const style = override ?? (cell !== null && typeof cell === 'object' ? cell.style : typeof value === 'number' ? 3 : statusStyle[String(value)] ?? 0)
  return typeof value === 'number' && Number.isFinite(value)
    ? `<c r="${reference}" s="${style}"><v>${value}</v></c>`
    : `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value === null ? '' : String(value))}</t></is></c>`
}

function worksheet(sheet: WorkbookSheet, title: string, subtitle: string): string {
  const lastColumn = columnName(sheet.headers.length - 1), lastRow = Math.max(4, sheet.rows.length + 4)
  const row = (cells: WorkbookCell[], number: number, style?: number) => {
    const height = number === 1 ? 30 : number === 2 ? 34 : number === 4 ? 34 : Math.min(409, Math.max(24, ...cells.map((cell, index) => {
      const value = cell !== null && typeof cell === 'object' ? cell.value : cell
      return (String(value ?? '').split('\n').reduce((lines, text) => lines + Math.max(1, Math.ceil(text.length / Math.max(8, (sheet.widths[index] ?? 20) - 2))), 0) * 15) + 8
    })))
    return `<row r="${number}" ht="${height}" customHeight="1">${cells.map((cell, index) => cellXml(cell, columnName(index) + number, style)).join('')}</row>`
  }
  const freeze = sheet.freezeColumns ?? 0
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${namespace}"><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" ${freeze ? `xSplit="${freeze}"` : ''} topLeftCell="${columnName(freeze)}5" activePane="${freeze ? 'bottomRight' : 'bottomLeft'}" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="24"/><cols>${sheet.widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData>${row([title], 1, 1)}${row([subtitle], 2, 0)}${row(sheet.headers, 4, 2)}${sheet.rows.map((cells, index) => row(cells, index + 5)).join('')}</sheetData>${sheet.filter === false || !sheet.rows.length ? '' : `<autoFilter ref="A4:${lastColumn}${lastRow}"/>`}<mergeCells count="2"><mergeCell ref="A1:${lastColumn}1"/><mergeCell ref="A2:${lastColumn}2"/></mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`
}

const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${namespace}"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="dd mmm yyyy hh:mm &quot;WITA&quot;"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/><color rgb="FF172B42"/></font><font><b/><sz val="18"/><name val="Calibri"/><color rgb="FF073B55"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF073B55"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">${[
  '<xf fontId="0" fillId="0" numFmtId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf fontId="1" fillId="0" numFmtId="0" borderId="0" xfId="0" applyFont="1"/>',
  '<xf fontId="2" fillId="2" numFmtId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>',
  '<xf fontId="0" fillId="0" numFmtId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>',
  '<xf fontId="0" fillId="0" numFmtId="164" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>',
  ...[3, 4, 5, 6].map(fill => `<xf fontId="3" fillId="${fill}" numFmtId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`),
  '<xf fontId="0" fillId="0" numFmtId="165" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>',
].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

export function createWorkbook(sheets: WorkbookSheet[], titlePrefix: string, subtitle: string): Uint8Array {
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${namespace}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sheet, index) => `<sheet name="${xml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(styles),
  }
  sheets.forEach((sheet, index) => { files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheet(sheet, `${sheet.name} · ${titlePrefix}`, subtitle)) })
  return zipSync(files, { level: 6 })
}
